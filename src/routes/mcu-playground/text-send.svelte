<script lang="ts">
	import { Button } from '#lib/components/ui/button/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { Label } from '#lib/components/ui/label/index.js';

	type Props = {
		id: string;
		label: string;
		value: string;
		maxlength?: number;
		invalid?: boolean;
		onsend: () => void;
	};

	let { id, label, value = $bindable(), maxlength, invalid = false, onsend }: Props = $props();
</script>

<form
	class="grid min-w-0 grid-cols-[1fr_auto] gap-x-2 gap-y-1.5"
	onsubmit={(event) => {
		event.preventDefault();
		onsend();
	}}
>
	<Label for={id} class="col-span-2">{label}</Label>
	<Input {id} {maxlength} class="font-mono" aria-invalid={invalid} bind:value />
	<Button type="submit" variant="outline" disabled={invalid}>Send</Button>
</form>
