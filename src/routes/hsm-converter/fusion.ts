import { z } from 'zod';
import {
	MM_PER_INCH,
	UnreadableLibraryError,
	type Preset,
	type ProfilePoint,
	type SourceTool
} from './source-tool.js';

const HOLDER_TYPE = 'holder';
const PLASMA_TYPE = 'plasma cutter';
const DEFAULT_CONE_ANGLE = 60;
const DEFAULT_THREAD_ANGLE = 60;

const number = z.coerce.number().catch(0);
const text = z.string().catch('');
const segments = z
	.array(z.object({ height: number, 'lower-diameter': number, 'upper-diameter': number }))
	.catch([]);

const cuttingSchema = z.object({
	name: text,
	n: number,
	v_f: number,
	v_f_plunge: number,
	cutPower: number,
	cutHeight: number,
	pierceHeight: number,
	pierceTime: number
});

const geometrySchema = z.object({
	HAND: z.boolean().catch(true),
	DC: number,
	CW: number,
	RE: number,
	LCF: number,
	LB: number,
	OAL: number,
	SFDM: number,
	NOF: number,
	NT: number,
	TP: number,
	TPN: number,
	TPX: number,
	SIG: number,
	TA: number,
	'shoulder-length': number,
	'shoulder-diameter': number,
	'thread-profile-angle': number,
	'tip-diameter': number,
	'tip-length': number
});
const NO_GEOMETRY = geometrySchema.parse({});

const toolSchema = z.object({
	type: text,
	unit: text,
	description: text,
	vendor: text,
	'product-id': text,
	BMC: text,
	'post-process': z.object({ number, comment: text }).catch({ number: 0, comment: '' }),
	geometry: geometrySchema.optional(),
	shaft: z.object({ segments }).optional().catch(undefined),
	holder: z.object({ description: text, unit: text, segments }).optional().catch(undefined),
	'start-values': z
		.object({
			presets: z.array(cuttingSchema).optional(),
			'*': cuttingSchema.optional()
		})
		.catch({})
});

type FusionTool = z.infer<typeof toolSchema>;
type FusionPreset = z.infer<typeof cuttingSchema>;

const unitScale = (unit: string) => (unit === 'inches' ? MM_PER_INCH : 1);

function profile(rows: z.infer<typeof segments>, scale: number): ProfilePoint[] {
	let z = 0;
	return rows.flatMap((row) => {
		const lower = { z, diameter: row['lower-diameter'] * scale };
		z += row.height * scale;
		return [lower, { z, diameter: row['upper-diameter'] * scale }];
	});
}

/** A plasma cutter has one preset for each plate. CamCraft keeps one feed for each torch. */
function toTorches(torch: SourceTool, presets: FusionPreset[], scale: number): SourceTool[] {
	const height = (value: number) => `${Number((value * scale).toFixed(4))} mm`;
	return presets.map((preset) => ({
		...torch,
		name: [torch.name, preset.name].filter(Boolean).join(' - '),
		comment: [
			torch.comment,
			`Power ${preset.cutPower} A`,
			`Cut height ${height(preset.cutHeight)}`,
			`Pierce height ${height(preset.pierceHeight)}`,
			`Pierce time ${preset.pierceTime} s`
		]
			.filter(Boolean)
			.join(', '),
		feed: preset.v_f * scale,
		presets: []
	}));
}

function toSourceTool(tool: FusionTool): SourceTool[] {
	const { geometry = NO_GEOMETRY, holder } = tool;
	if (tool.type === HOLDER_TYPE) return [];
	const scale = unitScale(tool.unit);
	const legacyPreset = tool['start-values']['*'];
	const fusionPresets = tool['start-values'].presets ?? (legacyPreset ? [legacyPreset] : []);
	const presets: Preset[] = fusionPresets.map((preset) => ({
		name: preset.name,
		rpm: preset.n,
		feed: preset.v_f * scale,
		plungeFeed: preset.v_f_plunge * scale
	}));
	const pitch = geometry.TPX || geometry.TP;
	const source: SourceTool = {
		type: tool.type,
		name: tool.description,
		vendor: tool.vendor,
		productId: tool['product-id'],
		comment: tool['post-process'].comment,
		number: tool['post-process'].number,
		material: tool.BMC,
		leftHand: !geometry.HAND,
		rpm: presets[0]?.rpm ?? 0,
		feed: presets[0]?.feed ?? 0,
		plungeFeed: presets[0]?.plungeFeed ?? 0,
		diameter: (geometry.DC || geometry.CW) * scale,
		cornerRadius: geometry.RE * scale,
		fluteLength: geometry.LCF * scale,
		shoulderLength: geometry['shoulder-length'] * scale,
		shoulderDiameter: geometry['shoulder-diameter'] * scale,
		shaftDiameter: geometry.SFDM * scale,
		bodyLength: geometry.LB * scale,
		overallLength: geometry.OAL * scale,
		flutes: geometry.NOF,
		teeth: geometry.NT,
		pitch: pitch * scale,
		minPitch: (geometry.TPN || pitch) * scale,
		threadAngle: geometry['thread-profile-angle'] || DEFAULT_THREAD_ANGLE,
		flankAngle: geometry.TA,
		pointAngle: geometry.SIG,
		coneAngle: geometry.TA || DEFAULT_CONE_ANGLE,
		tipDiameter: geometry['tip-diameter'] * scale,
		tipLength: geometry['tip-length'] * scale,
		shaft: profile(tool.shaft?.segments ?? [], scale),
		holder: holder && {
			name: holder.description,
			profile: profile(holder.segments, unitScale(holder.unit || tool.unit))
		},
		presets
	};
	const hasTorches = tool.type === PLASMA_TYPE && fusionPresets.length > 0;
	return hasTorches ? toTorches(source, fusionPresets, scale) : [source];
}

export function readFusion(json: string): SourceTool[] {
	let root: unknown;
	try {
		root = JSON.parse(json);
	} catch {
		throw new UnreadableLibraryError('This file is not a Fusion tool library.');
	}
	const library = z.object({ data: z.array(toolSchema) }).safeParse(root);
	if (!library.success) throw new UnreadableLibraryError('This file is not a Fusion tool library.');
	return library.data.data.flatMap(toSourceTool);
}
