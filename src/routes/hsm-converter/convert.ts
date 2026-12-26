import type { CamcraftTool, CuttingRow, LibraryEntry, ToolKind } from './camcraft-tool.js';
import { STOCK_MATERIALS } from './materials.js';
import { isDrawable, neckedCutter, round, shaftProfile, solid } from './outline.js';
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
const INVALID_HOLDER = 'The holder outline is not valid, so it is not included.';
const GENERIC_PRESET = /^(default( preset)?)?$/i;
const NOT_SET = 1;
const MAX_FLUTES = 32;
const MAX_TOOL_NUMBER = 99_999;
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
const UNUSED_KINDS = new Map<ToolKind, string>([
	['form_mill', 'CamCraft has no operation for form mills yet.'],
	['center_drill', 'CamCraft has no operation for center drills yet.']
]);

function usable(value: number): number {
	const rounded = round(value);
	return Number.isFinite(rounded) && rounded > 0 ? rounded : 0;
}

function speeds(tool: SourceTool, cutting: CuttingData): { rpm: number; feed: number } {
	const isTap = tool.type.startsWith('tap');
	const feed = HOLE_TYPES.has(tool.type)
		? cutting.plungeFeed || cutting.feed || (isTap ? cutting.rpm * tool.pitch : 0)
		: cutting.feed || cutting.plungeFeed;
	return { rpm: usable(cutting.rpm), feed: usable(feed) };
}

function cuttingRows(tool: SourceTool): CuttingRow[] {
	return STOCK_MATERIALS.flatMap(({ word, alloy, presetName }) => {
		const presets = tool.presets.filter(({ name }) => presetName.test(name));
		const preset = presets.find(({ name }) => alloy && name.includes(alloy)) ?? presets[0];
		const row = preset && { material: word, ...speeds(tool, preset) };
		return row && row.rpm > 0 && row.feed > 0 ? [row] : [];
	});
}

function toolMaterial(name: string): CamcraftTool['tool_material'] {
	if (/carbide/i.test(name)) return 'carbide';
	return /hss|cobalt/i.test(name) ? 'hss' : undefined;
}

function cleanText(value: string, limit = Infinity): string | undefined {
	const text = value
		.toWellFormed()
		.replace(/[\p{Cc}\p{Zl}\p{Zp}]+/gu, ' ')
		.trim();
	return [...text].slice(0, limit).join('').trim() || undefined;
}

/** CamCraft refuses a file with a count or a number that is not a positive integer. */
const wholeNumber = (value: number, max: number) =>
	Number.isInteger(value) && value > 0 && value <= max ? value : undefined;

function toolName(tool: SourceTool): string {
	const type = tool.type.charAt(0).toUpperCase() + tool.type.slice(1);
	return (
		cleanText(tool.name) ??
		cleanText(tool.productId) ??
		`${type} Ø${Number(tool.diameter.toFixed(3))} mm`
	);
}

/** The holder above the exposed tool length. */
const placedHolder = (tool: SourceTool): ProfilePoint[] =>
	(tool.holder?.profile ?? []).map((point) => ({ ...point, z: point.z + tool.bodyLength }));

function holderProblem(tool: SourceTool, definition: CamcraftTool): string | undefined {
	if (!tool.holder?.profile.length) return undefined;
	if (tool.bodyLength < definition.flute_len)
		return 'The holder overlaps the flutes, so it is not included.';
	return isDrawable(tool.holder.profile) && solid(placedHolder(tool)) ? undefined : INVALID_HOLDER;
}

/** The neck of an undercut cutter ends where its shaft becomes wider. */
function splitNeck(tool: SourceTool, shaft: ProfilePoint[]) {
	const diameter = tool.shoulderDiameter || shaft[0].diameter;
	const wider = shaft.findIndex((point) => point.diameter > diameter + NECK_STEP);
	if (wider < 0) return { diameter, end: shaft.at(-1)!.z, upper: [] };
	const start = { z: shaft[Math.max(wider - 1, 0)].z, diameter };
	return { diameter, end: start.z, upper: [start, ...shaft.slice(wider)] };
}

