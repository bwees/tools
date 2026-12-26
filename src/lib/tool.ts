import type { Component } from 'svelte';

export type Tool = {
	name: string;
	description: string;
	icon: Component;
	fullPage?: boolean;
};

export type ToolEntry = Tool & { slug: string };

export function toDirectory(modules: Record<string, Tool>): ToolEntry[] {
	return Object.entries(modules)
		.map(([path, tool]) => ({ ...tool, slug: path.split('/').at(-2)! }))
		.sort((a, b) => a.name.localeCompare(b.name));
}
