<script lang="ts">
	import ArrowDown from '@lucide/svelte/icons/arrow-down';
	import ArrowUp from '@lucide/svelte/icons/arrow-up';
	import Pause from '@lucide/svelte/icons/pause';
	import Play from '@lucide/svelte/icons/play';
	import Trash from '@lucide/svelte/icons/trash-2';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import Panel from './panel.svelte';
	import { Direction, type Surface } from './surface.svelte.js';

	let { surface }: { surface: Surface } = $props();
</script>

<div class="min-w-0 lg:sticky lg:top-4">
	<Panel title="Monitor">
		{#snippet actions()}
			<Input
				class="h-8 w-32"
				placeholder="Filter"
				aria-label="Filter"
				bind:value={surface.filter}
			/>
			<Button
				size="icon-sm"
				variant="outline"
				aria-label={surface.paused ? 'Resume' : 'Pause'}
				onclick={() => (surface.paused = !surface.paused)}
			>
				{#if surface.paused}<Play />{:else}<Pause />{/if}
			</Button>
			<Button
				size="icon-sm"
				variant="outline"
				aria-label="Clear"
				onclick={() => surface.clearLog()}
			>
				<Trash />
			</Button>
		{/snippet}
		<ol class="h-96 divide-y overflow-y-auto text-xs lg:h-[calc(100dvh-7rem)]">
			{#each surface.log as entry (entry.id)}
				<li class="grid grid-cols-[auto_4rem_6rem_minmax(0,1fr)] items-start gap-x-2 py-1.5 pr-2">
					{#if entry.direction === Direction.In}
						<ArrowDown class="size-4 text-sky-600 dark:text-sky-400" aria-label="In" />
					{:else}
						<ArrowUp class="size-4 text-amber-600 dark:text-amber-400" aria-label="Out" />
					{/if}
					<span class="text-muted-foreground tabular-nums">{(entry.time / 1000).toFixed(3)}</span>
					<span class="truncate">{entry.category}</span>
					<span class="min-w-0">
						<span class="flex justify-between gap-2">
							<span class="truncate">{entry.target}</span>
							<span class="truncate font-medium">{entry.detail}</span>
						</span>
						<span class="block truncate font-mono text-muted-foreground">{entry.bytes}</span>
					</span>
				</li>
			{/each}
		</ol>
	</Panel>
</div>
