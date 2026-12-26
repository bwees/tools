import {
	MM_PER_INCH,
	UnreadableLibraryError,
	type Preset,
	type ProfilePoint,
	type SourceTool
} from './source-tool.js';

const ROOT_ELEMENTS = new Set(['tool-library', 'tool-table']);
const DEFAULT_CONE_ANGLE = 60;

const childrenOf = (parent: Element | undefined, name: string) =>
	[...(parent?.children ?? [])].filter((child) => child.localName === name);

const childOf = (parent: Element, name: string): Element | undefined => childrenOf(parent, name)[0];

const textOf = (parent: Element, name: string) => childOf(parent, name)?.textContent?.trim() ?? '';

const attribute = (element: Element | undefined, name: string) => element?.getAttribute(name) ?? '';

const toNumber = (value: string) => Number(value) || 0;

function profile(parent: Element | undefined, scale: number): ProfilePoint[] {
	let z = 0;
	return childrenOf(parent, 'section').map((section) => {
		z += toNumber(attribute(section, 'length')) * scale;
		return { z, diameter: toNumber(attribute(section, 'diameter')) * scale };
	});
}

/** HSM stores preset feeds in mm/min for every tool, also when the tool unit is inches. */
function toPreset(preset: Element): Preset {
	const parameters = new Map(
		childrenOf(preset, 'parameter').map((item) => [
			attribute(item, 'key'),
			attribute(item, 'value')
		])
	);
	const value = (key: string) => toNumber(parameters.get(key) ?? attribute(preset, key));
	return {
		name: attribute(preset, 'name'),
		rpm: value('tool_spindleSpeed'),
		feed: value('tool_feedCutting'),
		plungeFeed: value('tool_feedPlunge')
	};
}

function toSourceTool(tool: Element): SourceTool {
	const scale = attribute(tool, 'unit') === 'inches' ? MM_PER_INCH : 1;
	const body = childOf(tool, 'body');
	const motion = childOf(tool, 'motion');
	const holder = childOf(tool, 'holder');
	const size = (name: string) => toNumber(attribute(body, name));
	const length = (name: string) => size(name) * scale;

	const rpm = toNumber(attribute(motion, 'spindle-rpm'));
	const feedScale = attribute(motion, 'feed-mode') === 'per-revolution' ? scale * rpm : scale;
	const pitch = length('TPX') || length('thread-pitch');
	return {
		type: attribute(tool, 'type'),
		name: textOf(tool, 'description'),
		vendor: textOf(tool, 'manufacturer'),
		productId: textOf(tool, 'product-id'),
		comment: textOf(tool, 'comment'),
		number: toNumber(attribute(childOf(tool, 'nc'), 'number')),
		material: attribute(childOf(tool, 'material'), 'name'),
		leftHand: attribute(motion, 'clockwise') === 'no',
		rpm,
		feed: toNumber(attribute(motion, 'cutting-feedrate')) * feedScale,
		plungeFeed: toNumber(attribute(motion, 'plunge-feedrate')) * feedScale,
		diameter: length('diameter'),
		cornerRadius: length('corner-radius'),
		fluteLength: length('flute-length'),
		shoulderLength: length('shoulder-length'),
		shoulderDiameter: length('shoulder-diameter'),
		shaftDiameter: length('shaft-diameter'),
		bodyLength: length('body-length'),
		overallLength: length('overall-length'),
		flutes: size('number-of-flutes'),
		teeth: size('number-of-teeth'),
		pitch,
		minPitch: length('TPN') || pitch,
		threadAngle: size('thread-profile-angle'),
		flankAngle: size('taper-angle'),
		pointAngle: size('taper-angle'),
		coneAngle: size('taper-angle2') || DEFAULT_CONE_ANGLE,
		tipDiameter: length('tip-diameter'),
		tipLength: length('tip-length'),
		shaft: profile(childOf(tool, 'shaft'), scale),
		holder: holder && {
			name: attribute(holder, 'description'),
			profile: profile(holder, scale)
		},
		presets: childrenOf(childOf(tool, 'presets'), 'preset').map(toPreset)
	};
}

export function readHsm(xml: string): SourceTool[] {
	const document = new DOMParser().parseFromString(xml, 'text/xml');
	if (document.querySelector('parsererror'))
		throw new UnreadableLibraryError('This file is damaged.');
	const root = document.documentElement;
	if (!ROOT_ELEMENTS.has(root.localName))
		throw new UnreadableLibraryError('This file is not an HSM tool library.');
	return childrenOf(root, 'tool').map(toSourceTool);
}
