import { strFromU8, unzipSync } from 'fflate';
import { readFusion } from './fusion.js';
import { readHsm } from './hsm.js';
import { UnreadableLibraryError, type SourceTool } from './source-tool.js';

const FUSION_LIBRARY = 'tools.json';
const MAC_METADATA = '__MACOSX/';
const ZIP_MAGIC = [0x50, 0x4b];
const UTF16_LE_MARK = [0xff, 0xfe];
const UTF16_BE_MARK = [0xfe, 0xff];

const startsWith = (bytes: Uint8Array, magic: number[]) =>
	magic.every((value, index) => bytes[index] === value);

function decode(bytes: Uint8Array): string {
	if (startsWith(bytes, UTF16_LE_MARK)) return new TextDecoder('utf-16le').decode(bytes);
	if (startsWith(bytes, UTF16_BE_MARK)) return new TextDecoder('utf-16be').decode(bytes);
	return new TextDecoder().decode(bytes);
}

function unzipLibrary(bytes: Uint8Array): string {
	const files = unzipSync(bytes, {
		filter: ({ name }) => name.endsWith('.json') && !name.startsWith(MAC_METADATA)
	});
	const names = Object.keys(files);
	const library = names.length === 1 ? names[0] : names.find((name) => name === FUSION_LIBRARY);
	if (library) return strFromU8(files[library]);
	throw new UnreadableLibraryError(
		names.length
			? 'This archive has more than one library.'
			: 'This archive has no Fusion tool library.'
	);
}

export function readLibrary(bytes: Uint8Array): SourceTool[] {
	if (startsWith(bytes, ZIP_MAGIC)) return readFusion(unzipLibrary(bytes));
	const content = decode(bytes).trimStart();
	return content.startsWith('<') ? readHsm(content) : readFusion(content);
}
