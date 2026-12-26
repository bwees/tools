<script lang="ts">
	import Panel from './panel.svelte';
	import { parseBytes } from './protocol.js';
	import type { Surface } from './surface.svelte.js';
	import TextSend from './text-send.svelte';

	let { surface }: { surface: Surface } = $props();

	let text = $state('90 5E 7F');
	const message = $derived(parseBytes(text));
</script>

<Panel title="Raw">
	<TextSend
		id="raw"
		label="Hex bytes"
		invalid={!message}
		bind:value={text}
		onsend={() => message && surface.send(message)}
	/>
</Panel>
