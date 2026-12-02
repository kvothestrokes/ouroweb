<script lang="ts">
	import '../app.css';
	import cinzelWoff2 from '@fontsource/cinzel/files/cinzel-latin-700-normal.woff2?url';
	import jakartaWoff2 from '@fontsource-variable/plus-jakarta-sans/files/plus-jakarta-sans-latin-wght-normal.woff2?url';
	import favicon from '#lib/assets/favicon.svg';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();
</script>

<svelte:head>
	<link rel="icon" href={favicon} />
	<!-- Two critical fonts (audit #6): one round trip saved before text renders. No fetchpriority;
	     fonts already fetch at high priority. The CSS @font-face unicode-range serves these files. -->
	<link rel="preload" href={jakartaWoff2} as="font" type="font/woff2" crossorigin="anonymous" />
	<link rel="preload" href={cinzelWoff2} as="font" type="font/woff2" crossorigin="anonymous" />
</svelte:head>

{@render children()}
