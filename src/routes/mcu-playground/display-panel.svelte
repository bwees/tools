<script lang="ts">
	import Choice from './choice.svelte';
	import Panel from './panel.svelte';
	import {
		ASSIGNMENT_LENGTH,
		DEFAULT_MODEL,
		LCD_ROW_LENGTH,
		MODELS,
		TIMECODE_LENGTH,
		assignment,
		lcdRow,
		timecode
	} from './protocol.js';
	import type { Surface } from './surface.svelte.js';
	import TextSend from './text-send.svelte';

	let { surface }: { surface: Surface } = $props();

	const models = MODELS.map(({ id, label }) => ({ value: `${id}`, label }));
	let model = $state(`${DEFAULT_MODEL}`);
	let rows = $state(['', '']);
	let timecodeText = $state('');
	let assignmentText = $state('');
</script>

<Panel title="Displays">
	<Choice
		id="model"
		label="Model"
		options={models}
		disabled={!surface.canSend}
		bind:value={model}
	/>
	{#each [0, 1] as const as row (row)}
		<TextSend
			id="lcd-{row}"
			label="LCD row {row + 1}"
			maxlength={LCD_ROW_LENGTH}
			bind:value={rows[row]}
			onsend={() => surface.send(lcdRow(Number(model), row, rows[row]))}
		/>
	{/each}
	<div class="grid gap-3 sm:grid-cols-[2fr_1fr]">
		<TextSend
			id="timecode"
			label="Timecode"
			maxlength={TIMECODE_LENGTH}
			bind:value={timecodeText}
			onsend={() => surface.send(...timecode(timecodeText))}
		/>
		<TextSend
			id="assignment"
			label="Assignment"
			maxlength={ASSIGNMENT_LENGTH}
			bind:value={assignmentText}
			onsend={() => surface.send(...assignment(assignmentText))}
		/>
	</div>
</Panel>
