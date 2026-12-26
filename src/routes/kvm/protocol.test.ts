import { expect, it } from 'vitest';
import { charToHidKey } from './hid-keycodes.js';
import {
	buildAbsoluteMouseFrame,
	buildFrame,
	buildKeyboardFrame,
	CMD,
	DEVICE_VERSION,
	parseDeviceInfo,
	parseResponse
} from './protocol.js';

const ACK = 0x80;

it('builds a keyboard frame with a checksum', () => {
	const frame = buildKeyboardFrame(0x02, [0x04]);

	expect([...frame]).toEqual([0x57, 0xab, 0, 0x02, 8, 0x02, 0, 0x04, 0, 0, 0, 0, 0, 0x12]);
});

it('writes mouse coordinates with the low byte first', () => {
	const frame = buildAbsoluteMouseFrame(1, 0x0abc, 0x0123, -1);

	expect([...frame.slice(5, -1)]).toEqual([0x02, 1, 0xbc, 0x0a, 0x23, 0x01, 0xff]);
});

it('reads the device information', () => {
	const info = new Uint8Array([DEVICE_VERSION.MINI_KVM, 1, 0x02, 0, 0, 0, 0, 0]);
	const response = parseResponse(buildFrame(0, CMD.GET_INFO | ACK, info));

	expect(response).toMatchObject({ cmd: CMD.GET_INFO, isAck: true });
	expect(parseDeviceInfo(response!.data)).toMatchObject({
		versionName: 'Mini-KVM',
		usbConnected: true,
		ledStatus: 0x02
	});
});

it('refuses a frame with an incorrect checksum', () => {
	const frame = buildFrame(0, CMD.GET_INFO, new Uint8Array(1));
	frame[5] = 1;

	expect(parseResponse(frame)).toBeNull();
});

it('types characters with a US keyboard layout', () => {
	const shift = 0x02;

	expect(charToHidKey('a')).toEqual({ keycode: 0x04, modifier: 0 });
	expect(charToHidKey('A')).toEqual({ keycode: 0x04, modifier: shift });
	expect(charToHidKey('?')).toEqual({ keycode: 0x38, modifier: shift });
	expect(charToHidKey('é')).toBeNull();
});
