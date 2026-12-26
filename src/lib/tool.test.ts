import { expect, test } from 'vitest';
import { toDirectory, type Tool } from './tool';

const tool = (name: string): Tool => ({ name, description: '', icon: (() => {}) as never });

test('lists tools by name, with the folder name as the slug', () => {
	const directory = toDirectory({
		'../routes/zip-viewer/tool.ts': tool('Zip Viewer'),
		'../routes/b64/tool.ts': tool('Base64')
	});

	expect(directory.map(({ name, slug }) => ({ name, slug }))).toEqual([
		{ name: 'Base64', slug: 'b64' },
		{ name: 'Zip Viewer', slug: 'zip-viewer' }
	]);
});
