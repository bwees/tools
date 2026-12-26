export interface StockMaterial {
	word: string;
	label: string;
	presetName: RegExp;
}

export const STOCK_MATERIALS: StockMaterial[] = [
	{ word: 'aluminium_6061', label: 'Aluminum 6061', presetName: /alumin(i)?um|\bal\b|\b6061\b/i },
	{
		word: 'mild_steel',
		label: 'Mild steel',
		presetName: /^steel\b|(low carbon|mild) steel|\b1018\b/i
	},
	{ word: 'stainless_304', label: 'Stainless 304', presetName: /stainless/i },
	{ word: 'grey_cast_iron', label: 'Gray cast iron', presetName: /cast iron/i },
	{ word: 'brass', label: 'Brass', presetName: /brass/i },
	{ word: 'copper', label: 'Copper', presetName: /copper/i },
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
