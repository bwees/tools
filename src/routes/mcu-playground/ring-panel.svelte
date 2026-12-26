<script lang="ts">
	import { Button } from '#lib/components/ui/button/index.js';
	import { Checkbox } from '#lib/components/ui/checkbox/index.js';
	import { Label } from '#lib/components/ui/label/index.js';
	import { Slider } from '#lib/components/ui/slider/index.js';
	import Choice from './choice.svelte';
	import Panel from './panel.svelte';
	import { RING_MAX, RING_MODES } from './protocol.js';
	import type { Surface } from './surface.svelte.js';

	let { surface }: { surface: Surface } = $props();

	const modes = RING_MODES.map((label, mode) => ({ value: `${mode}`, label }));
</script>

<Panel title="V-Pot Rings">
	{#snippet actions()}
		<Button size="sm" variant="outline" onclick={() => surface.turnAllRings(0)}>All off</Button>
		<Button size="sm" variant="outline" onclick={() => surface.turnAllRings(RING_MAX)}>
			All max
		</Button>
	{/snippet}
	<div class="grid grid-cols-2 items-end gap-3">
		<Choice
			id="ring-mode"
			label="Mode"
			options={modes}
			disabled={!surface.canSend}
			bind:value={() => `${surface.ringMode}`, (mode) => (surface.ringMode = Number(mode))}
		/>
		<div class="flex h-9 items-center gap-2">
			<Checkbox id="center-led" disabled={!surface.canSend} bind:checked={surface.centerLed} />
			<Label for="center-led">Center LED</Label>
		</div>
	</div>
	<div class="grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-4 sm:gap-x-4">
		{#each surface.rings as position, strip (strip)}
			<div class="grid gap-2 text-xs text-muted-foreground tabular-nums">
				<div class="flex justify-between">
					<span>{strip + 1}</span>
					<span>{position}</span>
				</div>
				<Slider
					type="single"
					max={RING_MAX}
					disabled={!surface.canSend}
					aria-label="Ring {strip + 1}"
					bind:value={() => position, (next) => surface.turnRing(strip, next)}
				/>
			</div>
		{/each}
	</div>
</Panel>
