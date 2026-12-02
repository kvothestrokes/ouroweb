<script lang="ts">
	import { enhance } from '$app/forms';
	import { resolve } from '$app/paths';
	import CircleCheck from '@lucide/svelte/icons/circle-check';
	import Coffee from '@lucide/svelte/icons/coffee';
	import ImagePlus from '@lucide/svelte/icons/image-plus';
	import MessageCircle from '@lucide/svelte/icons/message-circle';
	import Shirt from '@lucide/svelte/icons/shirt';
	import Sparkles from '@lucide/svelte/icons/sparkles';
	import Watch from '@lucide/svelte/icons/watch';
	import X from '@lucide/svelte/icons/x';
	import ExternalLink from '#lib/components/store/ExternalLink.svelte';
	import GarmentUnitPicker from '#lib/components/store/GarmentUnitPicker.svelte';
	import Seo from '#lib/components/store/Seo.svelte';
	import { downscaleImage } from '#lib/client/downscale-image.js';
	import { DELIVERY_METHODS, type DeliveryMethod } from '#lib/domain/delivery.js';
	import {
		aggregateGarmentUnits,
		MAX_REFERENCE_IMAGES,
		type GarmentUnit
	} from '#lib/domain/custom-request-rules.js';
	import { formatMoney } from '#lib/domain/money.js';
	import { cn } from '#lib/utils.js';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	// Top product selection: 'playera' | 'sudadera' | 'taza' | 'pulseras' | 'otro'
	type ProductKey = 'playera' | 'sudadera' | 'taza' | 'pulseras' | 'otro';
	let selectedProduct = $state<ProductKey>('playera');

	// Active garment for sizing / colors when clothing
	const activeGarment = $derived.by(() => {
		if (selectedProduct === 'sudadera') {
			const found = data.garmentOptions.find((g) => g.nombre.toLowerCase().includes('sudadera'));
			return found ?? data.garmentOptions[1] ?? data.garmentOptions[0];
		}
		const found = data.garmentOptions.find((g) => g.nombre.toLowerCase().includes('playera'));
		return found ?? data.garmentOptions[0];
	});

	const isRopa = $derived(selectedProduct === 'playera' || selectedProduct === 'sudadera');

	// Individual garment units state (for clothing)
	let garmentUnits = $state<GarmentUnit[]>([
		{ id: crypto.randomUUID(), talla: 'M', color: 'Negro' }
	]);

	// Non-textile / custom product state
	let tipoId = $state('');
	let customColor = $state('');
	let otroProductoNombre = $state('');
	let cantidadSimple = $state(1);

	// General form state
	let descripcion = $state('');
	let fechaDeseada = $state('');
	let metodoEntrega = $state<DeliveryMethod>('recoger');
	let nombre = $state('');
	let whatsapp = $state('');
	let calle = $state('');
	let colonia = $state('');
	let cp = $state('');
	let ciudad = $state('');
	let estado = $state('Chiapas');
	let referenciasDomicilio = $state('');

	let sending = $state(false);
	let fileError = $state<string | null>(null);
	let references = $state<{ file: File; url: string }[]>([]);

	const MAX_UPLOAD_TOTAL = 4 * 1024 * 1024;
	const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Mexico_City' }).format(
		new Date()
	);

	/** Suma días a una fecha ISO `YYYY-MM-DD` usando mediodía UTC (sin saltos de zona). */
	function addDays(iso: string, days: number): string {
		const date = new Date(`${iso}T12:00:00Z`);
		date.setUTCDate(date.getUTCDate() + days);
		return date.toISOString().slice(0, 10);
	}

	/** Aviso de tiempo de producción según la fecha elegida (igual que el antiguo picker). */
	const fechaAviso = $derived.by(() => {
		if (!fechaDeseada) return null;
		const days = Math.round(
			(Date.parse(`${fechaDeseada}T12:00:00Z`) - Date.parse(`${today}T12:00:00Z`)) / 86_400_000
		);
		if (!Number.isFinite(days) || days < 0) return null;
		if (days <= 2) {
			return {
				tone: 'text-warning',
				text: '⚠️ Muy poco tiempo: sujeto a disponibilidad inmediata en taller.'
			};
		}
		if (days <= 5) {
			return {
				tone: 'text-foreground',
				text: '✨ Tiempo estándar de preparación y personalización.'
			};
		}
		return { tone: 'text-success', text: '✅ Excelente margen para producción y detalles finos.' };
	});

	const DRAFT_KEY = 'ouroboros:encargo_draft';

	// Restore draft on mount
	$effect(() => {
		if (typeof window !== 'undefined') {
			try {
				const saved = localStorage.getItem(DRAFT_KEY);
				if (saved) {
					const p = JSON.parse(saved);
					if (p.selectedProduct) {
						selectedProduct = p.selectedProduct;
					} else if (p.archetype) {
						// Backward compatibility with previous draft version
						if (p.archetype === 'textil') selectedProduct = 'playera';
						else if (p.archetype === 'rigido') selectedProduct = 'taza';
						else selectedProduct = 'otro';
					}
					if (Array.isArray(p.garmentUnits) && p.garmentUnits.length > 0) {
						garmentUnits = p.garmentUnits;
					} else if (Array.isArray(p.breakdown) && p.breakdown.length > 0) {
						// Reconstruct individual units from old breakdown
						const reconstructed: GarmentUnit[] = [];
						const c = p.selectedColor || 'Negro';
						for (const item of p.breakdown) {
							for (let i = 0; i < item.cantidad; i++) {
								reconstructed.push({
									id: crypto.randomUUID(),
									talla: item.talla,
									color: c
								});
							}
						}
						if (reconstructed.length > 0) garmentUnits = reconstructed;
					}
					if (p.tipoId) tipoId = p.tipoId;
					if (p.customColor) customColor = p.customColor;
					if (p.otroProductoNombre) otroProductoNombre = p.otroProductoNombre;
					if (p.cantidadSimple) cantidadSimple = p.cantidadSimple;
					if (p.descripcion) descripcion = p.descripcion;
					if (p.fechaDeseada) fechaDeseada = p.fechaDeseada;
					if (p.metodoEntrega) metodoEntrega = p.metodoEntrega;
					if (p.nombre) nombre = p.nombre;
					if (p.whatsapp) whatsapp = p.whatsapp;
					if (p.calle) calle = p.calle;
					if (p.colonia) colonia = p.colonia;
					if (p.cp) cp = p.cp;
					if (p.ciudad) ciudad = p.ciudad;
					if (p.estado) estado = p.estado;
					if (p.referenciasDomicilio) referenciasDomicilio = p.referenciasDomicilio;
				}
			} catch {
				// Ignore parse errors
			}
		}
	});

	// Save draft on state changes
	$effect(() => {
		if (typeof window !== 'undefined' && !form?.placed) {
			try {
				const draft = {
					selectedProduct,
					garmentUnits,
					tipoId,
					customColor,
					otroProductoNombre,
					cantidadSimple,
					descripcion,
					fechaDeseada,
					metodoEntrega,
					nombre,
					whatsapp,
					calle,
					colonia,
					cp,
					ciudad,
					estado,
					referenciasDomicilio
				};
				localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
			} catch {
				// Ignore storage errors
			}
		}
	});

	// Clear draft on successful placement
	$effect(() => {
		if (form?.placed && typeof window !== 'undefined') {
			localStorage.removeItem(DRAFT_KEY);
		}
	});

	// Computed summary helpers
	const aggregatedGarments = $derived(aggregateGarmentUnits(garmentUnits));

	const computedTipoProducto = $derived.by(() => {
		if (selectedProduct === 'playera') return 'Playera';
		if (selectedProduct === 'sudadera') return 'Sudadera';
		if (selectedProduct === 'taza') return 'Taza';
		if (selectedProduct === 'pulseras') return 'Pulseras';
		return otroProductoNombre.trim() || 'Encargo personalizado';
	});

	const computedColor = $derived.by(() => {
		if (isRopa) return aggregatedGarments.color;
		return customColor.trim();
	});

	const computedQuantity = $derived.by(() => {
		if (isRopa) return Math.max(1, garmentUnits.length);
		return Math.max(1, cantidadSimple);
	});

	const computedBreakdown = $derived(isRopa ? aggregatedGarments.desglose_tallas : []);

	const computedCustomRequestTypeId = $derived.by(() => {
		if (selectedProduct === 'taza') {
			return data.types.find((t) => t.nombre.toLowerCase().includes('taza'))?.id ?? null;
		}
		if (selectedProduct === 'pulseras') {
			return data.types.find((t) => t.nombre.toLowerCase().includes('pulsera'))?.id ?? null;
		}
		if (selectedProduct === 'otro') {
			return tipoId || null;
		}
		return null;
	});

	async function addReferences(event: Event & { currentTarget: HTMLInputElement }) {
		fileError = null;
		const picked = [...(event.currentTarget.files ?? [])];
		event.currentTarget.value = '';
		const room = MAX_REFERENCE_IMAGES - references.length;
		if (picked.length > room) fileError = `Puedes subir hasta ${MAX_REFERENCE_IMAGES} imágenes.`;
		for (const file of picked.slice(0, Math.max(0, room))) {
			if (!file.type.startsWith('image/')) {
				fileError = 'Solo imágenes JPG, PNG o WebP.';
				continue;
			}
			const smaller = await downscaleImage(file, 1600, { keepPng: false });
			references.push({ file: smaller, url: URL.createObjectURL(smaller) });
		}
	}

	function removeReference(index: number) {
		URL.revokeObjectURL(references[index].url);
		references.splice(index, 1);
	}

	const focusOnMount = (node: HTMLElement) => node.focus();

	const field =
		'h-12 w-full rounded-lg border border-border bg-surface px-3 text-base text-foreground placeholder:text-muted-foreground focus:border-gold focus:outline-none focus:ring-2 focus:ring-gold/30 transition-all';
	const label = 'flex flex-col gap-1.5 text-sm font-medium text-foreground';
