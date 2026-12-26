import type { Tool } from '#lib/tool.js';
import Monitor from '@lucide/svelte/icons/monitor';

export default {
	name: 'Openterface KVM',
	description: 'Control a computer through an Openterface device',
	icon: Monitor,
	fullPage: true
} satisfies Tool;
