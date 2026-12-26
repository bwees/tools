<script lang="ts">
	import favicon from '#lib/assets/favicon.svg';
	import { directory } from '#lib/directory.js';
	import { page } from '$app/state';
	import type { LayoutProps } from './$types';
	import './app.css';

	let { children }: LayoutProps = $props();

	const tool = $derived(directory.find(({ slug }) => slug === page.url.pathname.split('/')[1]));
</script>

<svelte:head>
	<link rel="icon" href={favicon} />
	<title>{tool?.name ?? 'Tools'}</title>
	<meta name="description" content={tool?.description ?? 'Web tools by Brandon Wees'} />
</svelte:head>

<div class={['flex flex-col', tool?.fullPage && 'h-dvh']}>
	<header class="border-b">
		<div
			class={['flex h-12 items-center gap-2 px-4 text-sm', !tool?.fullPage && 'mx-auto max-w-5xl']}
		>
			<a href="/" class="flex items-center gap-2 font-medium">
				<img src={favicon} alt="" class="size-5" />
				Tools
			</a>
			{#if tool}
				<span class="text-muted-foreground">/</span>
				<h1 class="truncate">{tool.name}</h1>
			{/if}
		</div>
	</header>

	<main class={tool?.fullPage ? 'min-h-0 flex-1' : 'mx-auto w-full max-w-5xl px-4 py-6'}>
		{@render children()}
	</main>
</div>
