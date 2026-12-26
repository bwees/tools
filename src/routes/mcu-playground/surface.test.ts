import { beforeEach, expect, it } from 'vitest';
import { DemoAccess } from './demo-access.js';
import { led, timecode } from './protocol.js';
import { Direction, Status, Surface } from './surface.svelte.js';

let access: DemoAccess;
let surface: Surface;

beforeEach(async () => {
	access = new DemoAccess();
	surface = new Surface();
	await surface.connect(access.asMidiAccess);
});

it('shows an error when the browser refuses access', async () => {
	await surface.connect(() => Promise.reject(new Error('denied')));

	expect(surface.status).toBe(Status.Failed);
	expect(surface.error).not.toBe('');
});

it('logs each message in the two directions, newest first', () => {
	access.receive(led(0x5e, true));
	surface.send(...timecode('12'));

	expect(surface.log).toHaveLength(11);
	expect(surface.log[0]).toMatchObject({ direction: Direction.Out, detail: '2' });
	expect(surface.log.at(-1)).toMatchObject({ direction: Direction.In, target: 'Play' });
});

it('stops the log while it is paused', () => {
	surface.paused = true;
	access.receive(led(0x5e, true));

	expect(surface.log).toEqual([]);
});

it('filters the log', () => {
	access.receive(led(0x5e, true), led(0x5d, true));
	surface.filter = 'stop';

	expect(surface.log.map(({ target }) => target)).toEqual(['Stop']);
});

it('sends all rings again when the mode changes', () => {
	surface.turnRing(1, 5);
	access.sent.length = 0;
	surface.ringMode = 1;

	expect(access.sent).toHaveLength(8);
	expect(access.sent[1]).toEqual([0xb0, 0x31, 0x15]);
});

it('toggles an LED', () => {
	surface.toggleLed(0x5e);
	surface.toggleLed(0x5e);

	expect(access.sent).toEqual([led(0x5e, true), led(0x5e, false)]);
});

it('shows an error for an invalid message', () => {
	surface.send([0x05]);

	expect(surface.error).not.toBe('');
	expect(surface.log).toEqual([]);
});

it('stops output when the device disconnects', () => {
	access.unplug();

	expect(surface.canSend).toBe(false);
	expect(surface.inputId).toBe('');
});
