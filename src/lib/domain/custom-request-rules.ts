/** Tipos y utilidades puras del encargo, sin zod: se pueden usar en el navegador. */

export type SizeBreakdownItem = {
	talla: string;
	cantidad: number;
	color?: string | null;
};

export type GarmentUnit = {
	id?: string;
	talla: string;
	color: string;
};

/**
 * Aggregates a list of individual garment units (e.g. from the per-unit UI)
 * into a consolidated `desglose_tallas` list, a combined `color` string, and total `cantidad`.
 */
export function aggregateGarmentUnits(units: GarmentUnit[]): {
	desglose_tallas: SizeBreakdownItem[];
	color: string;
	cantidad: number;
} {
	if (!units || units.length === 0) {
		return { desglose_tallas: [], color: '', cantidad: 1 };
	}

	const map = new Map<string, { talla: string; color: string; cantidad: number }>();
	const colorsSeen: string[] = [];

	for (const u of units) {
		const talla = u.talla.trim();
		const color = u.color.trim();
		if (!talla) continue;
		if (color && !colorsSeen.includes(color)) {
			colorsSeen.push(color);
		}
		const key = `${talla}:::${color}`;
		const existing = map.get(key);
		if (existing) {
			existing.cantidad += 1;
		} else {
			map.set(key, { talla, color, cantidad: 1 });
		}
	}

	const desglose_tallas: SizeBreakdownItem[] = Array.from(map.values()).map((item) => ({
		talla: item.talla,
		cantidad: item.cantidad,
		...(item.color ? { color: item.color } : {})
	}));

	const cantidad = units.length > 0 ? units.length : 1;
	const color = colorsSeen.join(', ');

	return { desglose_tallas, color, cantidad };
}

export const MAX_REFERENCE_IMAGES = 3;
