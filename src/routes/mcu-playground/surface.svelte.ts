import { SvelteSet } from 'svelte/reactivity';
import * as protocol from './protocol.js';
import type { Decoded, Message } from './protocol.js';

const LOG_LIMIT = 500;

export enum Status {
	Idle,
	Requesting,
	Ready,
	Failed
}

export enum Direction {
	In = 'in',
	Out = 'out'
}

export type LogEntry = Decoded & {
	id: symbol;
	time: number;
	direction: Direction;
	bytes: string;
};

type Port = { id: string; name: string };

export class Surface {
	status = $state(Status.Idle);
	error = $state('');
	inputs = $state.raw<Port[]>([]);
	outputs = $state.raw<Port[]>([]);
	outputId = $state('');
	paused = $state(false);
	filter = $state('');

	readonly lit = new SvelteSet<number>();
	readonly faders = $state<number[]>(Array(protocol.STRIP_COUNT + 1).fill(0));
	readonly rings = $state<number[]>(Array(protocol.STRIP_COUNT).fill(0));

	#access?: MIDIAccess;
	#inputId = $state('');
	#ringMode = $state(0);
	#centerLed = $state(false);
	#log = $state.raw<LogEntry[]>([]);

	readonly canSend = $derived(this.outputs.some(({ id }) => id === this.outputId));
	readonly log = $derived.by(() => {
		const query = this.filter.trim().toLowerCase();
		return this.#log.filter(({ category, target, detail }) =>
			`${category} ${target} ${detail}`.toLowerCase().includes(query)
		);
	});

	async connect(requestAccess: () => Promise<MIDIAccess>) {
		this.disconnect();
		this.status = Status.Requesting;
		this.error = '';
		try {
			this.#access = await requestAccess();
			this.#access.onstatechange = () => this.#refreshPorts();
			this.#refreshPorts();
			this.status = Status.Ready;
		} catch {
			this.error = 'This browser did not give access to MIDI.';
			this.status = Status.Failed;
		}
	}

	disconnect() {
		if (this.#access) this.#access.onstatechange = null;
		this.inputId = '';
	}

	get inputId() {
		return this.#inputId;
	}

	set inputId(id: string) {
		const previous = this.#access?.inputs.get(this.#inputId);
		if (previous) previous.onmidimessage = null;
		this.#inputId = id;
		const input = this.#access?.inputs.get(id);
		if (input) input.onmidimessage = ({ data }) => data && this.#record(Direction.In, [...data]);
	}

	get ringMode() {
		return this.#ringMode;
	}

	set ringMode(mode: number) {
		this.#ringMode = mode;
		this.#sendRings();
	}

	get centerLed() {
		return this.#centerLed;
	}

	set centerLed(on: boolean) {
		this.#centerLed = on;
		this.#sendRings();
	}

	toggleLed(note: number) {
		if (!this.lit.delete(note)) this.lit.add(note);
		this.send(protocol.led(note, this.lit.has(note)));
	}

	moveFader(channel: number, value: number) {
		this.faders[channel] = value;
		this.send(protocol.fader(channel, value));
	}

	turnRing(strip: number, position: number) {
		this.rings[strip] = position;
		this.send(protocol.ring(strip, this.#ringMode, position, this.#centerLed));
	}

	turnAllRings(position: number) {
		this.rings.fill(position);
		this.#sendRings();
	}

	send(...messages: Message[]) {
		const output = this.#access?.outputs.get(this.outputId);
		if (!output) return;
		this.error = '';
		try {
			for (const message of messages) {
				output.send(message);
				this.#record(Direction.Out, message);
			}
		} catch {
			this.error = 'This is not a valid MIDI message.';
		}
	}

	clearLog() {
		this.#log = [];
	}

	#sendRings() {
		this.rings.forEach((position, strip) => this.turnRing(strip, position));
	}

	#refreshPorts() {
		if (!this.#access) return;
		this.inputs = toPorts(this.#access.inputs);
		this.outputs = toPorts(this.#access.outputs);
		if (!this.inputs.some(({ id }) => id === this.inputId)) {
			this.inputId = this.inputs[0]?.id ?? '';
		}
		if (!this.canSend) this.outputId = this.outputs[0]?.id ?? '';
	}

	#record(direction: Direction, message: Message) {
		if (this.paused) return;
		const entry: LogEntry = {
			...protocol.decode(message),
			id: Symbol(),
			time: performance.now(),
			direction,
			bytes: protocol.formatBytes(message)
		};
		this.#log = [entry, ...this.#log].slice(0, LOG_LIMIT);
	}
}

const toPorts = (ports: Iterable<[string, MIDIPort]>): Port[] =>
	Array.from(ports, ([id, { name }]) => ({ id, name: name || id }));