function baseDefinition(tool: SourceTool, shape: Shape, stock: string): CamcraftTool {
	const rows = cuttingRows(tool);
	const running = rows.find((row) => row.material === stock) ?? speeds(tool, tool);
	const definition: CamcraftTool = {
		diameter: tool.diameter,
		corner_r: 0,
		tip_angle: 0,
		pitch: 0,
		width: 0,
		flute_len: tool.fluteLength,
		shank_d: tool.shaftDiameter || (shape.diameter ?? tool.diameter),
		shank_len: 0,
		holder_d: 0,
		holder_len: 0,
		material_group: stock,
		rpm: running.rpm || NOT_SET,
		feed: running.feed || NOT_SET,
		tool_material: toolMaterial(tool.material),
		flutes: wholeNumber(tool.flutes, MAX_FLUTES),
		cutter_hand: tool.leftHand && !tool.type.startsWith('tap') ? 'left' : undefined,
		part_number: cleanText(tool.productId, MAX_SHORT_TEXT),
		vendor: cleanText(tool.vendor, MAX_SHORT_TEXT),
		notes: cleanText(tool.comment, MAX_NOTES),
		cutting_data: rows.length ? rows : undefined,
		...shape
	};
	for (const [key, value] of Object.entries(definition))
		if (typeof value === 'number') Object.assign(definition, { [key]: round(value) });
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
	const definition = baseDefinition(tool, shape, stock);
	const holder = holderProblem(tool, definition) ? [] : placedHolder(tool);
	const stickout = holder.length ? tool.bodyLength : Math.max(tool.overallLength, tool.bodyLength);
	definition.shank_len = round(Math.max(stickout - definition.flute_len, 0));
	const shaft = shaftProfile(tool, definition.shank_d, stickout);
	const upperShaft = UNDERCUT_KINDS.has(shape.kind) ? applyNeck(definition, tool, shaft) : [];
	if (NECKED_KINDS.has(shape.kind)) definition.cutter = neckedCutter(definition, tool, shaft);
	applyBody(definition, tool.holder?.name ?? '', [...upperShaft, ...holder]);
	return definition;
}

function warningsFor(tool: SourceTool, definition: CamcraftTool): string[] {
	const { rpm, feed, kind, tip_form, cutter_hand, cutting_data, material_group } = definition;
	const hasSpeeds = kind === 'probe' || (feed !== NOT_SET && (rpm > NOT_SET || kind === 'torch'));
	const hasStockPreset = cutting_data?.some(({ material }) => material === material_group);
	const hasOtherPreset = tool.presets.some(({ name }) => !GENERIC_PRESET.test(name));
	return [
		!hasSpeeds && 'The source has no usable speed or feed. Set them in CamCraft.',
		!hasStockPreset && hasOtherPreset && 'No preset is for this stock. Check the speed and feed.',
		holderProblem(tool, definition) ??
			(tool.holder?.profile.length && !definition.body && INVALID_HOLDER),
		UNUSED_KINDS.get(kind),
		tip_form && 'CamCraft has no operation for flat or ball taper tips yet.',
		cutter_hand && 'The source states a left-hand spindle direction (M4).'
	].filter((warning) => typeof warning === 'string');
}

function convertTool(source: SourceTool, stock: string): ConvertedTool {
	const name = toolName(source);
	const shape = SHAPES.get(source.type)?.(source);
	if (!shape) {
		const problem = `CamCraft has no match for the type "${source.type}".`;
		return { source, name, problem, warnings: [] };
	}
	const definition = build(source, shape, stock);
	const problem = refusal(definition);
	if (problem) return { source, name, problem, warnings: [] };
	return {
		source,
		name,
		warnings: warningsFor(source, definition),
		entry: { name, number: wholeNumber(source.number, MAX_TOOL_NUMBER), definition }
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
