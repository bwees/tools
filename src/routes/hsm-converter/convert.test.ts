// @vitest-environment jsdom
import { strToU8, zipSync } from 'fflate';
import { describe, expect, it } from 'vitest';
import { writeLibrary } from './camcraft-tool.js';
import { convertLibrary } from './convert.js';
import demo from './demo.hsmlib?raw';
import { readLibrary } from './read-library.js';

const STOCK = 'aluminium_6061';

const convertDemo = (stock = STOCK) => convertLibrary(readLibrary(strToU8(demo)), stock);

function definitionOf(number: number, stock = STOCK) {
	const tool = convertDemo(stock).find(({ source }) => source.number === number);
	if (!tool?.entry) throw new Error(`Tool ${number} is not converted`);
	return tool.entry.definition;
}

const fusionLibrary = JSON.stringify({
	data: [
		{ type: 'holder', description: 'ER20', unit: 'millimeters', segments: [] },
		{
			type: 'flat end mill',
			unit: 'inches',
			description: 'Same name',
			BMC: 'carbide',
			geometry: { DC: 0.5, LCF: 1, LB: 2, OAL: 3, SFDM: 0.5, NOF: 3, HAND: true },
			'post-process': { number: 4 },
			holder: {
				description: 'ER20',
				unit: 'millimeters',
				segments: [{ height: 30, 'lower-diameter': 28, 'upper-diameter': 34 }]
			},
			'start-values': { presets: [{ name: 'Default', n: 9000, v_f: 100, v_f_plunge: 30 }] }
		},
		{
			type: 'counter sink',
			unit: 'inches',
			description: 'Same name',
			geometry: { DC: 0.5, LCF: 0.25, LB: 2, OAL: 2, SFDM: 0.25, NOF: 2, SIG: 90, TA: 0 }
		}
	]
});

describe('HSM library', () => {
	it('converts sizes and feeds from inches to millimeters', () => {
		expect(definitionOf(4)).toMatchObject({
			kind: 'taper',
			diameter: 9.525,
			tip_angle: 90,
			rpm: 9000,
			feed: 1016
		});
	});

	it('reads preset feeds as mm/min and uses the preset of the stock', () => {
		const cutting_data = [
			{ material: 'aluminium_6061', rpm: 12000, feed: 1828.8 },
			{ material: 'stainless_304', rpm: 4000, feed: 406.4 }
		];
		expect(definitionOf(1)).toMatchObject({ rpm: 12000, feed: 1828.8, cutting_data });
		expect(definitionOf(1, 'stainless_304')).toMatchObject({ rpm: 4000 });
		expect(definitionOf(1, 'brass')).toMatchObject({
			rpm: 10000,
			feed: 1524
		});
	});

	it('puts the holder above the exposed tool length', () => {
		const { body, flute_len, shank_len } = definitionOf(1);
		expect(flute_len + shank_len).toBeCloseTo(31.75);
		expect(body?.source).toBe('ER20 holder');
		expect(body?.spun[0]).toEqual([31.75, 0, 0]);
		expect(body?.spun[1][1]).toBeCloseTo(13.97);
	});

	it('draws the neck of a mill that is thinner than its shank', () => {
		expect(definitionOf(1).cutter).toBeUndefined();
		const { cutter } = definitionOf(2);
		expect(cutter?.[0]).toEqual([0, 0, 0.79375]);
		expect(cutter?.some(([z, r]) => z === 4.7625 && r === 0.79375)).toBe(true);
		expect(cutter?.at(-1)?.[0]).toBeCloseTo(19.05);
	});

	it.each([
		['runs backward', { z: -8, diameter: 3 }],
		['has no diameter', { z: 8, diameter: 0 }]
	])('uses the full shank when the shaft profile %s', (_, point) => {
		const [tool] = readLibrary(strToU8(demo));
		const shaft = [{ z: 0, diameter: 3 }, point];
		const [converted] = convertLibrary([{ ...tool, shaft }], STOCK);
		expect(converted.entry?.definition).toMatchObject({ shank_d: 6.35, cutter: undefined });
	});

	it('uses the plunge feed for drills and the pitch for taps', () => {
		expect(definitionOf(6)).toMatchObject({ kind: 'drill', feed: 381, tip_angle: 118 });
		expect(definitionOf(7)).toMatchObject({ kind: 'tap', pitch: 1.27, feed: 635 });
	});

	it('draws a corner radius mill as a concave form', () => {
		const { form, diameter } = definitionOf(5);
		expect(diameter).toBe(9.525);
		expect(form?.points).toEqual([
			[0, 0, 0],
			[0, 1.5875, -3.175],
			[3.175, 4.7625, 0],
			[6.35, 4.7625, 0]
		]);
	});

	it('measures the dovetail angle from the bottom face and keeps the neck', () => {
		expect(definitionOf(9)).toMatchObject({ kind: 'dovetail', tip_angle: 60, shank_d: 6.35 });
	});

	it('leaves out a tool that CamCraft refuses', () => {
		const lens = convertDemo().at(-1);
		expect(lens?.entry).toBeUndefined();
		expect(lens?.problem).toContain('circle segment lens');
	});

	it('states the file version that the tools need', () => {
		const version = (numbers: number[]) =>
			JSON.parse(
				writeLibrary(
					convertDemo().flatMap(({ source, entry }) =>
						entry && numbers.includes(source.number) ? [entry] : []
					)
				)
			).version;
		expect(version([1])).toBe(1);
		expect(version([1, 2])).toBe(5);
		expect(version([1, 2, 8])).toBe(7);
	});
});

