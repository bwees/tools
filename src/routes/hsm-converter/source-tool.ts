export interface ProfilePoint {
	z: number;
	diameter: number;
}

export interface CuttingData {
	rpm: number;
	feed: number;
	plungeFeed: number;
}

export interface Preset extends CuttingData {
	name: string;
}

export interface Holder {
	name: string;
	profile: ProfilePoint[];
}

/** A tool from any source format. Lengths are mm, feeds are mm/min, angles are degrees. */
export interface SourceTool extends CuttingData {
	type: string;
	name: string;
	vendor: string;
	productId: string;
	comment: string;
	number: number;
	material: string;
	leftHand: boolean;
	diameter: number;
	cornerRadius: number;
	fluteLength: number;
	shoulderLength: number;
	shoulderDiameter: number;
	shaftDiameter: number;
	bodyLength: number;
	overallLength: number;
	flutes: number;
	teeth: number;
	pitch: number;
	minPitch: number;
	threadAngle: number;
	/** The angle from the tool axis to the flank. */
	flankAngle: number;
	/** The included angle of the point. */
	pointAngle: number;
	/** The included angle of the center drill cone. */
	coneAngle: number;
	tipDiameter: number;
	tipLength: number;
	shaft: ProfilePoint[];
	holder?: Holder;
	presets: Preset[];
}

export const MM_PER_INCH = 25.4;

export class UnreadableLibraryError extends Error {}
