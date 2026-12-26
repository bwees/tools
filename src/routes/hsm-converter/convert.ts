import type { CamcraftTool, CuttingRow, LibraryEntry, ToolKind } from './camcraft-tool.js';
import { STOCK_MATERIALS } from './materials.js';
import { neckedCutter, round, shaftProfile, solid } from './outline.js';
import { dovetailNeckRadius, refusal } from './refusal.js';
import { SHAPES, type Shape } from './shapes.js';
import type { CuttingData, ProfilePoint, SourceTool } from './source-tool.js';

export interface ConvertedTool {
	source: SourceTool;
	name: string;
	entry?: LibraryEntry;
	problem?: string;
	warnings: string[];
}

const DEFAULT_HOLDER_NAME = 'Holder';
const NOT_SET = 1;
const MAX_FLUTES = 32;
const MAX_SHORT_TEXT = 80;
const MAX_NOTES = 500;
const NECK_STEP = 0.01;
const MIN_NECK_LENGTH = 0.01;

const HOLE_TYPES = new Set([
	'drill',
	'spot drill',
	'center drill',
	'counter sink',
	'counter bore',
	'reamer',
	'boring bar',
	'tap right hand',
	'tap left hand'
]);
const UNDERCUT_KINDS = new Set<ToolKind>(['t_slot', 'dovetail', 'lollipop']);
const NECKED_KINDS = new Set<ToolKind>(['end_mill', 'ball_nose', 'bull_nose']);
const SPINDLE_FREE_KINDS = new Set<ToolKind>(['torch', 'probe']);
const UNUSED_KINDS = new Map<ToolKind, string>([
	['form_mill', 'CamCraft has no operation for form mills yet.'],
	['center_drill', 'CamCraft has no operation for center drills yet.']
]);

function speeds(tool: SourceTool, cutting: CuttingData): { rpm: number; feed: number } {
	const isTap = tool.type.startsWith('tap');
	const feed = HOLE_TYPES.has(tool.type)
		? cutting.plungeFeed || cutting.feed || (isTap ? cutting.rpm * tool.pitch : 0)
		: cutting.feed || cutting.plungeFeed;
	return { rpm: round(cutting.rpm), feed: round(feed) };
}

function cuttingRows(tool: SourceTool): CuttingRow[] {
	return STOCK_MATERIALS.flatMap(({ word, presetName }) => {
		const preset = tool.presets.find(({ name }) => presetName.test(name));
		const row = preset && { material: word, ...speeds(tool, preset) };
		return row && row.rpm > 0 && row.feed > 0 ? [row] : [];
	});
}

function toolMaterial(name: string): CamcraftTool['tool_material'] {
	if (/carbide/i.test(name)) return 'carbide';
	return /hss|cobalt/i.test(name) ? 'hss' : undefined;
}

function cleanText(value: string, limit: number): string | undefined {
	return (
		value
			.replace(/[\p{Cc}\p{Zl}\p{Zp}]+/gu, ' ')
			.trim()
			.slice(0, limit)
			.trim() || undefined
	);
}

function toolName(tool: SourceTool): string {
	const type = tool.type.charAt(0).toUpperCase() + tool.type.slice(1);
	return (
		cleanText(tool.name, Infinity) ??
		cleanText(tool.productId, Infinity) ??
		`${type} Ø${Number(tool.diameter.toFixed(3))} mm`
	);
}

const hasUsableHolder = (tool: SourceTool) =>
	!!tool.holder?.profile.length && tool.bodyLength >= tool.fluteLength;

/** The neck of an undercut cutter ends where its shaft becomes wider. */
function splitNeck(tool: SourceTool, shaft: ProfilePoint[]) {
	const diameter = tool.shoulderDiameter || shaft[0].diameter;
	const wider = shaft.findIndex((point) => point.diameter > diameter + NECK_STEP);
	if (wider < 0) return { diameter, end: shaft.at(-1)!.z, upper: [] };
	const start = { z: shaft[Math.max(wider - 1, 0)].z, diameter };
	return { diameter, end: start.z, upper: [start, ...shaft.slice(wider)] };
}

function baseDefinition(
	tool: SourceTool,
	shape: Shape,
	stock: string,
	stickout: number
): CamcraftTool {
	const rows = cuttingRows(tool);
	const running = rows.find((row) => row.material === stock) ?? speeds(tool, tool);
	const definition: CamcraftTool = {
		diameter: tool.diameter,
		corner_r: 0,
		tip_angle: 0,
		pitch: 0,
		width: 0,
		flute_len: tool.fluteLength,
		shank_d: tool.shaftDiameter || tool.diameter,
		shank_len: 0,
		holder_d: 0,
		holder_len: 0,
		material_group: stock,
		rpm: running.rpm || NOT_SET,
		feed: running.feed || NOT_SET,
		tool_material: toolMaterial(tool.material),
		flutes: tool.flutes >= 1 && tool.flutes <= MAX_FLUTES ? tool.flutes : undefined,
		cutter_hand: tool.leftHand && !tool.type.startsWith('tap') ? 'left' : undefined,
		part_number: cleanText(tool.productId, MAX_SHORT_TEXT),
		vendor: cleanText(tool.vendor, MAX_SHORT_TEXT),
		notes: cleanText(tool.comment, MAX_NOTES),
		cutting_data: rows.length ? rows : undefined,
		...shape
	};
	for (const [key, value] of Object.entries(definition))
		if (typeof value === 'number') Object.assign(definition, { [key]: round(value) });
	definition.shank_len = round(Math.max(stickout - definition.flute_len, 0));
	return definition;
}

