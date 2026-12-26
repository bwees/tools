import type { Tool } from '#lib/tool.js';
import SlidersVertical from '@lucide/svelte/icons/sliders-vertical';

export default {
	name: 'MCU Playground',
	description: 'Test Mackie Control surfaces over MIDI',
	icon: SlidersVertical
} satisfies Tool;
