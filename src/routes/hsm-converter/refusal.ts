import type { CamcraftTool } from './camcraft-tool.js';

const MAX_DIAMETER = 500;
const NECK_SLACK = 1e-9;
const MIN_FORM_SEGMENT = 1e-5;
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
	if (tool.tip_form === 'flat' && !tool.tip_diameter) return 'The tip diameter is missing.';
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
	const minPitch = tool.pitch_min ?? 0;
	if (tool.kind === 'thread_mill_single' && !(minPitch > 0 && minPitch <= tool.pitch))
		return 'The smallest thread pitch is larger than the largest pitch.';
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
	if (tool.kind === 'lollipop') {
		const radius = tool.diameter / 2;
		const neckStart = radius + Math.sqrt(radius ** 2 - (tool.shank_d / 2) ** 2);
		if (tool.flute_len < radius || tool.flute_len > neckStart + NECK_SLACK)
			return 'The flute length does not fit the ball.';
		if (tool.shank_len < tool.diameter - tool.flute_len)
			return 'The neck is shorter than the ball.';
	}
	return undefined;
}

function formRefusal(tool: CamcraftTool): string | undefined {
	const points = tool.form?.points ?? [];
	const climbs = points.slice(1).every(([z, r], index) => {
		const [previousZ, previousR] = points[index];
		const isLongEnough = Math.hypot(z - previousZ, r - previousR) > MIN_FORM_SEGMENT;
		return z >= previousZ && r >= previousR && isLongEnough;
	});
	return climbs ? undefined : 'The corner radius or the tip diameter is missing.';
}

/** The first CamCraft rule that the tool breaks. One refused tool makes CamCraft refuse the file. */
export function refusal(tool: CamcraftTool): string | undefined {
	if (
		Object.values(tool).some(
			(value) => typeof value === 'number' && !(value >= 0 && value < Infinity)
		)
	)
		return 'The tool has a negative or infinite size.';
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
			if (!(tool.tip_angle > 0 && tool.tip_angle < 180)) return 'The cone angle is missing.';
			return (tool.tip_diameter ?? 0) > 0 &&
				tool.tip_diameter! < tool.diameter &&
				tool.width > 0 &&
				tool.width < tool.flute_len
				? undefined
				: 'The pilot size is missing.';
		case 'form_mill':
			return formRefusal(tool);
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
