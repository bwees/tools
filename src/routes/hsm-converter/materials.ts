export interface StockMaterial {
	word: string;
	label: string;
	/** A preset with this alloy in its name has priority. */
	alloy?: string;
	presetName: RegExp;
}

export const STOCK_MATERIALS: StockMaterial[] = [
	{
		word: 'aluminium_6061',
		alloy: '6061',
		label: 'Aluminum 6061',
		presetName: /alumini?um(?! bronze)|\bal\b|\b6061\b/i
	},
	{
		word: 'mild_steel',
		alloy: '1018',
		label: 'Mild steel',
		presetName: /^steel\b|(low carbon|mild) steel|\b1018\b/i
	},
	{ word: 'stainless_304', alloy: '304', label: 'Stainless 304', presetName: /stainless/i },
	{ word: 'grey_cast_iron', label: 'Gray cast iron', presetName: /cast iron/i },
	{ word: 'brass', label: 'Brass', presetName: /brass/i },
	{ word: 'copper', label: 'Copper', presetName: /(?<!beryllium )copper/i },
	{
		word: 'plastics_pom',
		label: 'Plastics (POM)',
		presetName: /^plastics?\b|\b(pom|delrin|acetal)\b/i
	},
	{ word: 'acrylic', label: 'Acrylic', presetName: /acrylic|pmma/i },
	{ word: 'hdpe', label: 'HDPE', presetName: /hdpe/i },
	{ word: 'softwood', label: 'Softwood', presetName: /soft ?wood/i },
	{ word: 'hardwood', label: 'Hardwood', presetName: /hard ?wood/i },
	{ word: 'mdf', label: 'MDF', presetName: /\bmdf\b/i },
	{ word: 'plywood', label: 'Plywood', presetName: /plywood/i }
];

export const DEFAULT_STOCK = STOCK_MATERIALS[0].word;
