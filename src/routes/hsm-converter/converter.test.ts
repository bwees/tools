// @vitest-environment jsdom
import { expect, it } from 'vitest';
import { Converter } from './converter.svelte.js';
import demo from './demo.hsmlib?raw';

it('keeps the last opened file when an earlier file is slower', async () => {
	const slow = new File([], 'slow.hsmlib');
	const { promise, resolve } = Promise.withResolvers<ArrayBuffer>();
	slow.arrayBuffer = () => promise;
	const fast = new File([], 'fast.json');
	const fusion = { data: [{ type: 'drill', geometry: {} }] };
	fast.arrayBuffer = async () => toBuffer(JSON.stringify(fusion));

	const converter = new Converter();
	const slowOpen = converter.open(slow);
	await converter.open(fast);
	resolve(toBuffer(demo));
	await slowOpen;

	expect(converter.fileName).toBe('fast.json');
	expect(converter.tools).toHaveLength(1);
});

const toBuffer = (text: string) => new Uint8Array(new TextEncoder().encode(text)).buffer;
