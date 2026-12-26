<script lang="ts">
	import { Badge } from '#lib/components/ui/badge/index.js';
	import * as Table from '#lib/components/ui/table/index.js';
	import type { ConvertedTool } from './convert.js';

	let { tools }: { tools: ConvertedTool[] } = $props();

	const format = (value: number | undefined, digits: number) =>
		value === undefined ? '' : Number(value.toFixed(digits)).toLocaleString('en-US');
</script>

<div class="rounded-lg border">
	<Table.Root>
		<Table.Header>
			<Table.Row>
				<Table.Head class="w-12 text-right">No.</Table.Head>
				<Table.Head>Tool</Table.Head>
				<Table.Head class="hidden sm:table-cell">Kind</Table.Head>
				<Table.Head class="text-right">Ø mm</Table.Head>
				<Table.Head class="hidden text-right sm:table-cell">rpm</Table.Head>
				<Table.Head class="hidden text-right sm:table-cell">mm/min</Table.Head>
			</Table.Row>
		</Table.Header>
		<Table.Body>
			{#each tools as tool (tool)}
				<Table.Row>
					<Table.Cell class="text-right align-top text-muted-foreground tabular-nums">
						{tool.source.number || ''}
					</Table.Cell>
					<Table.Cell class="align-top whitespace-normal">
						<div>{tool.entry?.name ?? tool.name}</div>
						{#if tool.problem}
							<div class="text-xs text-destructive">{tool.problem}</div>
						{/if}
						{#each tool.warnings as warning (warning)}
							<div class="text-xs text-muted-foreground">{warning}</div>
						{/each}
					</Table.Cell>
					<Table.Cell class="hidden align-top sm:table-cell">
						{#if tool.entry}
							<Badge variant="secondary">{tool.entry.definition.kind.replaceAll('_', ' ')}</Badge>
						{:else}
							<Badge variant="destructive">not converted</Badge>
						{/if}
					</Table.Cell>
					<Table.Cell class="text-right align-top tabular-nums">
						{format(tool.entry?.definition.diameter ?? tool.source.diameter, 3)}
					</Table.Cell>
					<Table.Cell class="hidden text-right align-top tabular-nums sm:table-cell">
						{format(tool.entry?.definition.rpm, 0)}
					</Table.Cell>
					<Table.Cell class="hidden text-right align-top tabular-nums sm:table-cell">
						{format(tool.entry?.definition.feed, 0)}
					</Table.Cell>
				</Table.Row>
			{/each}
		</Table.Body>
	</Table.Root>
</div>
