/** One outline point: height above the tip, radius, and arc radius to the next point (0 is a line). */
export type OutlinePoint = [z: number, r: number, arc: number];

export type ToolKind =
	| 'end_mill'
	| 'ball_nose'
	| 'bull_nose'
	| 'taper'
	| 't_slot'
	| 'dovetail'
	| 'lollipop'
	| 'form_mill'
	| 'thread_mill'
	| 'thread_mill_single'
	| 'drill'
	| 'spot_drill'
	| 'center_drill'
	| 'reamer'
	| 'counterbore'
	| 'bore'
	| 'tap'
	| 'probe'
	| 'torch';

export interface CuttingRow {
	material: string;
	rpm: number;
	feed: number;
}

export interface CamcraftTool {
	kind: ToolKind;
	diameter: number;
	corner_r: number;
	tip_angle: number;
	tip_form?: 'flat' | 'ball';
	tip_diameter?: number;
	pitch: number;
	pitch_min?: number;
	thread_form?: 'whitworth55';
	thread_hand?: 'left';
	cutter_hand?: 'left';
	width: number;
	flute_len: number;
	shank_d: number;
	shank_len: number;
	holder_d: number;
	holder_len: number;
	material_group: string;
	rpm: number;
	feed: number;
	tool_material?: 'hss' | 'carbide';
	flutes?: number;
	part_number?: string;
	vendor?: string;
	notes?: string;
	cutting_data?: CuttingRow[];
	form?: { points: OutlinePoint[] };
	cutter?: OutlinePoint[];
	body?: { source: string; facets: []; spun: OutlinePoint[] };
}

export interface LibraryEntry {
	name: string;
	number?: number;
	definition: CamcraftTool;
}

const FORMAT = 'camcraft-tools';
const BASE_VERSION = 1;

/** CamCraft refuses a file that uses a feature newer than its stated version. */
const FEATURE_VERSIONS: [version: number, uses: (tool: CamcraftTool) => boolean][] = [
	[2, (tool) => tool.thread_hand === 'left'],
	[5, (tool) => tool.cutter !== undefined],
	[6, (tool) => tool.tip_form !== undefined],
	[7, (tool) => tool.cutter_hand === 'left'],
	[9, (tool) => tool.kind === 'reamer' || tool.kind === 'counterbore'],
	[10, (tool) => tool.kind === 'spot_drill' || tool.kind === 'center_drill']
];

export function writeLibrary(tools: LibraryEntry[]): string {
	const versions = FEATURE_VERSIONS.filter(([, uses]) =>
		tools.some((tool) => uses(tool.definition))
	).map(([version]) => version);
	const version = Math.max(BASE_VERSION, ...versions);
	return JSON.stringify({ format: FORMAT, version, units: 'mm', tools }, null, 1);
}
