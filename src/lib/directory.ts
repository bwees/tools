import { toDirectory, type Tool } from '#lib/tool.js';

export const directory = toDirectory(
	import.meta.glob<Tool>('../routes/*/tool.ts', { eager: true, import: 'default' })
);
