<script lang="ts">
	import { Label } from '#lib/components/ui/label/index.js';
	import * as Select from '#lib/components/ui/select/index.js';

	type Option = { value: string; label: string };
	type Props = { id: string; label: string; options: Option[]; value: string; disabled?: boolean };

	let { id, label, options, value = $bindable(), disabled = !options.length }: Props = $props();

	const selected = $derived(options.find((option) => option.value === value)?.label);
</script>

<div class="grid min-w-0 gap-1.5">
	<Label for={id}>{label}</Label>
	<Select.Root type="single" bind:value {disabled}>
		<Select.Trigger {id} class="w-full">
			<span class="truncate">{selected ?? 'None'}</span>
		</Select.Trigger>
		<Select.Content>
			{#each options as option (option.value)}
				<Select.Item {...option} />
			{/each}
		</Select.Content>
	</Select.Root>
</div>
