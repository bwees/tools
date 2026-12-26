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

describe('Incomplete or incorrect tools', () => {
	const GEOMETRY = { DC: 6, LCF: 10, LB: 20, OAL: 30, SFDM: 6, NOF: 3 };
	const PRESET = { name: 'Default', n: 9000, v_f: 500, v_f_plunge: 200 };

	function convertFusion(tool: object, stock = STOCK) {
		const base = {
			type: 'flat end mill',
			unit: 'millimeters',
			description: 'Tool',
			geometry: GEOMETRY,
			'start-values': { presets: [PRESET] }
		};
		const library = JSON.stringify({ data: [{ ...base, ...tool }] });
		return convertLibrary(readLibrary(strToU8(library)), stock);
	}

	const withPreset = (preset: object) => ({
		'start-values': { presets: [{ ...PRESET, ...preset }] }
	});

	it('warns when no preset is for the stock', () => {
		const aluminum = withPreset({ name: 'Aluminum' });
		expect(convertFusion(aluminum)[0].warnings).toEqual([]);
		expect(convertFusion(aluminum, 'mild_steel')[0].warnings).toEqual([
			'No preset is for this stock. Check the speed and feed.'
		]);
	});

	it.each([
		['speed', { n: 0 }],
		['feed', { v_f: 0, v_f_plunge: 0 }],
		['positive speed', { n: -9000 }],
		['finite speed', { n: 1e308 }]
	])('warns when the source has no %s', (_, preset) => {
		const [tool] = convertFusion(withPreset(preset));
		expect(tool.warnings).toEqual([
			'The source has no usable speed or feed. Set them in CamCraft.'
		]);
		expect(tool.entry?.definition.rpm).toBeGreaterThan(0);
		expect(tool.entry?.definition.feed).toBeGreaterThan(0);
	});

	it('uses the tool diameter when the shaft diameter is missing', () => {
		const [tool] = convertFusion({ geometry: { ...GEOMETRY, SFDM: undefined } });
		expect(tool.entry?.definition).toMatchObject({ shank_d: 6, cutter: undefined });
	});

	it('leaves out values that must be integers', () => {
		const [tool] = convertFusion({
			geometry: { ...GEOMETRY, NOF: 2.5 },
			'post-process': { number: 1.5 }
		});
		expect(tool.entry?.number).toBeUndefined();
		expect(tool.entry?.definition.flutes).toBeUndefined();
	});

	it.each([
		['a negative size', { geometry: { ...GEOMETRY, SFDM: -6 } }, 'negative'],
		['no geometry', { geometry: undefined }, 'diameter'],
		['a type that is an object property', { type: '__proto__' }, '__proto__'],
		[
			'an incorrect pitch range',
			{ type: 'thread mill', geometry: { ...GEOMETRY, NT: 1, TPX: 1, TPN: 2 } },
			'pitch'
		]
	])('shows a problem for a tool with %s', (_, tool, problem) => {
		const [converted] = convertFusion(tool);
		expect(converted.entry).toBeUndefined();
		expect(converted.problem).toContain(problem);
	});

	it.each([
		['the flute length', 'lollipop mill', { DC: 6, LCF: 1, SFDM: 3 }],
		['the cone angle', 'center drill', { TA: 180, 'tip-diameter': 2, 'tip-length': 2 }],
		['the tip diameter', 'radius mill', { DC: 0.000001, RE: 1 }]
	])('shows a problem when %s of a %s is not possible', (_, type, geometry) => {
		const [tool] = convertFusion({ type, geometry: { ...GEOMETRY, ...geometry } });
		expect(tool.problem).toBeDefined();
	});

	it.each(['ball end mill', 'probe'])('keeps a %s whose radius needs rounding', (type) => {
		const [tool] = convertFusion({ type, geometry: { ...GEOMETRY, DC: 6.000001 } });
		const { corner_r, diameter } = tool.entry!.definition;
		expect(corner_r).toBe(diameter / 2);
	});

	it('removes text and numbers that CamCraft refuses', () => {
		const [tool] = convertFusion({
			description: 'Mill \ud83d',
			vendor: '😀'.repeat(90),
			'post-process': { number: 100_000 }
		});
		expect(tool.entry?.name.isWellFormed()).toBe(true);
		expect(tool.entry?.number).toBeUndefined();
		expect(tool.entry?.definition.vendor).toBe('😀'.repeat(80));
	});

	it.each([3000, 0.000001])('leaves out a holder with a height of %d mm', (height) => {
		const segments = [{ height, 'lower-diameter': 20, 'upper-diameter': 30 }];
		const [tool] = convertFusion({ holder: { unit: 'millimeters', segments } });
		expect(tool.entry?.definition.body).toBeUndefined();
		expect(tool.warnings).toEqual(['The holder outline is not valid, so it is not included.']);
	});

	it('keeps a feed below 1 mm/min', () => {
		const [tool] = convertFusion(withPreset({ v_f: 0.2 }));
		expect(tool.entry?.definition.feed).toBe(0.2);
		expect(tool.warnings).toEqual([]);
	});

	it.each([
		[['Aluminum Bronze', 'Aluminum'], 2],
		[['Aluminum 7075', '6061 - Roughing'], 2],
		[['Aluminum Bronze'], undefined]
	])('selects the best aluminum preset from %j', (names, expected) => {
		const presets = names.map((name, index) => ({ ...PRESET, name, n: index + 1 }));
		const [tool] = convertFusion({ 'start-values': { presets } });
		expect(tool.entry?.definition.cutting_data?.[0].rpm).toBe(expected);
	});

	it('draws no cutter when the tip is too small for CamCraft', () => {
		const [tool] = convertFusion({
			geometry: { DC: 0.015, LCF: 0.05, OAL: 30, SFDM: 3, 'shoulder-length': 1 }
		});
		expect(tool.entry?.definition).toMatchObject({ diameter: 0.015, cutter: undefined });
	});

	it('warns when the only preset is for a material that CamCraft does not have', () => {
		const [tool] = convertFusion(withPreset({ name: 'Titanium - Roughing' }));
		expect(tool.warnings).toEqual(['No preset is for this stock. Check the speed and feed.']);
	});

	it('leaves out a holder that starts below its own nose', () => {
		const [tool] = readLibrary(strToU8(demo));
		const profile = [
			{ z: -50, diameter: 30 },
			{ z: 40, diameter: 30 }
		];
		const [converted] = convertLibrary([{ ...tool, holder: { name: 'ER20', profile } }], STOCK);
		expect(converted.entry?.definition.body).toBeUndefined();
		expect(converted.warnings).toEqual(['The holder outline is not valid, so it is not included.']);
	});

	it.each([
		['ends at the holder', 10, 10],
		['continues into the holder', 20, 7]
	])('keeps the taper of a shaft that %s', (_, height, diameterAtHolder) => {
		const [tool] = convertFusion({
			geometry: { DC: 4, LCF: 5, LB: 15, OAL: 15, SFDM: 10, NOF: 2 },
			shaft: { segments: [{ height, 'lower-diameter': 4, 'upper-diameter': 10 }] }
		});
		expect(tool.entry?.definition.cutter?.slice(-3)).toEqual([
			[5, 2, 0],
			[15, diameterAtHolder / 2, 0],
			[15, 0, 0]
		]);
	});

	it('keeps a plasma cutter that has no presets', () => {
		const [torch] = convertFusion({
			type: 'plasma cutter',
			geometry: { CW: 1.5 },
			'start-values': undefined
		});
		expect(torch.entry?.definition).toMatchObject({ kind: 'torch', diameter: 1.5 });
		expect(torch.warnings).toHaveLength(1);
	});
});