/** Sets the neck of an undercut cutter, and returns the wider shaft above it. */
function applyNeck(definition: CamcraftTool, tool: SourceTool, shaft: ProfilePoint[]) {
	const neck = splitNeck(tool, shaft);
	definition.shank_d = round(neck.diameter);
	definition.shank_len = round(Math.max(neck.end - definition.flute_len, MIN_NECK_LENGTH));
	if (definition.kind === 'dovetail') {
		const { diameter, tip_angle, corner_r, flute_len } = definition;
		const top = 2 * dovetailNeckRadius(diameter, tip_angle, corner_r, flute_len);
		const isRounding = Math.abs(top - definition.shank_d) < NECK_STEP;
		if (isRounding) definition.shank_d = Math.min(definition.shank_d, top);
	}
	return neck.upper;
}

function applyBody(definition: CamcraftTool, name: string, profile: ProfilePoint[]) {
	const spun = solid(profile);
	if (!spun) return;
	definition.body = {
		source: cleanText(name, MAX_SHORT_TEXT) ?? DEFAULT_HOLDER_NAME,
		facets: [],
		spun
	};
	definition.holder_d = round(2 * Math.max(...spun.map(([, r]) => r)));
	definition.holder_len = round(spun.at(-1)![0] - spun[0][0]);
}

function build(tool: SourceTool, shape: Shape, stock: string): CamcraftTool {
	const holder = hasUsableHolder(tool) ? tool.holder : undefined;
	const stickout = holder ? tool.bodyLength : Math.max(tool.overallLength, tool.bodyLength);
	const definition = baseDefinition(tool, shape, stock, stickout);
	const shaft = shaftProfile(tool, stickout);
	const upperShaft = UNDERCUT_KINDS.has(shape.kind) ? applyNeck(definition, tool, shaft) : [];
	if (NECKED_KINDS.has(shape.kind)) definition.cutter = neckedCutter(definition, tool, shaft);
	const holderProfile = (holder?.profile ?? []).map((point) => ({
		...point,
		z: point.z + stickout
	}));
	applyBody(definition, holder?.name ?? '', [...upperShaft, ...holderProfile]);
	return definition;
}

function warningsFor(tool: SourceTool, definition: CamcraftTool): string[] {
	const { rpm, kind, tip_form, cutter_hand, body } = definition;
	const hasSpeeds = rpm > NOT_SET || SPINDLE_FREE_KINDS.has(kind);
	return [
		!hasSpeeds && 'The source has no usable speed. Set it in CamCraft.',
		tool.holder?.profile.length && !hasUsableHolder(tool)
			? 'The holder overlaps the flutes, so it is not included.'
			: hasUsableHolder(tool) && !body && 'The holder outline is not valid, so it is not included.',
		UNUSED_KINDS.get(kind),
		tip_form && 'CamCraft has no operation for flat or ball taper tips yet.',
		cutter_hand && 'The source states a left-hand spindle direction (M4).'
	].filter((warning) => typeof warning === 'string');
}

function convertTool(source: SourceTool, stock: string): ConvertedTool {
	const name = toolName(source);
	const shape = SHAPES[source.type]?.(source);
	if (!shape) {
		const problem = `CamCraft has no match for the type "${source.type}".`;
		return { source, name, problem, warnings: [] };
	}
	const definition = build(source, shape, stock);
	const problem = refusal(definition);
	if (problem) return { source, name, problem, warnings: [] };
	const number = source.number > 0 ? source.number : undefined;
	return {
		source,
		name,
		warnings: warningsFor(source, definition),
		entry: { name, number, definition }
	};
}

/** CamCraft refuses a file that has the same tool name twice. */
function makeNamesUnique(tools: ConvertedTool[]) {
	const used = new Set<string>();
	for (const { entry } of tools) {
		if (!entry) continue;
		const base = entry.name;
		for (let copy = 2; used.has(entry.name); copy++) entry.name = `${base} (${copy})`;
		used.add(entry.name);
	}
}

export function convertLibrary(tools: SourceTool[], stock: string): ConvertedTool[] {
	const converted = tools.map((tool) => convertTool(tool, stock));
	makeNamesUnique(converted);
	return converted;
}
