import type { CamcraftTool } from './camcraft-tool.js';

const MAX_DIAMETER = 500;
const NECK_SLACK = 1e-9;
const TOOTH_HEIGHT_PER_PITCH = 0.65;

export const radians = (degrees: number) => (degrees * Math.PI) / 180;

/** The radius at the top of a dovetail head, where the neck starts. */
export function dovetailNeckRadius(
	diameter: number,
	angle: number,
	corner: number,
	height: number
) {
	const cot = 1 / Math.tan(radians(angle));
	const cornerGain = corner * (Math.hypot(1, cot) + cot - 1);
	return diameter / 2 + cornerGain - height * cot;
}

function taperRefusal(tool: CamcraftTool): string | undefined {
	if (!(tool.tip_angle > 0 && tool.tip_angle < 180)) return 'The taper angle is missing.';
	if (!tool.tip_form) return undefined;
	const half = radians(tool.tip_angle / 2);
	const flatRadius =
		tool.tip_form === 'ball'
			? 0
			: (tool.tip_diameter ?? 0) / 2 - (tool.corner_r * (1 - Math.sin(half))) / Math.cos(half);
	const tipRadius = flatRadius + tool.corner_r * Math.cos(half);
	const tipHeight = tool.corner_r * (1 - Math.sin(half));
	const fits =
		flatRadius >= 0 &&
		(tool.tip_diameter ?? 0) < tool.diameter &&
		tipRadius < tool.diameter / 2 &&
		tipHeight < tool.flute_len;
	return fits ? undefined : 'The tip does not fit the taper.';
}

function threadMillRefusal(tool: CamcraftTool): string | undefined {
	if (tool.pitch <= 0) return 'The thread pitch is missing.';
	if (!(tool.tip_angle > 0 && tool.tip_angle < 180)) return 'The thread angle is missing.';
	if (tool.diameter / 2 <= tool.pitch * TOOTH_HEIGHT_PER_PITCH)
		return 'The thread pitch is too large for the diameter.';
	if (tool.kind === 'thread_mill' && tool.flute_len < tool.pitch)
		return 'The flute length is shorter than the thread pitch.';
	return undefined;
}

function undercutRefusal(tool: CamcraftTool): string | undefined {
	if (!(tool.shank_d > 0 && tool.shank_d < tool.diameter)) return 'The neck diameter is missing.';
	if (tool.shank_len <= 0) return 'The neck length is missing.';
	if (tool.kind === 'dovetail') {
		if (!(tool.tip_angle > 0 && tool.tip_angle < 90)) return 'The dovetail angle is missing.';
		const top = dovetailNeckRadius(tool.diameter, tool.tip_angle, tool.corner_r, tool.flute_len);
		if (top <= 0 || top < tool.shank_d / 2 - NECK_SLACK)
			return 'The neck is wider than the top of the dovetail.';
		if (tool.corner_r * (1 + Math.cos(radians(tool.tip_angle))) > tool.flute_len)
			return 'The corner radius does not fit the dovetail.';
	}
	if (tool.kind === 'lollipop' && tool.shank_len < tool.diameter - tool.flute_len)
		return 'The neck is shorter than the ball.';
	return undefined;
}

/** The first CamCraft rule that the tool breaks. One refused tool makes CamCraft refuse the file. */
export function refusal(tool: CamcraftTool): string | undefined {
	if (!(tool.diameter > 0 && tool.diameter <= MAX_DIAMETER)) return 'The diameter is missing.';
	if (tool.flute_len <= 0) return 'The flute length is missing.';
	if (tool.corner_r > tool.diameter / 2) return 'The corner radius is larger than the tool radius.';
	switch (tool.kind) {
		case 'drill':
			return tool.tip_angle > 60 && tool.tip_angle <= 180
				? undefined
				: 'The point angle is not between 60° and 180°.';
		case 'spot_drill':
			return tool.tip_angle > 0 && tool.tip_angle < 180 ? undefined : 'The point angle is missing.';
		case 'center_drill':
			return (tool.tip_diameter ?? 0) > 0 &&
				tool.tip_diameter! < tool.diameter &&
				tool.width > 0 &&
				tool.width < tool.flute_len
				? undefined
				: 'The pilot size is missing.';
		case 'tap':
			return tool.pitch > 0 ? undefined : 'The thread pitch is missing.';
		case 'probe':
			return tool.flute_len >= tool.diameter
				? undefined
				: 'The stylus is shorter than the probe ball.';
		case 'taper':
			return taperRefusal(tool);
		case 'thread_mill':
		case 'thread_mill_single':
			return threadMillRefusal(tool);
		case 't_slot':
		case 'dovetail':
		case 'lollipop':
			return undercutRefusal(tool);
		default:
			return undefined;
	}
}
