<script lang="ts">
	import { Button } from '#lib/components/ui/button/index.js';
	import { BUTTON_GROUPS, LED_ROWS, buttonName } from './buttons.js';
	import Panel from './panel.svelte';
	import { STRIP_COUNT } from './protocol.js';
	import type { Surface } from './surface.svelte.js';

	let { surface }: { surface: Surface } = $props();
</script>

{#snippet led(note: number, label: string)}
	<Button
		size="sm"
		class="min-w-0"
		variant={surface.lit.has(note) ? 'default' : 'outline'}
		aria-label={buttonName(note)}
		aria-pressed={surface.lit.has(note)}
		onclick={() => surface.toggleLed(note)}
	>
		{label}
	</Button>
{/snippet}

<Panel title="Buttons">
	<div class="grid gap-1.5">
		{#each LED_ROWS as { label, base } (base)}
			<div class="grid grid-cols-[4.5rem_repeat(8,minmax(0,1fr))] items-center gap-1">
				<span class="truncate text-xs text-muted-foreground">{label}</span>
				{#each { length: STRIP_COUNT }, strip (strip)}
					{@render led(base + strip, `${strip + 1}`)}
				{/each}
			</div>
		{/each}
	</div>
	{#each BUTTON_GROUPS as { label, notes } (label)}
		<div class="grid gap-1.5">
			<span class="text-xs text-muted-foreground">{label}</span>
			<div class="flex flex-wrap gap-1">
				{#each notes as note (note)}
					{@render led(note, buttonName(note))}
				{/each}
			</div>
		</div>
	{/each}
</Panel>
