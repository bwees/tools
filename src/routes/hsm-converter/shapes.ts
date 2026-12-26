import type { CamcraftTool, ToolKind } from './camcraft-tool.js';
import { line, round } from './outline.js';
import { radians } from './refusal.js';
import type { SourceTool } from './source-tool.js';

export type Shape = { kind: ToolKind } & Partial<CamcraftTool>;

const WHITWORTH_ANGLE = 55;
const BALL_TIP_TOLERANCE = 0.01;
const TORCH_LENGTH = 10;

function taper(tool: SourceTool, angle: number): Shape {
	if (tool.tipDiameter <= 0) return { kind: 'taper', tip_angle: angle };
	return {
		kind: 'taper',
		tip_angle: angle,
		tip_form: 'flat',
		tip_diameter: tool.tipDiameter,
		corner_r: tool.cornerRadius
	};
}

/** A tapered mill states its diameter at the tip. CamCraft needs the largest diameter. */
function taperedMill(tool: SourceTool): Shape {
	const half = radians(tool.flankAngle);
	const ballTip = (2 * tool.cornerRadius * (1 - Math.sin(half))) / Math.cos(half);
	const isBall =
		tool.cornerRadius > 0 &&
		Math.abs(ballTip - tool.diameter) <= tool.diameter * BALL_TIP_TOLERANCE;
	return {
		kind: 'taper',
		tip_angle: 2 * tool.flankAngle,
		diameter: tool.diameter + 2 * tool.fluteLength * Math.tan(half),
		corner_r: tool.cornerRadius,
		...(isBall ? { tip_form: 'ball' } : { tip_form: 'flat', tip_diameter: tool.diameter })
	};
}

function radiusMill(tool: SourceTool): Shape {
	const tipRadius = tool.diameter / 2;
	const radius = tipRadius + tool.cornerRadius;
	const top = Math.max(tool.cornerRadius, tool.fluteLength);
	const straight = top > tool.cornerRadius ? [line(top, radius)] : [];
	return {
		kind: 'form_mill',
		diameter: 2 * round(radius),
		flute_len: top,
		form: {
			points: [
				line(0, 0),
				[0, round(tipRadius), -round(tool.cornerRadius)],
				line(tool.cornerRadius, radius),
				...straight
			]
		}
	};
}

function threadMill(tool: SourceTool): Shape {
	return {
		...(tool.teeth === 1
			? { kind: 'thread_mill_single', pitch_min: tool.minPitch }
			: { kind: 'thread_mill' }),
		pitch: tool.pitch,
		tip_angle: tool.threadAngle,
		thread_form: tool.threadAngle === WHITWORTH_ANGLE ? 'whitworth55' : undefined
	};
}

const flatOrBullNose = (tool: SourceTool): Shape =>
	tool.cornerRadius > 0 ? { kind: 'bull_nose', corner_r: tool.cornerRadius } : { kind: 'end_mill' };

const tap = (tool: SourceTool, thread_hand?: 'left'): Shape => ({
	kind: 'tap',
	pitch: tool.pitch,
	thread_hand
});

/** The CamCraft shape for each HSM and Fusion tool type. */
export const SHAPES: Record<string, (tool: SourceTool) => Shape> = {
	'flat end mill': () => ({ kind: 'end_mill' }),
	'ball end mill': (tool) => ({ kind: 'ball_nose', corner_r: tool.diameter / 2 }),
	'bull nose end mill': flatOrBullNose,
	'face mill': flatOrBullNose,
	'chamfer mill': (tool) => taper(tool, 2 * tool.flankAngle),
	'counter sink': (tool) => taper(tool, tool.pointAngle),
	'tapered mill': taperedMill,
	'radius mill': radiusMill,
	'slot mill': (tool) => ({ kind: 't_slot', corner_r: tool.cornerRadius }),
	'dovetail mill': (tool) => ({
		kind: 'dovetail',
		corner_r: tool.cornerRadius,
		tip_angle: 90 - tool.flankAngle
	}),
	'lollipop mill': (tool) => ({ kind: 'lollipop', corner_r: tool.diameter / 2 }),
	'thread mill': threadMill,
	drill: (tool) => ({ kind: 'drill', tip_angle: tool.pointAngle }),
	'spot drill': (tool) => ({ kind: 'spot_drill', tip_angle: tool.pointAngle }),
	'center drill': (tool) => ({
		kind: 'center_drill',
		tip_angle: tool.coneAngle,
		tip_diameter: tool.tipDiameter,
		width: tool.tipLength
	}),
	'counter bore': () => ({ kind: 'counterbore' }),
	reamer: () => ({ kind: 'reamer' }),
	'boring bar': () => ({ kind: 'bore' }),
	'tap right hand': (tool) => tap(tool),
	'tap left hand': (tool) => tap(tool, 'left'),
	'plasma cutter': (tool) => ({
		kind: 'torch',
		rpm: 0,
		flute_len: tool.fluteLength || TORCH_LENGTH
	}),
	probe: (tool) => ({
		kind: 'probe',
		corner_r: tool.diameter / 2,
		flute_len: tool.fluteLength || tool.bodyLength
	})
};
