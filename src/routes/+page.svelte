<script lang="ts">
	import * as Empty from '#lib/components/ui/empty/index.js';
	import * as Item from '#lib/components/ui/item/index.js';
	import { directory } from '#lib/directory.js';
</script>

<div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
	{#each directory as tool (tool.slug)}
		<Item.Root variant="outline" class="items-start">
			{#snippet child({ props })}
				<a href="/{tool.slug}" {...props}>
					<Item.Media variant="icon"><tool.icon /></Item.Media>
					<Item.Content>
						<Item.Title>{tool.name}</Item.Title>
						<Item.Description>{tool.description}</Item.Description>
					</Item.Content>
				</a>
			{/snippet}
		</Item.Root>
	{:else}
		<Empty.Root class="col-span-full">
			<Empty.Title>No tools</Empty.Title>
		</Empty.Root>
	{/each}
</div>
