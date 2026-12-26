<script lang="ts">
	import { Button } from '#lib/components/ui/button/index.js';
	import Choice from './choice.svelte';
	import { Status, type Surface } from './surface.svelte.js';

	let { surface }: { surface: Surface } = $props();

	const requestAccess = () => navigator.requestMIDIAccess({ sysex: true });
	const toOptions = (ports: Surface['inputs']) =>
		ports.map(({ id, name }) => ({ value: id, label: name }));
</script>

<div class="grid gap-1">
	<div class="grid items-end gap-3 sm:grid-cols-[1fr_1fr_auto]">
		<Choice
			id="input"
			label="Input"
			options={toOptions(surface.inputs)}
			bind:value={surface.inputId}
		/>
		<Choice
			id="output"
			label="Output"
			options={toOptions(surface.outputs)}
			bind:value={surface.outputId}
		/>
		<Button
			disabled={surface.status === Status.Requesting}
			onclick={() => surface.connect(requestAccess)}
		>
			Connect
		</Button>
	</div>
	<p class="h-5 truncate text-sm text-destructive" role="alert">{surface.error}</p>
</div>
