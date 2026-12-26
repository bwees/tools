<script lang="ts">
	import { onMount } from 'svelte';
	import Download from '@lucide/svelte/icons/download';
	import FileUp from '@lucide/svelte/icons/file-up';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Label } from '#lib/components/ui/label/index.js';
	import * as Select from '#lib/components/ui/select/index.js';
	import { Converter, View } from './converter.svelte.js';
	import { STOCK_MATERIALS } from './materials.js';
	import ToolTable from './tool-table.svelte';

	const FILE_TYPES = '.hsmlib,.tools,.zip,.json,.xml';

	const converter = new Converter();
	let picker: HTMLInputElement;
	let isDropTarget = $state(false);

	const stockLabel = $derived(STOCK_MATERIALS.find(({ word }) => word === converter.stock)?.label);

	function open(files: FileList | null | undefined) {
		if (files?.[0]) converter.open(files[0]);
	}

	onMount(async () => {
		if (!import.meta.env.DEV) return;
		const { default: demo } = await import('./demo.hsmlib?raw');
		await converter.open(new File([demo], 'demo.hsmlib'));
	});
</script>

<svelte:window
	ondragover={(event) => {
		event.preventDefault();
		isDropTarget = true;
	}}
	ondragleave={(event) => {
		if (!event.relatedTarget) isDropTarget = false;
	}}
	ondrop={(event) => {
		event.preventDefault();
		isDropTarget = false;
		open(event.dataTransfer?.files);
	}}
/>

<div class="grid gap-4">
	<input
		bind:this={picker}
		type="file"
		class="hidden"
		accept={FILE_TYPES}
		aria-label="Tool library"
		onchange={(event) => {
			open(event.currentTarget.files);
			event.currentTarget.value = '';
		}}
	/>
	<button
		type="button"
		class={[
			'flex h-20 w-full items-center justify-center gap-2 rounded-lg border border-dashed px-4 text-sm transition-colors hover:bg-muted',
			isDropTarget && 'border-primary bg-muted'
		]}
		onclick={() => picker.click()}
	>
		<FileUp class="size-4 shrink-0" />
		<span class="truncate">{converter.fileName || 'Open .hsmlib, .tools or .json'}</span>
	</button>

	{#if converter.error}
		<p class="text-sm text-destructive" role="alert">{converter.error}</p>
	{/if}

	{#if converter.tools.length}
		<div class="flex flex-wrap items-end gap-3">
			<div class="grid gap-1.5">
				<Label for="stock">Stock</Label>
				<Select.Root type="single" bind:value={converter.stock}>
					<Select.Trigger id="stock" class="w-44">{stockLabel}</Select.Trigger>
					<Select.Content>
						{#each STOCK_MATERIALS as { word, label } (word)}
							<Select.Item value={word} {label} />
						{/each}
					</Select.Content>
				</Select.Root>
			</div>
			<Button
				class="w-full sm:ml-auto sm:w-auto"
				disabled={!converter.entries.length}
				onclick={() => converter.download()}
			>
				<Download class="size-4" />
				Download {converter.entries.length} of {converter.tools.length}
			</Button>
		</div>

		<div class="flex gap-1">
			<Button
				size="sm"
				variant={converter.view === View.All ? 'secondary' : 'ghost'}
				aria-pressed={converter.view === View.All}
				onclick={() => (converter.view = View.All)}
			>
				All {converter.tools.length}
			</Button>
			<Button
				size="sm"
				variant={converter.view === View.Issues ? 'secondary' : 'ghost'}
				aria-pressed={converter.view === View.Issues}
				onclick={() => (converter.view = View.Issues)}
			>
				Issues {converter.issues.length}
			</Button>
		</div>

		<ToolTable tools={converter.visible} />

		{#if converter.hasMore}
			<Button variant="outline" onclick={() => converter.showMore()}>Show more</Button>
		{/if}
	{/if}
</div>
