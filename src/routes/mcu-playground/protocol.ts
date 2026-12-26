import { buttonName } from './buttons.js';

export const STRIP_COUNT = 8;
export const MASTER_FADER = 8;
export const FADER_MAX = 0x3fff;
export const RING_MAX = 11;
export const LCD_ROW_LENGTH = 56;
export const TIMECODE_LENGTH = 10;
export const ASSIGNMENT_LENGTH = 2;

export const RING_MODES = ['Single Dot', 'Boost/Cut', 'Wrap', 'Spread'];

export const MODELS = [
	{ id: 0x10, label: 'Logic Control' },
	{ id: 0x11, label: 'Logic Control XT' },
	{ id: 0x14, label: 'Behringer X-Touch' }
];
export const DEFAULT_MODEL = 0x14;

enum Status {
	NoteOff = 0x80,
	NoteOn = 0x90,
	ControlChange = 0xb0,
	ChannelPressure = 0xd0,
	PitchBend = 0xe0,
	SysEx = 0xf0
}

enum Controller {
	VPot = 0x10,
	Ring = 0x30,
	Jog = 0x3c,
	TimecodeRight = 0x40,
	TimecodeLeft = 0x49,
	AssignmentRight = 0x4a,
	AssignmentLeft = 0x4b
}

const SYSEX_END = 0xf7;
const MACKIE_HEADER = [Status.SysEx, 0x00, 0x00, 0x66];
const LCD_WRITE = 0x12;
const LCD_TEXT_START = 7;
const LED_ON = 0x7f;
const LED_FLASH = 0x01;
const DATA_MASK = 0x7f;
const FLAG = 0x40;

export type Message = number[];
export type Decoded = { category: string; target: string; detail: string };

export const formatBytes = (bytes: Message) =>
	bytes.map((byte) => byte.toString(16).toUpperCase().padStart(2, '0')).join(' ');

export function parseBytes(text: string): Message | undefined {
	const tokens = text.trim().split(/[\s,]+/);
	if (!tokens.every((token) => /^[0-9a-f]{1,2}$/i.test(token))) return;
	return tokens.map((token) => parseInt(token, 16));
}

export const led = (note: number, on: boolean): Message => [Status.NoteOn, note, on ? LED_ON : 0];

export const fader = (channel: number, value: number): Message => [
	Status.PitchBend | channel,
	value & DATA_MASK,
	value >> 7
];

export const ring = (
	strip: number,
	mode: number,
	position: number,
	centerLed: boolean
): Message => [
	Status.ControlChange,
	Controller.Ring + strip,
	(mode << 4) | position | (centerLed ? FLAG : 0)
];

export const timecode = (text: string) => segments(text, TIMECODE_LENGTH, Controller.TimecodeLeft);

export const assignment = (text: string) =>
	segments(text, ASSIGNMENT_LENGTH, Controller.AssignmentLeft);

function segments(text: string, length: number, leftmost: Controller): Message[] {
	return Array.from(text.toUpperCase().padStart(length), (char, index) => [
		Status.ControlChange,
		leftmost - index,
		char.charCodeAt(0) & 0x3f
	]);
}

export const lcdRow = (model: number, row: 0 | 1, text: string): Message => [
	...MACKIE_HEADER,
	model,
	LCD_WRITE,
	row * LCD_ROW_LENGTH,
	...Array.from(text.padEnd(LCD_ROW_LENGTH), (char) => char.charCodeAt(0) & DATA_MASK),
	SYSEX_END
];

export function decode(message: Message): Decoded {
	const [first, data1, data2] = message;
	switch (first === Status.SysEx ? first : first & 0xf0) {
		case Status.SysEx:
			return decodeSysEx(message);
		case Status.NoteOff:
			return decodeButton(data1, 0);
		case Status.NoteOn:
			return decodeButton(data1, data2);
		case Status.ControlChange:
			return decodeController(data1, data2);
		case Status.PitchBend:
			return decodeFader(first & 0x0f, (data2 << 7) | data1);
		case Status.ChannelPressure:
			return {
				category: 'Meter',
				target: `Channel ${(data1 >> 4) + 1}`,
				detail: `Level ${data1 & 0x0f}`
			};
		default:
			return { category: 'Unknown', target: formatBytes([first]), detail: '' };
	}
}

function decodeButton(note: number, velocity: number): Decoded {
	const states: Record<number, string> = { 0: 'Off', [LED_FLASH]: 'Flash' };
	return { category: 'Button', target: buttonName(note), detail: states[velocity] ?? 'On' };
}

function decodeFader(channel: number, value: number): Decoded {
	return {
		category: 'Fader',
		target: channel === MASTER_FADER ? 'Master' : `Channel ${channel + 1}`,
		detail: `${value} (${((value / FADER_MAX) * 100).toFixed(1)}%)`
	};
}

function decodeController(controller: number, value: number): Decoded {
	const isStrip = (base: Controller) => controller >= base && controller < base + STRIP_COUNT;
	const turn = `${value & FLAG ? '-' : '+'}${value & 0x3f}`;

	if (isStrip(Controller.VPot)) {
		const target = `Channel ${controller - Controller.VPot + 1}`;
		return { category: 'V-Pot', target, detail: turn };
	}
	if (isStrip(Controller.Ring)) {
		const mode = RING_MODES[(value >> 4) & 0x03];
		return {
			category: 'V-Pot Ring',
			target: `Channel ${controller - Controller.Ring + 1}`,
			detail: `${mode} ${value & 0x0f}${value & FLAG ? ', center LED' : ''}`
		};
	}
	if (controller === Controller.Jog) return { category: 'Jog Wheel', target: 'Jog', detail: turn };
	if (controller >= Controller.TimecodeRight && controller <= Controller.TimecodeLeft) {
		return decodeSegment('Timecode', Controller.TimecodeLeft - controller, value);
	}
	if (controller === Controller.AssignmentRight || controller === Controller.AssignmentLeft) {
		return decodeSegment('Assignment', Controller.AssignmentLeft - controller, value);
	}
	return { category: 'Controller', target: `${controller}`, detail: `${value}` };
}

function decodeSegment(category: string, index: number, value: number): Decoded {
	const code = value & 0x3f;
	const char = String.fromCharCode(code < 0x20 ? code + 0x40 : code);
	return { category, target: `Digit ${index + 1}`, detail: `${char}${value & FLAG ? '.' : ''}` };
}

function decodeSysEx(message: Message): Decoded {
	const isMackie = MACKIE_HEADER.every((byte, index) => message[index] === byte);
	if (!isMackie) return { category: 'SysEx', target: 'Other', detail: '' };
	const [command, offset] = message.slice(MACKIE_HEADER.length + 1);
	if (command !== LCD_WRITE) {
		return { category: 'SysEx', target: `Command ${formatBytes([command])}`, detail: '' };
	}
	return {
		category: 'LCD',
		target: `Row ${offset < LCD_ROW_LENGTH ? 1 : 2}`,
		detail: String.fromCharCode(...message.slice(LCD_TEXT_START, -1)).trimEnd()
	};
}
