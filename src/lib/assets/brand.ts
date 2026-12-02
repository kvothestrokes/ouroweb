/**
 * Optimized brand logo (audit #4). The 1080×1072 `static/brand/ourologo.webp` stays only as the
 * social/og fallback (see `Seo.svelte`); the UI serves these hashed Vite assets instead.
 *
 * The `?url` imports come from `vite/client` (typed by SvelteKit), so the emitted URLs are
 * immutable and cacheable like the rest of `_app/immutable`.
 */
export { default as logo72 } from './brand/ourologo-72.webp?url&no-inline';
export { default as logo144 } from './brand/ourologo-144.webp?url&no-inline';
export { default as logo512 } from './brand/ourologo-512.webp?url&no-inline';
