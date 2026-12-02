/** Cálculos puros del cotizador B2B, sin zod: se pueden usar en el navegador. */

export type B2bVolumeBracket = {
	min: number;
	/** Unit price in cents (MXN). */
	precio_unitario: number;
	etiqueta: string;
};

export type B2bSimulatorLine = {
	id: string;
	nombre: string;
	unidad: string;
	/** Retail unit price in cents (anchor price). */
	precio_normal: number;
	escalas: B2bVolumeBracket[];
};

export type VolumeSimulation = {
	cantidad: number;
	precioNormalUnitario: number;
	precioUnitario: number;
	subtotalNormal: number;
	totalEstimado: number;
	ahorroPorPieza: number;
	ahorroTotal: number;
	porcentajeAhorro: number;
	escalaActiva: B2bVolumeBracket | null;
	siguienteEscala: B2bVolumeBracket | null;
	piezasParaSiguienteEscala: number;
};

/**
 * Price Anchoring & Goal-Gradient simulator:
 * computes the active wholesale bracket, savings vs. retail anchor price,
 * and the exact pieces needed to unlock the next discount tier.
 */
export function simulateVolumePricing(
	line: B2bSimulatorLine,
	rawQuantity: number
): VolumeSimulation {
	const cantidad = Math.max(1, Math.min(5000, Math.trunc(Number(rawQuantity) || 1)));
	const sorted = [...line.escalas].sort((a, b) => a.min - b.min);

	let escalaActiva: B2bVolumeBracket | null = null;
	let siguienteEscala: B2bVolumeBracket | null = null;

	for (const bracket of sorted) {
		if (cantidad >= bracket.min) {
			escalaActiva = bracket;
		} else if (!siguienteEscala) {
			siguienteEscala = bracket;
		}
	}

	const precioNormalUnitario = line.precio_normal;
	const precioUnitario = escalaActiva ? escalaActiva.precio_unitario : precioNormalUnitario;
	const subtotalNormal = precioNormalUnitario * cantidad;
	const totalEstimado = precioUnitario * cantidad;
	const ahorroPorPieza = Math.max(0, precioNormalUnitario - precioUnitario);
	const ahorroTotal = Math.max(0, subtotalNormal - totalEstimado);
	const porcentajeAhorro =
		subtotalNormal > 0 ? Math.round((ahorroTotal / subtotalNormal) * 100) : 0;
	const piezasParaSiguienteEscala = siguienteEscala
		? Math.max(0, siguienteEscala.min - cantidad)
		: 0;

	return {
		cantidad,
		precioNormalUnitario,
		precioUnitario,
		subtotalNormal,
		totalEstimado,
		ahorroPorPieza,
		ahorroTotal,
		porcentajeAhorro,
		escalaActiva,
		siguienteEscala,
		piezasParaSiguienteEscala
	};
}

export type LeadTimeClassification = {
	days: number | null;
	tier: 'flexible' | 'urgente' | 'proximo' | 'planeado';
	label: string;
};

export function localDate(now: Date): string {
	return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Mexico_City' }).format(now);
}

/** Classifies event deadline urgency to reassure or guide the B2B buyer. */
export function classifyLeadTime(
	fechaDeseada: string | null | undefined,
	now = new Date()
): LeadTimeClassification {
	if (!fechaDeseada || !/^\d{4}-\d{2}-\d{2}$/.test(fechaDeseada)) {
		return {
			days: null,
			tier: 'flexible',
			label: 'Producción estándar (3 a 6 días hábiles tras aprobar mockup)'
		};
	}
	const todayIso = localDate(now);
	const start = Date.parse(`${todayIso}T00:00:00Z`);
	const target = Date.parse(`${fechaDeseada}T00:00:00Z`);
	if (Number.isNaN(target) || target < start) {
		return {
			days: null,
			tier: 'flexible',
			label: 'Elige una fecha de hoy en adelante'
		};
	}
	const days = Math.round((target - start) / (1000 * 60 * 60 * 24));
	if (days <= 5) {
		return {
			days,
			tier: 'urgente',
			label: `Entrega prioritaria (${days === 0 ? 'hoy' : `en ${days} días`}): revisaremos disponibilidad inmediata en taller`
		};
	}
	if (days <= 12) {
		return {
			days,
			tier: 'proximo',
			label: `Tiempo ideal (${days} días): margen cómodo para mockup y producción`
		};
	}
	return {
		days,
		tier: 'planeado',
		label: `Planeación anticipada (${days} días): excelente para programar tu lote y asegurar fecha`
	};
}
