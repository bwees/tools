const STRIPS = 8;

export type ButtonRow = { label: string; base: number };

export const LED_ROWS: ButtonRow[] = [
	{ label: 'Rec/Rdy', base: 0x00 },
	{ label: 'Solo', base: 0x08 },
	{ label: 'Mute', base: 0x10 },
	{ label: 'Select', base: 0x18 },
	{ label: 'V-Pot Push', base: 0x20 }
];

const STRIP_ROWS: ButtonRow[] = [...LED_ROWS, { label: 'Fader Touch', base: 0x68 }];

export const BUTTON_GROUPS = [
	{ label: 'Transport', notes: [0x5b, 0x5c, 0x5d, 0x5e, 0x5f, 0x56] },
	{ label: 'Assign', notes: [0x28, 0x29, 0x2a, 0x2b, 0x2c, 0x2d] },
	{ label: 'Navigation', notes: [0x2e, 0x2f, 0x30, 0x31, 0x60, 0x61, 0x62, 0x63] }
];

const GLOBAL_BUTTONS: Record<number, string> = {
	0x28: 'Track',
	0x29: 'Send',
	0x2a: 'Pan/Surround',
	0x2b: 'Plug-In',
	0x2c: 'EQ',
	0x2d: 'Instrument',
	0x2e: 'Bank Left',
	0x2f: 'Bank Right',
	0x30: 'Channel Left',
	0x31: 'Channel Right',
	0x32: 'Flip',
	0x33: 'Global View',
	0x34: 'Name/Value',
	0x35: 'SMPTE/Beats',
	0x36: 'F1',
	0x37: 'F2',
	0x38: 'F3',
	0x39: 'F4',
	0x3a: 'F5',
	0x3b: 'F6',
	0x3c: 'F7',
	0x3d: 'F8',
	0x3e: 'MIDI Tracks',
	0x3f: 'Inputs',
	0x40: 'Audio Tracks',
	0x41: 'Audio Instrument',
	0x42: 'Aux',
	0x43: 'Busses',
	0x44: 'Outputs',
	0x45: 'User',
	0x46: 'Shift',
	0x47: 'Option',
	0x48: 'Control',
	0x49: 'Alt/Cmd',
	0x4a: 'Read/Off',
	0x4b: 'Write',
	0x4c: 'Trim',
	0x4d: 'Touch',
	0x4e: 'Latch',
	0x4f: 'Group',
	0x50: 'Save',
	0x51: 'Undo',
	0x52: 'Cancel',
	0x53: 'Enter',
	0x54: 'Markers',
	0x55: 'Nudge',
	0x56: 'Cycle',
	0x57: 'Drop',
	0x58: 'Replace',
	0x59: 'Click',
	0x5a: 'Solo (Rude)',
	0x5b: 'Rewind',
	0x5c: 'Fast Fwd',
	0x5d: 'Stop',
	0x5e: 'Play',
	0x5f: 'Record',
	0x60: 'Cursor Up',
	0x61: 'Cursor Down',
	0x62: 'Cursor Left',
	0x63: 'Cursor Right',
	0x64: 'Zoom',
	0x65: 'Scrub',
	0x66: 'User Switch A',
	0x67: 'User Switch B',
	0x70: 'Master Fader Touch',
	0x71: 'SMPTE LED',
	0x72: 'Beats LED',
	0x73: 'Rude Solo LED',
	0x74: 'Relay Click'
};

export function buttonName(note: number): string {
	const row = STRIP_ROWS.find(({ base }) => note >= base && note < base + STRIPS);
	if (row) return `${row.label} ${note - row.base + 1}`;
	return GLOBAL_BUTTONS[note] ?? `Note ${note}`;
}
