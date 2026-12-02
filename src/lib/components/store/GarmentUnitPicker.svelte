<script lang="ts">
	import Copy from '@lucide/svelte/icons/copy';
	import Plus from '@lucide/svelte/icons/plus';
	import Trash from '@lucide/svelte/icons/trash';
	import type { GarmentUnit } from '#lib/domain/custom-request.js';
	import { cn } from '#lib/utils.js';

	export const DEFAULT_GARMENT_COLORS = [
		{ nombre: 'Negro', hex: '#111111' },
		{ nombre: 'Blanco', hex: '#ffffff' },
		{ nombre: 'Gris Jaspe', hex: '#8a8d8f' },
		{ nombre: 'Azul Marino', hex: '#1b2a4a' },
		{ nombre: 'Rojo', hex: '#8b1e22' },
		{ nombre: 'Verde Militar', hex: '#4b5320' },
		{ nombre: 'Rosa Pastel', hex: '#f7c5cc' },
		{ nombre: 'Arena', hex: '#d9cdb8' }
	];

	export const DEFAULT_GARMENT_SIZES = ['CH', 'M', 'G', 'XG', 'XXG'];

	type Props = {
		tallas?: string[];
		colores?: { nombre: string; hex: string }[];
		units: GarmentUnit[];
		onchange?: (units: GarmentUnit[]) => void;
	};

	let {
		tallas = DEFAULT_GARMENT_SIZES,
		colores = DEFAULT_GARMENT_COLORS,
		units = $bindable([]),
		onchange
	}: Props = $props();

	const availableTallas = $derived(tallas && tallas.length > 0 ? tallas : DEFAULT_GARMENT_SIZES);
	const availableColores = $derived(
		colores && colores.length > 0 ? colores : DEFAULT_GARMENT_COLORS
	);

	const defaultTalla = $derived(availableTallas[1] ?? availableTallas[0] ?? 'M');
	const defaultColor = $derived(availableColores[0]?.nombre ?? 'Negro');

	$effect(() => {
		if (units.length === 0) {
			units = [
				{
					id: crypto.randomUUID(),
					talla: defaultTalla,
					color: defaultColor
				}
			];
			onchange?.(units);
		}
	});

	function addUnit() {
		const lastUnit = units[units.length - 1];
		const newUnit: GarmentUnit = {
			id: crypto.randomUUID(),
			talla: lastUnit ? lastUnit.talla : defaultTalla,
			color: lastUnit ? lastUnit.color : defaultColor
		};
		units = [...units, newUnit];
		onchange?.(units);
	}

	function duplicateUnit(index: number) {
		const target = units[index];
		if (!target) return;
		const duplicated: GarmentUnit = {
			id: crypto.randomUUID(),
			talla: target.talla,
			color: target.color
		};
		units = [...units.slice(0, index + 1), duplicated, ...units.slice(index + 1)];
		onchange?.(units);
	}

	function removeUnit(index: number) {
		if (units.length <= 1) return;
		units = units.filter((_, i) => i !== index);
		onchange?.(units);
	}

	function updateTalla(index: number, talla: string) {
		units = units.map((u, i) => (i === index ? { ...u, talla } : u));
		onchange?.(units);
	}

	function updateColor(index: number, color: string) {
		units = units.map((u, i) => (i === index ? { ...u, color } : u));
		onchange?.(units);
	}
</script>

