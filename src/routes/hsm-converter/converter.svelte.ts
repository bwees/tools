import { writeLibrary } from './camcraft-tool.js';
import { convertLibrary } from './convert.js';
import { DEFAULT_STOCK } from './materials.js';
import { readLibrary } from './read-library.js';
import { UnreadableLibraryError, type SourceTool } from './source-tool.js';

const EXTENSION = '.camtools';
const PAGE_SIZE = 100;

export enum View {
	All = 'all',
	Issues = 'issues'
}

export class Converter {
	stock = $state(DEFAULT_STOCK);
	fileName = $state('');
	error = $state('');
	#view = $state(View.All);
	#limit = $state(PAGE_SIZE);
	#source = $state.raw<SourceTool[]>([]);
	#file?: File;

	readonly tools = $derived(convertLibrary(this.#source, this.stock));
	readonly entries = $derived(this.tools.flatMap((tool) => tool.entry ?? []));
	readonly issues = $derived(this.tools.filter((tool) => tool.problem || tool.warnings.length));
	readonly #listed = $derived(this.#view === View.Issues ? this.issues : this.tools);
	readonly visible = $derived(this.#listed.slice(0, this.#limit));
	readonly hasMore = $derived(this.#listed.length > this.#limit);

	get view() {
		return this.#view;
	}

	set view(view: View) {
		this.#view = view;
		this.#limit = PAGE_SIZE;
	}

	showMore() {
		this.#limit += PAGE_SIZE;
	}

	async open(file: File) {
		this.#file = file;
		this.error = '';
		this.#source = [];
		this.fileName = file.name;
		this.view = View.All;
		try {
			const bytes = new Uint8Array(await file.arrayBuffer());
			if (this.#file !== file) return;
			this.#source = readLibrary(bytes);
			if (this.#source.length === 0) this.error = 'This library has no tools.';
		} catch (error) {
			if (this.#file !== file) return;
			this.error =
				error instanceof UnreadableLibraryError ? error.message : 'This file is damaged.';
		}
	}

	download() {
		const url = URL.createObjectURL(
			new Blob([writeLibrary(this.entries)], { type: 'application/json' })
		);
		const link = document.createElement('a');
		link.href = url;
		link.download = this.fileName.replace(/\.[^.]+$/, '') + EXTENSION;
		link.click();
		URL.revokeObjectURL(url);
	}
}