describe('Fusion library', () => {
	it('reads a .tools archive, with a different unit for the holder', () => {
		const archive = zipSync({ 'tools.json': strToU8(fusionLibrary) });
		const [endMill, countersink] = convertLibrary(readLibrary(archive), STOCK);
		expect(endMill.entry).toMatchObject({ name: 'Same name', number: 4 });
		expect(endMill.entry?.definition).toMatchObject({ diameter: 12.7, rpm: 9000, feed: 2540 });
		expect(endMill.entry?.definition.body?.spun[1]).toEqual([50.8, 14, 0]);
		expect(countersink.entry).toMatchObject({
			name: 'Same name (2)',
			definition: { kind: 'taper', tip_angle: 90 }
		});
	});
});

describe('Fusion plasma cutter', () => {
	it('makes one torch for each preset, with the kerf as its diameter', () => {
		const cut = { cutPower: 45, cutHeight: 0.0625, pierceHeight: 0.0625, pierceTime: 1.5 };
		const library = {
			data: [
				{
					type: 'plasma cutter',
					unit: 'inches',
					description: '45A',
					geometry: { CW: 0.05 },
					'start-values': {
						presets: [
							{ ...cut, name: '1/8" Steel', v_f: 40 },
							{ ...cut, name: '1/4" Steel', v_f: 25 }
						]
					}
				}
			]
		};
		const torches = convertLibrary(readLibrary(strToU8(JSON.stringify(library))), STOCK);
		expect(torches.map(({ entry }) => entry)).toMatchObject([
			{ name: '45A - 1/8" Steel', definition: { kind: 'torch', diameter: 1.27, feed: 1016 } },
			{ name: '45A - 1/4" Steel', definition: { kind: 'torch', rpm: 0, feed: 635 } }
		]);
		expect(torches[0].entry?.definition.notes).toBe(
			'Power 45 A, Cut height 1.5875 mm, Pierce height 1.5875 mm, Pierce time 1.5 s'
		);
	});
});

describe('Other files', () => {
	it('reads UTF-16 text', () => {
		const text = demo.replace('utf-8', 'utf-16');
		const bytes = new Uint8Array(new Uint16Array([0xfeff, ...text].map(toCodeUnit)).buffer);
		expect(readLibrary(bytes)).toHaveLength(10);
	});

	it.each(['<html/>', '{"data": 1}', 'text'])('refuses %s', (content) => {
		expect(() => readLibrary(strToU8(content))).toThrow('is not');
	});
});

function toCodeUnit(value: string | number): number {
	return typeof value === 'number' ? value : value.charCodeAt(0);
}