</script>

<Seo
	title="Encargos especiales y personalizados — Ouroboros"
	description="Personaliza tu playera, sudadera, termo, grabado láser o bordado. Elige talla, color, fecha de entrega y te cotizamos por WhatsApp."
/>

<div class="mx-auto max-w-3xl px-4 py-8 md:px-6 md:py-12">
	{#if form?.placed}
		<section class="flex flex-col items-center gap-5 text-center">
			<CircleCheck size={56} stroke-width={1.5} class="text-success" />
			<h1 class="text-3xl md:text-4xl" tabindex="-1" {@attach focusOnMount}>
				¡Recibimos tu encargo!
			</h1>
			<div class="rounded-xl border border-gold/40 bg-surface px-6 py-4">
				<p class="text-xs tracking-widest text-muted-foreground uppercase">Tu folio</p>
				<p class="font-display text-3xl text-gold">{form.placed.folio}</p>
			</div>
			<p class="max-w-md text-muted-foreground">
				Mándanos tu encargo por WhatsApp para cotizarlo. Te respondemos con el precio y los tiempos.
			</p>
			<ExternalLink
				href={form.placed.whatsappUrl}
				class="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-primary px-6 text-base font-medium text-primary-foreground transition-colors hover:bg-primary-hover sm:w-auto"
			>
				<MessageCircle size={20} stroke-width={1.75} />
				Enviar encargo por WhatsApp
			</ExternalLink>
			<!-- eslint-disable svelte/no-navigation-without-resolve -- resolve()d path plus the folio query -->
			<a
				href={`${resolve('/(store)/seguimiento')}?folio=${form.placed.folio}`}
				class="inline-flex min-h-11 items-center text-sm text-purple-light hover:underline"
			>
				Seguir mi encargo
			</a>
			<!-- eslint-enable svelte/no-navigation-without-resolve -->
		</section>
	{:else}
		<header class="mb-8 flex flex-col gap-3">
			<p class="flex items-center gap-2 text-xs font-medium tracking-[0.3em] text-gold uppercase">
				<Sparkles size={14} stroke-width={1.75} /> Encargos especiales
			</p>
			<h1 class="font-display text-3xl text-foreground md:text-4xl">
				¿Tienes una idea? Hagámosla realidad
			</h1>
			<p class="text-sm text-muted-foreground sm:text-base">
				Elige tu tipo de producto, tallas, color y fecha deseada. Te preparamos tu cotización rápida
				por WhatsApp.
			</p>
		</header>

		<form
			method="POST"
			action="?/enviar"
			enctype="multipart/form-data"
			class="flex flex-col gap-10"
			use:enhance={({ formData, cancel }) => {
				const total = references.reduce((sum, reference) => sum + reference.file.size, 0);
				if (total > MAX_UPLOAD_TOTAL) {
					fileError = 'Tus imágenes pesan demasiado. Quita alguna y mándala por WhatsApp.';
					cancel();
					return;
				}
				sending = true;
				formData.delete('referencias');
				for (const reference of references) formData.append('referencias', reference.file);
				return async ({ result, update }) => {
					await update({ reset: false });
					sending = false;
					if (result.type === 'success') {
						for (const reference of references) URL.revokeObjectURL(reference.url);
						references = [];
						window.scrollTo({ top: 0 });
					}
				};
			}}
		>
			<!-- Hidden payload inputs for standard form submission -->
			<input type="hidden" name="tipo" value={computedCustomRequestTypeId ?? ''} />
			<input type="hidden" name="tipo_producto" value={computedTipoProducto} />
			<input type="hidden" name="color" value={computedColor} />
			<input
				type="hidden"
				name="desglose_tallas"
				value={isRopa ? JSON.stringify(computedBreakdown) : '[]'}
			/>
			<input type="hidden" name="cantidad" value={computedQuantity} />

			<!-- PASO 1: PRODUCTO, COLOR & TALLAS -->
			<fieldset
				class="flex flex-col gap-5 rounded-2xl border border-border bg-card/60 p-5 shadow-sm md:p-6"
			>
				<div class="flex flex-col gap-1">
					<legend class="px-1 font-display text-lg font-bold text-foreground">
						1. ¿Qué tipo de producto buscas?
					</legend>
					<p class="px-1 text-xs text-muted-foreground">
						Elige entre nuestros productos más vendidos o selecciona otro tipo de encargo.
					</p>
				</div>

				<!-- Top Products Selection Cards Grid -->
				<div class="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
					<!-- 1. Playera -->
					<button
						type="button"
						onclick={() => (selectedProduct = 'playera')}
						class={cn(
							'relative flex flex-col items-start gap-2.5 rounded-2xl border p-3.5 text-left transition-all sm:p-4',
							selectedProduct === 'playera'
								? 'border-gold bg-gold-fill/10 shadow-sm ring-2 ring-gold/40'
								: 'border-border bg-surface hover:border-foreground/40'
						)}
					>
						<div
							class={cn(
								'grid size-10 place-items-center rounded-xl transition-colors sm:size-11',
								selectedProduct === 'playera'
									? 'bg-gold-fill text-on-gold'
									: 'bg-surface-raised text-muted-foreground'
							)}
						>
							<Shirt size={22} />
						</div>
						<div>
							<div class="flex items-center gap-1.5">
								<span class="font-display text-sm font-bold text-foreground">Playera</span>
								<span
									class="rounded bg-gold/15 px-1.5 py-0.5 text-[10px] font-bold text-gold uppercase"
									>Top</span
								>
							</div>
							<span class="mt-0.5 block text-xs text-muted-foreground">100% algodón</span>
						</div>
					</button>

					<!-- 2. Sudadera -->
					<button
						type="button"
						onclick={() => (selectedProduct = 'sudadera')}
						class={cn(
							'relative flex flex-col items-start gap-2.5 rounded-2xl border p-3.5 text-left transition-all sm:p-4',
							selectedProduct === 'sudadera'
								? 'border-gold bg-gold-fill/10 shadow-sm ring-2 ring-gold/40'
								: 'border-border bg-surface hover:border-foreground/40'
						)}
					>
						<div
							class={cn(
								'grid size-10 place-items-center rounded-xl transition-colors sm:size-11',
								selectedProduct === 'sudadera'
									? 'bg-gold-fill text-on-gold'
									: 'bg-surface-raised text-muted-foreground'
							)}
						>
							<svg
								xmlns="http://www.w3.org/2000/svg"
								width="22"
								height="22"
								viewBox="0 0 24 24"
								fill="none"
								stroke="currentColor"
								stroke-width="2"
								stroke-linecap="round"
								stroke-linejoin="round"
							>
								<path d="M6 3h12l3 5-3 3v10H6V11L3 8z" />
								<path d="M9 3v4a3 3 0 0 0 6 0V3" />
								<path d="M12 7v4" />
							</svg>
						</div>
						<div>
							<div class="flex items-center gap-1.5">
								<span class="font-display text-sm font-bold text-foreground">Sudadera</span>
								<span
									class="rounded bg-gold/15 px-1.5 py-0.5 text-[10px] font-bold text-gold uppercase"
									>Top</span
								>
							</div>
							<span class="mt-0.5 block text-xs text-muted-foreground">Hoodie con gorro</span>
						</div>
					</button>

					<!-- 3. Taza -->
					<button
						type="button"
						onclick={() => (selectedProduct = 'taza')}
						class={cn(
							'relative flex flex-col items-start gap-2.5 rounded-2xl border p-3.5 text-left transition-all sm:p-4',
							selectedProduct === 'taza'
								? 'border-gold bg-gold-fill/10 shadow-sm ring-2 ring-gold/40'
								: 'border-border bg-surface hover:border-foreground/40'
						)}
					>
						<div
							class={cn(
								'grid size-10 place-items-center rounded-xl transition-colors sm:size-11',
								selectedProduct === 'taza'
									? 'bg-gold-fill text-on-gold'
									: 'bg-surface-raised text-muted-foreground'
							)}
						>
							<Coffee size={22} />
						</div>
						<div>
							<div class="flex items-center gap-1.5">
								<span class="font-display text-sm font-bold text-foreground">Taza</span>
								<span
									class="rounded bg-gold/15 px-1.5 py-0.5 text-[10px] font-bold text-gold uppercase"
									>Top</span
								>
							</div>
							<span class="mt-0.5 block text-xs text-muted-foreground">Cerámica / mágica</span>
						</div>
					</button>

					<!-- 4. Pulseras -->
					<button
						type="button"
						onclick={() => (selectedProduct = 'pulseras')}
						class={cn(
							'relative flex flex-col items-start gap-2.5 rounded-2xl border p-3.5 text-left transition-all sm:p-4',
							selectedProduct === 'pulseras'
								? 'border-gold bg-gold-fill/10 shadow-sm ring-2 ring-gold/40'
								: 'border-border bg-surface hover:border-foreground/40'
						)}
					>
						<div
							class={cn(
								'grid size-10 place-items-center rounded-xl transition-colors sm:size-11',
								selectedProduct === 'pulseras'
									? 'bg-gold-fill text-on-gold'
									: 'bg-surface-raised text-muted-foreground'
							)}
						>
							<Watch size={22} />
						</div>
						<div>
							<div class="flex items-center gap-1.5">
								<span class="font-display text-sm font-bold text-foreground">Pulseras</span>
								<span
									class="rounded bg-gold/15 px-1.5 py-0.5 text-[10px] font-bold text-gold uppercase"
									>Top</span
								>
							</div>
							<span class="mt-0.5 block text-xs text-muted-foreground">Bordadas / tela</span>
						</div>
					</button>

					<!-- 5. Otro producto -->
					<button
						type="button"
						onclick={() => (selectedProduct = 'otro')}
						class={cn(
							'relative col-span-2 flex flex-col items-start gap-2.5 rounded-2xl border p-3.5 text-left transition-all sm:col-span-1 sm:p-4',
							selectedProduct === 'otro'
								? 'border-gold bg-gold-fill/10 shadow-sm ring-2 ring-gold/40'
								: 'border-border bg-surface hover:border-foreground/40'
						)}
					>
						<div
							class={cn(
								'grid size-10 place-items-center rounded-xl transition-colors sm:size-11',
								selectedProduct === 'otro'
									? 'bg-gold-fill text-on-gold'
									: 'bg-surface-raised text-muted-foreground'
							)}
						>
							<Sparkles size={22} />
						</div>
						<div>
							<span class="block font-display text-sm font-bold text-foreground">Otro producto</span
							>
							<span class="mt-0.5 block text-xs text-muted-foreground"
								>Termos, gorras, stickers</span
							>
						</div>
					</button>
				</div>

				<!-- Configuration Details depending on selection -->
				{#if isRopa}
					<!-- ROPA: GarmentUnitPicker (Playera or Sudadera) -->
					<div class="border-t border-border/60 pt-4">
						<GarmentUnitPicker
							tallas={activeGarment?.tallas}
							colores={activeGarment?.colores}
							bind:units={garmentUnits}
						/>
					</div>
				{:else if selectedProduct === 'taza'}
					<!-- TAZA -->
					<div class="flex flex-col gap-4 border-t border-border/60 pt-4">
						<div class="grid gap-4 sm:grid-cols-2">
							<label class={label}>
								Cantidad de tazas
								<input type="number" min="1" max="999" bind:value={cantidadSimple} class={field} />
							</label>

							<div class="flex flex-col gap-1.5">
								<label class={label}>
									Color o acabado (opcional)
									<input
										bind:value={customColor}
										placeholder="Ej. Blanca clásica, Negro mate, Mágica…"
										class={field}
									/>
								</label>
								<div class="flex flex-wrap gap-1.5 pt-1">
									{#each ['Blanca clásica', 'Negro mate', 'Mágica', 'Peltre vintage'] as preset (preset)}
										<button
											type="button"
											onclick={() => (customColor = preset)}
											class="rounded-full border border-border bg-surface px-2.5 py-0.5 text-[11px] text-muted-foreground transition-colors hover:border-gold hover:text-foreground"
										>
											{preset}
										</button>
									{/each}
								</div>
							</div>
						</div>
					</div>
				{:else if selectedProduct === 'pulseras'}
					<!-- PULSERAS -->
					<div class="flex flex-col gap-4 border-t border-border/60 pt-4">
						<div class="grid gap-4 sm:grid-cols-2">
							<label class={label}>
								Cantidad de piezas
								<input type="number" min="1" max="9999" bind:value={cantidadSimple} class={field} />
							</label>

							<div class="flex flex-col gap-1.5">
								<label class={label}>
									Color o estilo de diseño (opcional)
									<input
										bind:value={customColor}
										placeholder="Ej. Negras con letras doradas, Multicolor…"
										class={field}
									/>
								</label>
								<div class="flex flex-wrap gap-1.5 pt-1">
									{#each ['Negro con dorado', 'Bordada multicolor', 'Plata y negro', 'Neón'] as preset (preset)}
										<button
											type="button"
											onclick={() => (customColor = preset)}
											class="rounded-full border border-border bg-surface px-2.5 py-0.5 text-[11px] text-muted-foreground transition-colors hover:border-gold hover:text-foreground"
										>
											{preset}
										</button>
									{/each}
								</div>
							</div>
						</div>
					</div>
				{:else}
					<!-- OTRO PRODUCTO / IDEA LIBRE -->
					<div class="flex flex-col gap-4 border-t border-border/60 pt-4">
						{#if data.types.length > 0}
							<div class="flex flex-col gap-2">
								<span class="text-xs font-semibold text-muted-foreground"
									>Técnicas y artículos sugeridos</span
								>
								<div class="grid gap-2 sm:grid-cols-2">
									{#each data.types as type (type.id)}
										<button
											type="button"
											onclick={() => {
												tipoId = type.id;
												otroProductoNombre = type.nombre;
											}}
											class={cn(
												'flex items-center justify-between rounded-xl border p-2.5 text-left text-xs transition-all',
												tipoId === type.id
													? 'border-gold bg-gold-fill/10 font-semibold text-foreground shadow-xs'
													: 'border-border bg-surface text-muted-foreground hover:border-foreground/40'
											)}
										>
											<span>{type.nombre}</span>
											<span
												>{type.precio_desde != null
													? `Desde ${formatMoney(type.precio_desde)}`
													: 'Por cotizar'}</span
											>
										</button>
									{/each}
								</div>
							</div>
						{/if}

						<div class="grid gap-4 sm:grid-cols-2">
							<label class={label}>
								¿Qué producto tienes en mente?
								<input
									bind:value={otroProductoNombre}
									placeholder="Ej. Gorras con parche, Termos con grabado láser, Stickers…"
									class={field}
								/>
							</label>

							<label class={label}>
								Cantidad estimada
								<input type="number" min="1" max="999" bind:value={cantidadSimple} class={field} />
							</label>
						</div>

						<label class={label}>
							Color o detalles del artículo (opcional)
							<input
								bind:value={customColor}
								placeholder="Ej. Negro mate, Acero inoxidable, Holográfico…"
								class={field}
							/>
						</label>
					</div>
				{/if}
			</fieldset>

			<!-- PASO 2: PERSONALIZACIÓN & REFERENCIAS -->
			<fieldset
				class="flex flex-col gap-5 rounded-2xl border border-border bg-card/60 p-5 shadow-sm md:p-6"
			>
				<legend class="px-1 font-display text-lg font-bold text-foreground">
					2. Cuéntanos los detalles de tu personalización
				</legend>

				<label class={label}>
					¿Cómo imaginas tu diseño o personalización?
					<textarea
						name="descripcion"
						bind:value={descripcion}
						required
						maxlength="1000"
						rows="4"
						placeholder="Ej. Queremos el logo de nuestra cafetería bordado en el pecho izquierdo, y una frase en la espalda. En colores dorados..."
						class="rounded-xl border border-border bg-surface p-3.5 text-base text-foreground transition-all placeholder:text-muted-foreground focus:border-gold focus:ring-2 focus:ring-gold/30 focus:outline-none"
					></textarea>
				</label>

				<!-- Image References -->
				<div class="flex flex-col gap-2">
					<span class="text-sm font-semibold text-foreground"
						>Imágenes de referencia (opcional)</span
					>
					<p class="text-xs text-muted-foreground">
						Sube hasta {MAX_REFERENCE_IMAGES} imágenes: tu logo en PNG/vector, un boceto o una foto de
						inspiración.
					</p>

					<div class="mt-1 flex flex-wrap gap-3">
						{#each references as reference, i (reference.url)}
							<div
								class="relative size-24 overflow-hidden rounded-xl border border-border shadow-xs"
							>
								<img src={reference.url} alt="Referencia {i + 1}" class="size-full object-cover" />
								<button
									type="button"
									onclick={() => removeReference(i)}
									aria-label="Quitar referencia {i + 1}"
									class="absolute top-1 right-1 grid size-7 place-items-center rounded-full bg-background/80 text-foreground backdrop-blur-xs transition-colors hover:bg-danger hover:text-white"
								>
									<X size={14} />
								</button>
							</div>
						{/each}

						<label
							class={cn(
								'flex size-24 cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-border text-xs text-muted-foreground transition-all hover:border-gold hover:text-foreground has-focus-visible:outline-2 has-focus-visible:outline-ring',
								references.length >= MAX_REFERENCE_IMAGES && 'hidden'
							)}
						>
							<ImagePlus size={22} class="text-gold" />
							<span>Subir foto</span>
							<input
								type="file"
								name="referencias"
								accept="image/jpeg,image/png,image/webp"
								multiple
								onchange={addReferences}
								aria-label="Agregar imágenes de referencia"
								class="sr-only"
							/>
						</label>
					</div>
					{#if fileError}<p class="text-xs text-danger" role="alert">{fileError}</p>{/if}
				</div>
			</fieldset>

			<!-- PASO 3: FECHA & ENTREGA & CONTACTO -->
			<fieldset
				class="flex flex-col gap-5 rounded-2xl border border-border bg-card/60 p-5 shadow-sm md:p-6"
			>
				<legend class="px-1 font-display text-lg font-bold text-foreground">
					3. Fecha de entrega y contacto
				</legend>

				<!-- Fecha estimada: input nativo (selector del sistema en móvil) + presets -->
				<div class="flex flex-col gap-2">
					<label for="fecha_deseada" class="text-sm font-semibold text-foreground"
						>¿Para cuándo lo necesitas? (opcional)</label
					>
					<input
						id="fecha_deseada"
						name="fecha_deseada"
						type="date"
						min={today}
						bind:value={fechaDeseada}
						class={field}
					/>
					<div class="flex flex-wrap gap-1.5">
						<button
							type="button"
							onclick={() => (fechaDeseada = addDays(today, 4))}
							class="rounded-full border border-border bg-surface-raised px-2.5 py-1 text-xs font-medium text-foreground transition-colors hover:border-gold hover:text-gold"
						>
							⚡ Estándar (4 días)
						</button>
						<button
							type="button"
							onclick={() => (fechaDeseada = addDays(today, 7))}
							class="rounded-full border border-border bg-surface-raised px-2.5 py-1 text-xs font-medium text-foreground transition-colors hover:border-gold hover:text-gold"
						>
							📅 En 1 semana
						</button>
						<button
							type="button"
							onclick={() => (fechaDeseada = addDays(today, 14))}
							class="rounded-full border border-border bg-surface-raised px-2.5 py-1 text-xs font-medium text-foreground transition-colors hover:border-gold hover:text-gold"
						>
							🕒 En 2 semanas
						</button>
						{#if fechaDeseada}
							<button
								type="button"
								onclick={() => (fechaDeseada = '')}
								class="rounded-full border border-danger/30 px-2 py-1 text-xs text-danger transition-colors hover:bg-danger/10"
							>
								Quitar fecha
							</button>
						{/if}
					</div>
					{#if fechaAviso}
						<p class="text-xs {fechaAviso.tone}">{fechaAviso.text}</p>
					{:else}
						<p class="text-xs text-muted-foreground">
							El taller requiere un mínimo de 3 a 5 días hábiles.
						</p>
					{/if}
				</div>

				<!-- Contact Data -->
				<div class="grid gap-4 sm:grid-cols-2">
					<label class={label}>
						Tu nombre
						<input
							name="nombre"
							bind:value={nombre}
							autocomplete="name"
							required
							maxlength="80"
							placeholder="Ej. Sofía Morales"
							class={field}
						/>
					</label>

					<div class="flex flex-col gap-1.5">
						<label class={label}>
							WhatsApp
							<input
								name="whatsapp"
								type="tel"
								inputmode="numeric"
								bind:value={whatsapp}
								autocomplete="tel-national"
								placeholder="10 dígitos (ej. 9611234567)"
								required
								class={field}
							/>
						</label>
						<p class="text-xs text-muted-foreground">Ahí te enviaremos la cotización formal.</p>
					</div>
				</div>

				<!-- Delivery Method -->
				<div class="flex flex-col gap-2.5">
					<span class="text-sm font-semibold text-foreground">Método de entrega</span>
					<div class="grid gap-2.5 sm:grid-cols-3">
						{#each DELIVERY_METHODS as method (method.value)}
							<button
								type="button"
								onclick={() => (metodoEntrega = method.value)}
								class={cn(
									'flex items-center gap-3 rounded-xl border p-3 text-left text-sm transition-all',
									metodoEntrega === method.value
										? 'border-gold bg-gold-fill/10 font-semibold text-foreground shadow-sm'
										: 'border-border bg-surface text-muted-foreground hover:border-foreground/40'
								)}
							>
								<input
									type="radio"
									name="metodoEntrega"
									value={method.value}
									bind:group={metodoEntrega}
									class="size-4 shrink-0 accent-gold"
								/>
								<span>{method.label}</span>
							</button>
						{/each}
					</div>

					{#if metodoEntrega !== 'recoger'}
						<div
							class="mt-3 grid gap-3.5 rounded-xl border border-border/80 bg-surface/50 p-4 sm:grid-cols-2"
						>
							<label class={cn(label, 'sm:col-span-2')}>
								Calle y número
								<input
									name="calle"
									bind:value={calle}
									autocomplete="address-line1"
									required
									maxlength="120"
									placeholder="Calle Central #123"
									class={field}
								/>
							</label>
							<label class={label}>
								Colonia
								<input
									name="colonia"
									bind:value={colonia}
									autocomplete="address-line2"
									required
									maxlength="80"
									placeholder="Centro"
									class={field}
								/>
							</label>
							<label class={label}>
								Código postal
								<input
									name="cp"
									inputmode="numeric"
									bind:value={cp}
									autocomplete="postal-code"
									maxlength="5"
									required
									placeholder="29000"
									class={field}
								/>
							</label>
							<label class={label}>
								Ciudad
								<input
									name="ciudad"
									bind:value={ciudad}
									autocomplete="address-level2"
									required
									maxlength="80"
									placeholder="Tuxtla Gutiérrez"
									class={field}
								/>
							</label>
							<label class={label}>
								Estado
								<input
									name="estado"
									bind:value={estado}
									autocomplete="address-level1"
									required
									maxlength="60"
									class={field}
								/>
							</label>
							<label class={cn(label, 'sm:col-span-2')}>
								Referencias (opcional)
								<input
									name="referencias_domicilio"
									bind:value={referenciasDomicilio}
									maxlength="200"
									placeholder="Portón café, entre 2a y 3a Poniente..."
									class={field}
								/>
							</label>
						</div>
					{/if}
				</div>
			</fieldset>

			<!-- LIVE ORDER SUMMARY CARD -->
			<div
				class="flex flex-col gap-3 rounded-2xl border border-gold/30 bg-gold-fill/5 p-4.5 shadow-xs md:p-5"
			>
				<div class="flex items-center gap-2 text-xs font-bold tracking-widest text-gold uppercase">
					<Sparkles size={14} /> Resumen de tu encargo
				</div>
				<div class="flex flex-col gap-1 text-sm text-foreground">
					<p class="text-base font-semibold">
						{computedQuantity}x {computedTipoProducto}
						{#if computedColor}
							<span class="font-normal text-muted-foreground">({computedColor})</span>
						{/if}
					</p>

					{#if isRopa && computedBreakdown.length > 0}
						<p class="text-xs text-muted-foreground">
							Prendas: <strong class="text-foreground"
								>{computedBreakdown
									.map((b) => `${b.cantidad}x ${b.talla}${b.color ? ` (${b.color})` : ''}`)
									.join(', ')}</strong
							>
						</p>
					{/if}

					<div class="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
						{#if fechaDeseada}
							<span
								>📅 Fecha requerida: <strong class="text-foreground">{fechaDeseada}</strong></span
							>
						{/if}
						<span
							>📦 Entrega: <strong class="text-foreground"
								>{metodoEntrega === 'recoger'
									? 'Recoger en taller (Tuxtla)'
									: 'Envío a domicilio'}</strong
							></span
						>
					</div>
				</div>
			</div>

			<!-- SUBMIT BUTTON & DISCLAIMER -->
			<div class="flex flex-col gap-3">
				<div aria-live="polite">
					{#if form?.message}<p class="text-sm text-danger" role="alert">{form.message}</p>{/if}
				</div>
				<button
					type="submit"
					disabled={sending}
					class="inline-flex min-h-13 cursor-pointer items-center justify-center gap-2 rounded-full bg-primary px-8 text-base font-medium text-primary-foreground transition-all hover:bg-primary-hover hover:shadow-lg disabled:opacity-50"
				>
					<Sparkles size={18} stroke-width={1.75} />
					{sending ? 'Registrando tu encargo…' : 'Enviar encargo para cotizar'}
				</button>
				<p class="text-center text-xs text-muted-foreground">
					✨ No pagas nada ahora: revisaremos tus requerimientos y te responderemos por WhatsApp con
					la cotización exacta y opciones de personalización.
				</p>
			</div>
		</form>
	{/if}
</div>
