import type { CamcraftTool, OutlinePoint } from './camcraft-tool.js';
import type { ProfilePoint, SourceTool } from './source-tool.js';

const MAX_POINTS = 64;
const MAX_RADIUS = 500;
const MAX_HEIGHT = 2000;
const MIN_HEIGHT = 1e-5;
const MIN_SEGMENT = 0.0101;
const SAME_HEIGHT = 1e-9;
const PRECISION = 1e6;

export const round = (value: number) => Math.round(value * PRECISION) / PRECISION;

export const line = (z: number, r: number): OutlinePoint => [round(z), round(r), 0];

const toOutline = (profile: ProfilePoint[]) =>
	profile.map((point) => line(point.z, point.diameter / 2));

/** Vendor files can have profiles with impossible sizes. */
export const isDrawable = (profile: ProfilePoint[]) =>
	profile.every(
		(point, index) => point.diameter > 0 && point.z >= (index === 0 ? 0 : profile[index - 1].z)
	);

/** The part of a profile that is below a height. */
function clip(profile: ProfilePoint[], top: number): ProfilePoint[] {
	const inside = profile.filter((point) => point.z <= top);
	const last = inside.at(-1);
	const next = profile.at(inside.length);
	if (!last || !next) return inside;
	const ratio = (top - last.z) / (next.z - last.z);
	return [...inside, { z: top, diameter: last.diameter + ratio * (next.diameter - last.diameter) }];
}

/** Removes the points that CamCraft refuses: steps that fold back, and very short segments. */
function simplify(points: OutlinePoint[]): OutlinePoint[] {
	const isMiddleOfStep = (index: number) =>
		index > 0 &&
		index < points.length - 1 &&
		points[index + 1][0] - points[index - 1][0] < SAME_HEIGHT;
	const steps = points.filter((_, index) => !isMiddleOfStep(index));
	const kept: OutlinePoint[] = [];
	for (const [index, point] of steps.entries()) {
		const previous = kept.at(-1);
		const isShort =
			previous && Math.hypot(point[0] - previous[0], point[1] - previous[1]) < MIN_SEGMENT;
		if (!isShort) kept.push(point);
		else if (index === steps.length - 1) kept[kept.length - 1] = point;
	}
	return kept;
}

/** CamCraft refuses the file for an outline that breaks these rules. */
function checkOutline(outline: OutlinePoint[]): OutlinePoint[] | undefined {
	const inner = outline.slice(1, -1);
	const isValid =
		inner.length > 0 &&
		inner.at(-1)![0] - inner[0][0] >= MIN_HEIGHT &&
		outline.length <= MAX_POINTS &&
		inner.every(([z, r]) => r > 0 && r <= MAX_RADIUS && z <= MAX_HEIGHT);
	return isValid ? outline : undefined;
}

/** Closes a side profile to the tool axis. */
export function solid(profile: ProfilePoint[]): OutlinePoint[] | undefined {
	if (profile.length < 2 || !isDrawable(profile)) return undefined;
	const points = toOutline(profile);
	return checkOutline(simplify([line(points[0][0], 0), ...points, line(points.at(-1)![0], 0)]));
}

/** The shaft from the shoulder to the holder. */
export function shaftProfile(tool: SourceTool, diameter: number, top: number): ProfilePoint[] {
	const shoulder = Math.max(tool.shoulderLength, tool.fluteLength);
	const shaft = (isDrawable(tool.shaft) ? tool.shaft : []).map((point) => ({
		...point,
		z: point.z + shoulder
	}));
	const drawn = clip(shaft, top);
	const end = drawn.at(-1)?.z ?? shoulder;
	return [...drawn, { z: end, diameter }, { z: Math.max(top, end), diameter }];
}

function tip(tool: CamcraftTool): OutlinePoint[] {
	const radius = tool.diameter / 2;
	if (tool.corner_r === 0) return [line(0, 0), line(0, radius)];
	const flat = radius - tool.corner_r;
	const corner: OutlinePoint[] = [
		[0, flat, tool.corner_r],
		[tool.corner_r, radius, 0]
	];
	return flat > 0 ? [line(0, 0), ...corner] : corner;
}

/** CamCraft refuses very short segments, so a tip that has one cannot be drawn. */
const isLongEnough = (points: OutlinePoint[]) =>
	points.slice(1).every(([z, r], index) => {
		const length = Math.hypot(z - points[index][0], r - points[index][1]);
		return length === 0 || length >= MIN_SEGMENT;
	});

/** Draws a mill whose neck is thinner than its shank. Without it, CamCraft reads one full shank. */
export function neckedCutter(
	tool: CamcraftTool,
	source: SourceTool,
	shaft: ProfilePoint[]
): OutlinePoint[] | undefined {
	const top = tool.flute_len + tool.shank_len;
	const shoulder = shaft[0].z;
	const neck =
		shoulder - tool.flute_len > MIN_SEGMENT
			? [tool.flute_len, shoulder].map((z) => ({
					z,
					diameter: source.shoulderDiameter || tool.diameter
				}))
			: [];
	const profile = [...neck, ...shaft].map((point) => ({
		z: Math.min(point.z, top),
		diameter: Math.min(point.diameter, tool.shank_d)
	}));
	const isNecked = profile.some((point) => tool.shank_d - point.diameter > MIN_SEGMENT);
	const cuttingEdge = [...tip(tool), line(tool.flute_len, tool.diameter / 2)];
	if (!isNecked || tool.flute_len < tool.corner_r || !isLongEnough(cuttingEdge)) return undefined;
	const outline = simplify([...cuttingEdge, ...toOutline(profile), line(top, 0)]);
	return checkOutline(outline);
}
