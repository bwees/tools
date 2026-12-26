<script lang="ts">
	import type { Snippet } from 'svelte';

	let { title, actions, children }: { title: string; actions?: Snippet; children: Snippet } =
		$props();
</script>

<section class="grid min-w-0 gap-3 rounded-lg border p-3">
	<div class="flex min-h-8 flex-wrap items-center gap-2">
		<h2 class="mr-auto text-sm font-medium">{title}</h2>
		{@render actions?.()}
	</div>
	{@render children()}
</section>
