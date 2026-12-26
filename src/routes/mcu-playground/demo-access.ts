import { DEFAULT_MODEL, MASTER_FADER, lcdRow, timecode, type Message } from './protocol.js';
import type { Surface } from './surface.svelte.js';

export class DemoAccess {
	readonly sent: Message[] = [];
	readonly #input = {
		name: 'Demo Surface',
		onmidimessage: null as ((event: { data: Uint8Array }) => void) | null
	};
	readonly #output = {
		name: 'Demo Surface',
		send: (message: Message) => {
			if (message[0] < 0x80) throw new TypeError('The message has no status byte');
			this.sent.push(message);
		}
	};
	readonly inputs = new Map([['demo', this.#input]]);
	readonly outputs = new Map([['demo', this.#output]]);
	onstatechange: (() => void) | null = null;

	receive(...messages: Message[]) {
		for (const message of messages) this.#input.onmidimessage?.({ data: Uint8Array.from(message) });
	}

	unplug() {
		this.inputs.clear();
		this.outputs.clear();
		this.onstatechange?.();
	}

	asMidiAccess = () => Promise.resolve(this as unknown as MIDIAccess);
}

export async function startDemo(surface: Surface) {
	const access = new DemoAccess();
	await surface.connect(access.asMidiAccess);
	access.receive([0x90, 0x68, 0x7f], [0xe0, 0x20, 0x41], [0x90, 0x68, 0x00], [0xb0, 0x11, 0x43]);
	surface.moveFader(0, 12000);
	surface.moveFader(MASTER_FADER, 14000);
	surface.turnRing(2, 7);
	surface.toggleLed(0x5e);
	surface.toggleLed(0x18);
	surface.send(lcdRow(DEFAULT_MODEL, 0, 'Kick   Snare  Bass'), ...timecode('0012031'));
}