<div class="flex flex-col gap-4">
	<div class="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
		<div>
			<span class="text-sm font-semibold text-foreground">
				Configura tus prendas (talla y color por unidad)
			</span>
			<p class="text-xs text-muted-foreground">
				Cada prenda puede tener una talla y color independiente.
			</p>
		</div>
		<div
			class="inline-flex w-fit items-center gap-1.5 rounded-full border border-gold/40 bg-gold-fill/10 px-3 py-1 text-xs font-bold text-gold"
		>
			<span>{units.length}</span>
			<span>{units.length === 1 ? 'prenda' : 'prendas'}</span>
		</div>
	</div>

	<!-- Units List -->
	<div class="flex flex-col gap-3">
		{#each units as unit, index (unit.id ?? index)}
			{@const isCustomColor = !availableColores.some(
				(c) => c.nombre.toLowerCase() === unit.color.toLowerCase()
			)}
			<div
				class="flex flex-col gap-3.5 rounded-2xl border border-border/80 bg-surface/70 p-4 shadow-xs transition-all hover:border-border"
			>
				<!-- Unit header -->
				<div class="flex items-center justify-between">
					<div class="flex items-center gap-2">
						<span class="font-display text-sm font-bold text-foreground">
							Prenda #{index + 1}
						</span>
						<span
							class="rounded-md border border-gold/30 bg-gold-fill/10 px-2 py-0.5 text-xs font-medium text-gold"
						>
							Talla {unit.talla} · {unit.color}
						</span>
					</div>

					<div class="flex items-center gap-1.5">
						<button
							type="button"
							onclick={() => duplicateUnit(index)}
							class="inline-flex min-h-8 items-center gap-1.5 rounded-lg border border-border bg-surface px-2.5 text-xs font-medium text-muted-foreground transition-colors hover:border-gold hover:text-foreground"
							title="Duplicar prenda con misma talla y color"
						>
							<Copy size={13} />
							<span class="hidden sm:inline">Duplicar</span>
						</button>

						{#if units.length > 1}
							<button
								type="button"
								onclick={() => removeUnit(index)}
								class="grid size-8 place-items-center rounded-lg border border-border bg-surface text-muted-foreground transition-colors hover:border-danger hover:text-danger"
								title="Eliminar prenda #{index + 1}"
								aria-label="Eliminar prenda #{index + 1}"
							>
								<Trash size={14} />
							</button>
						{/if}
					</div>
				</div>

				<!-- Talla Selector -->
				<div class="flex flex-col gap-1.5">
					<span class="text-xs font-medium text-muted-foreground">Talla de esta prenda</span>
					<div class="flex flex-wrap gap-1.5">
						{#each availableTallas as t (t)}
							<button
								type="button"
								onclick={() => updateTalla(index, t)}
								class={cn(
									'min-w-11 rounded-lg border px-3 py-1.5 text-xs font-bold transition-all',
									unit.talla === t
										? 'border-gold bg-gold-fill text-on-gold shadow-xs'
										: 'border-border bg-surface text-foreground hover:border-foreground/40'
								)}
								aria-label="Prenda #{index + 1} talla {t}"
							>
								{t}
							</button>
						{/each}
					</div>
				</div>

				<!-- Color Swatches & Custom Option -->
				<div class="flex flex-col gap-1.5">
					<div class="flex items-center justify-between">
						<span class="text-xs font-medium text-muted-foreground">
							Color: <strong class="text-foreground">{unit.color}</strong>
						</span>
					</div>

					<div class="flex flex-wrap items-center gap-2">
						{#each availableColores as c (c.nombre)}
							<button
								type="button"
								onclick={() => updateColor(index, c.nombre)}
								class={cn(
									'flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-medium transition-all',
									unit.color.toLowerCase() === c.nombre.toLowerCase()
										? 'border-gold bg-surface font-semibold shadow-xs ring-2 ring-gold/40'
										: 'border-border bg-surface text-foreground hover:border-foreground/40'
								)}
								aria-label="Prenda #{index + 1} color {c.nombre}"
							>
								<span
									class="size-3.5 shrink-0 rounded-full border border-black/20 shadow-xs"
									style:background-color={c.hex}
								></span>
								<span class="text-foreground">{c.nombre}</span>
							</button>
						{/each}
					</div>

					<!-- Optional custom shade text -->
					<div class="mt-1 flex items-center gap-2">
						<label class="flex flex-1 items-center gap-2 text-xs text-muted-foreground">
							<span>Otro color:</span>
							<input
								type="text"
								value={isCustomColor ? unit.color : ''}
								oninput={(e) => {
									const val = e.currentTarget.value.trim();
									if (val) updateColor(index, val);
								}}
								placeholder="Ej. Tinto, Mostaza, Jaspe obscuro…"
								class="h-8 flex-1 rounded-lg border border-border bg-surface px-2.5 text-xs text-foreground placeholder:text-muted-foreground focus:border-gold focus:outline-none"
							/>
						</label>
					</div>
				</div>
			</div>
		{/each}
	</div>

	<!-- Add Unit Button & Summary -->
	<div class="flex flex-col gap-2 pt-1 sm:flex-row sm:items-center sm:justify-between">
		<button
			type="button"
			onclick={addUnit}
			class="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-dashed border-border bg-surface/50 px-5 py-2.5 text-sm font-semibold text-foreground transition-all hover:border-gold hover:bg-gold-fill/5"
		>
			<Plus size={16} class="text-gold" />
			<span>Agregar otra prenda (+1)</span>
		</button>
		<p class="text-xs text-muted-foreground">
			Total en tu encargo: <strong class="text-foreground">{units.length}</strong>
			{units.length === 1 ? 'prenda' : 'prendas'}
		</p>
	</div>
</div>
