<script lang="ts">
	import { Slider } from '#lib/components/ui/slider/index.js';
	import Panel from './panel.svelte';
	import { FADER_MAX, MASTER_FADER } from './protocol.js';
	import type { Surface } from './surface.svelte.js';

	let { surface }: { surface: Surface } = $props();

	const label = (channel: number) => (channel === MASTER_FADER ? 'M' : `${channel + 1}`);
</script>

<Panel title="Faders">
	<div class="grid grid-cols-9 gap-1">
		{#each surface.faders as value, channel (channel)}
			<div class="grid justify-items-center gap-2 text-xs text-muted-foreground tabular-nums">
				<Slider
					type="single"
					orientation="vertical"
					class="h-40"
					max={FADER_MAX}
					disabled={!surface.canSend}
					aria-label="Fader {label(channel)}"
					bind:value={() => value, (next) => surface.moveFader(channel, next)}
				/>
				<span>{label(channel)}</span>
				<span>{value}</span>
			</div>
		{/each}
	</div>
</Panel>
