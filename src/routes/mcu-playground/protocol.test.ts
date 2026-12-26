import { expect, it } from 'vitest';
import {
	assignment,
	decode,
	DEFAULT_MODEL,
	fader,
	FADER_MAX,
	lcdRow,
	led,
	MASTER_FADER,
	parseBytes,
	ring,
	timecode
} from './protocol.js';

it.each([
	['button on', led(0x5e, true), ['Button', 'Play', 'On']],
	['strip button off', led(0x12, false), ['Button', 'Mute 3', 'Off']],
	['flash', [0x90, 0x5e, 0x01], ['Button', 'Play', 'Flash']],
	['release', [0x80, 0x68, 0x40], ['Button', 'Fader Touch 1', 'Off']],
	['fader', fader(MASTER_FADER, FADER_MAX), ['Fader', 'Master', '16383 (100.0%)']],
	['ring', ring(7, 2, 11, true), ['V-Pot Ring', 'Channel 8', 'Wrap 11, center LED']],
	['V-Pot left turn', [0xb0, 0x10, 0x43], ['V-Pot', 'Channel 1', '-3']],
	['jog right turn', [0xb0, 0x3c, 0x01], ['Jog Wheel', 'Jog', '+1']],
	['meter', [0xd0, 0x2c], ['Meter', 'Channel 3', 'Level 12']],
	['LCD row', lcdRow(DEFAULT_MODEL, 1, 'Kick'), ['LCD', 'Row 2', 'Kick']],
	['other SysEx', [0xf0, 0x7e, 0xf7], ['SysEx', 'Other', '']]
])('decodes a %s', (_, message, [category, target, detail]) => {
	expect(decode(message)).toEqual({ category, target, detail });
});

it('writes text to the segment displays from left to right', () => {
	const read = (messages: number[][]) => messages.map((message) => decode(message).detail).join('');

	expect(read(timecode('12 play'))).toBe('   12 PLAY');
	expect(read(assignment('a1'))).toBe('A1');
	expect(timecode('1')[0]).toEqual([0xb0, 0x49, 0x20]);
});

it('fills the full LCD row', () => {
	expect(lcdRow(DEFAULT_MODEL, 1, 'Hi').slice(0, 8)).toEqual([240, 0, 0, 0x66, 0x14, 0x12, 56, 72]);
	expect(lcdRow(DEFAULT_MODEL, 0, '')).toHaveLength(64);
});

it('parses hex bytes only', () => {
	expect(parseBytes(' 90, 5e 7F ')).toEqual([0x90, 0x5e, 0x7f]);
	expect(parseBytes('9Z')).toBeUndefined();
	expect(parseBytes('100')).toBeUndefined();
	expect(parseBytes('')).toBeUndefined();
});
