<script lang="ts">
	import X from '@lucide/svelte/icons/x';
	import type { Snippet } from 'svelte';

	type Props = {
		open: boolean;
		title: string;
		description?: string;
		/** `left`/`right` slide in from that side; `center` is a modal. */
		side?: 'left' | 'right' | 'center';
		/** `lg` widens the centered modal (tutorials, import help). */
		size?: 'default' | 'lg';
		/** Accessible name for the close button. */
		closeLabel?: string;
		children: Snippet;
		footer?: Snippet;
	};

	let {
		open = $bindable(),
		title,
		description,
		side = 'center',
		size = 'default',
		closeLabel = 'Cerrar',
		children,
		footer
	}: Props = $props();

	// Ids únicos por instancia para nombrar el diálogo.
	const uid = $props.id();

	let dialogEl = $state<HTMLDialogElement>();

	/**
	 * Cierra con la transición de salida: el `<dialog>` sigue abierto hasta que termina
	 * la animación; después `close()` y el evento `close` sincroniza `open`. Si el
	 * navegador no anima (reduced motion), cierra de inmediato.
	 */
	function closeAnimated() {
		const dialog = dialogEl;
		if (!dialog?.open || dialog.dataset.closing) return;
		dialog.dataset.closing = 'true';
		const finish = () => {
			if (dialog.dataset.closing !== 'true') return;
			delete dialog.dataset.closing;
			if (dialog.open) dialog.close();
		};
		// Fuerza el recálculo de estilo para que la transición exista antes de leerla.
		void dialog.offsetWidth;
		const animations = dialog.getAnimations();
		if (!animations.length) {
			finish();
			return;
		}
		Promise.allSettled(animations.map((animation) => animation.finished)).then(finish);
	}

	$effect(() => {
		const dialog = dialogEl;
		if (!dialog) return;
		if (open) {
			// Reabrir mientras se cierra: cancela la salida.
			delete dialog.dataset.closing;
			if (!dialog.open) dialog.showModal();
		} else if (dialog.open && dialog.dataset.closing !== 'true') {
			closeAnimated();
		}
	});

	// Fallback de light dismiss para navegadores sin `closedby` (Safari).
	$effect(() => {
		const dialog = dialogEl;
		if (!dialog || 'closedBy' in HTMLDialogElement.prototype) return;
		let pressedOutside = false;
		const outside = (event: PointerEvent) => {
			const rect = dialog.getBoundingClientRect();
			return (
				event.clientX < rect.left ||
				event.clientX > rect.right ||
				event.clientY < rect.top ||
				event.clientY > rect.bottom
			);
		};
		const pointerdown = (event: PointerEvent) => (pressedOutside = outside(event));
		const pointerup = (event: PointerEvent) => {
			if (pressedOutside && outside(event)) closeAnimated();
			pressedOutside = false;
		};
		dialog.addEventListener('pointerdown', pointerdown);
		dialog.addEventListener('pointerup', pointerup);
		return () => {
			dialog.removeEventListener('pointerdown', pointerdown);
			dialog.removeEventListener('pointerup', pointerup);
		};
	});
</script>

<!--
	Diálogo nativo: el navegador aporta foco atrapado, Esc, gesto de retroceso,
	::backdrop, `inert` del fondo y retorno de foco. No se añade role="dialog",
	aria-modal, focus-trap ni toggles de `inert`.
-->
<dialog
	bind:this={dialogEl}
	class="panel panel-{side}{size === 'lg' ? ' panel-lg' : ''}"
	closedby="any"
	aria-labelledby="{uid}-title"
	aria-describedby={description ? `${uid}-description` : undefined}
	oncancel={(event) => {
		event.preventDefault();
		closeAnimated();
	}}
	onclose={() => (open = false)}
>
	<div class="flex items-start justify-between gap-4 border-b border-border px-5 py-4">
		<div>
			<h2 id="{uid}-title" class="font-display text-lg text-foreground">{title}</h2>
			{#if description}
				<p id="{uid}-description" class="mt-1 text-sm text-muted-foreground">{description}</p>
			{/if}
		</div>
		<button
			type="button"
			onclick={closeAnimated}
			class="-m-2 grid size-11 shrink-0 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-surface-raised hover:text-foreground"
			aria-label={closeLabel}
		>
			<X size={20} stroke-width={1.75} />
		</button>
	</div>
	<div class="min-h-0 flex-1 overflow-y-auto px-5 py-4">
		{@render children()}
	</div>
	{#if footer}
		<div class="border-t border-border px-5 py-4">{@render footer()}</div>
	{/if}
</dialog>
