import type { Tool } from '#lib/tool.js';
import Drill from '@lucide/svelte/icons/drill';

export default {
	name: 'HSM Converter',
	description: 'Convert HSMWorks and Fusion tool libraries to CamCraft',
	icon: Drill
} satisfies Tool;
