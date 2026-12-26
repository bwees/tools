<script lang="ts">
	import { onMount } from 'svelte';
	import ButtonPanel from './button-panel.svelte';
	import ConnectionBar from './connection-bar.svelte';
	import DisplayPanel from './display-panel.svelte';
	import FaderPanel from './fader-panel.svelte';
	import Monitor from './monitor.svelte';
	import RawPanel from './raw-panel.svelte';
	import RingPanel from './ring-panel.svelte';
	import { Surface } from './surface.svelte.js';

	const surface = new Surface();

	onMount(() => {
		if (import.meta.env.DEV) import('./demo-access.js').then(({ startDemo }) => startDemo(surface));
		return () => surface.disconnect();
	});
</script>

<div class="grid gap-4">
	<ConnectionBar {surface} />
	<div class="grid items-start gap-4 lg:grid-cols-2">
		<fieldset class="grid min-w-0 gap-4" disabled={!surface.canSend}>
			<ButtonPanel {surface} />
			<FaderPanel {surface} />
			<RingPanel {surface} />
			<DisplayPanel {surface} />
			<RawPanel {surface} />
		</fieldset>
		<Monitor {surface} />
	</div>
</div>