describe('Other files', () => {
	it('reads UTF-16 text', () => {
		const text = demo.replace('utf-8', 'utf-16');
		const bytes = new Uint8Array(new Uint16Array([0xfeff, ...text].map(toCodeUnit)).buffer);
		expect(readLibrary(bytes)).toHaveLength(10);
	});

	it('selects the tool library in an archive with more files', () => {
		const archive = zipSync({
			'__MACOSX/._tools.json': strToU8('metadata'),
			'info.json': strToU8('{}'),
			'tools.json': strToU8(fusionLibrary)
		});
		expect(readLibrary(archive)).toHaveLength(2);
	});

	it('refuses an archive with more than one possible library', () => {
		const archive = zipSync({ 'a.json': strToU8('{}'), 'b.json': strToU8('{}') });
		expect(() => readLibrary(archive)).toThrow('more than one');
	});

	it('refuses an HSM library that is not complete', () => {
		const half = demo.slice(0, demo.length / 2);
		expect(() => readLibrary(strToU8(half))).toThrow('damaged');
	});

	it.each(['<html/>', '{"data": 1}', 'text'])('refuses %s', (content) => {
		expect(() => readLibrary(strToU8(content))).toThrow('is not');
	});
});

function toCodeUnit(value: string | number): number {
	return typeof value === 'number' ? value : value.charCodeAt(0);
}
