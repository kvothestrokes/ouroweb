import { describe, expect, it } from 'vitest';
import {
	aggregateGarmentUnits,
	customRequestFromForm,
	customRequestTypeFromForm,
	parseSizeBreakdown
} from './custom-request.js';

function form(fields: Record<string, string>) {
	const data = new FormData();
	for (const [key, value] of Object.entries(fields)) data.set(key, value);
	return data;
}

describe('customRequestTypeFromForm', () => {
	it('reads name, "desde" price in pesos and visibility', () => {
		expect(
			customRequestTypeFromForm(
				form({ nombre: ' Termo grabado ', precio_desde: '250', activo: 'on' })
			)
		).toEqual({
			ok: true,
			value: { nombre: 'Termo grabado', precio_desde: 25000, activo: true }
		});
	});

	it('allows an empty price ("por cotizar") and hidden types', () => {
		expect(customRequestTypeFromForm(form({ nombre: 'Vela', precio_desde: '' }))).toEqual({
			ok: true,
			value: { nombre: 'Vela', precio_desde: null, activo: false }
		});
	});

	it('rejects a missing name or a bad price', () => {
		expect(customRequestTypeFromForm(form({ nombre: '' }))).toEqual({
			ok: false,
			message: 'Escribe el nombre del tipo de encargo.'
		});
		expect(customRequestTypeFromForm(form({ nombre: 'Taza', precio_desde: 'abc' }))).toEqual({
			ok: false,
			message: 'Escribe el precio «desde» en pesos (ej. 250).'
		});
	});
});

describe('customRequestFromForm', () => {
	const base = {
		tipo: '',
		descripcion: 'Un termo con el logo de mi equipo\ny mi nombre',
		cantidad: '3',
		fecha_deseada: '2026-11-20',
		nombre: 'Ana',
		whatsapp: '9612423984',
		metodoEntrega: 'recoger'
	};
	const today = new Date('2026-10-22T12:00:00Z');

	it('reads the request and the contact data', () => {
		const result = customRequestFromForm(form(base), today);
		expect(result).toEqual({
			ok: true,
			value: {
				request: {
					custom_request_type_id: null,
					descripcion: 'Un termo con el logo de mi equipo\ny mi nombre',
					cantidad: 3,
					fecha_deseada: '2026-11-20',
					tipo_producto: null,
					color: null,
					desglose_tallas: []
				},
				contact: {
					nombre: 'Ana',
					whatsapp: '529612423984',
					metodoEntrega: 'recoger',
					direccion: null,
					notas: ''
				}
			}
		});
	});

	it('reads the address for delivery', () => {
		const result = customRequestFromForm(
			form({
				...base,
				metodoEntrega: 'domicilio',
				calle: 'Av. Central 1',
				colonia: 'Centro',
				cp: '29000',
				ciudad: 'Tuxtla',
				estado: 'Chiapas'
			}),
			today
		);
		expect(result.ok && result.value.contact.direccion?.cp).toBe('29000');
	});

	it('rejects a missing description, a bad quantity or a past date', () => {
		expect(customRequestFromForm(form({ ...base, descripcion: ' ' }), today)).toEqual({
			ok: false,
			message: 'Cuéntanos qué te gustaría que hiciéramos.'
		});
		expect(customRequestFromForm(form({ ...base, cantidad: '0' }), today).ok).toBe(false);
		expect(customRequestFromForm(form({ ...base, fecha_deseada: '2026-10-01' }), today)).toEqual({
			ok: false,
			message: 'La fecha deseada debe ser de hoy en adelante.'
		});
		expect(customRequestFromForm(form({ ...base, fecha_deseada: '' }), today).ok).toBe(true);
	});

	it('reads structured product type, color, and calculates total pieces from size breakdown', () => {
		const result = customRequestFromForm(
			form({
				...base,
				tipo_producto: 'Playera Cuello Redondo',
				color: 'Negro',
				cantidad: '1', // Overridden by sum of breakdown (2 + 1 = 3)
				desglose_tallas: JSON.stringify([
					{ talla: 'M', cantidad: 2 },
					{ talla: 'G', cantidad: 1 }
				])
			}),
			today
		);
		expect(result.ok).toBe(true);
		if (!result.ok) return;
		expect(result.value.request.tipo_producto).toBe('Playera Cuello Redondo');
		expect(result.value.request.color).toBe('Negro');
		expect(result.value.request.cantidad).toBe(3);
		expect(result.value.request.desglose_tallas).toEqual([
			{ talla: 'M', cantidad: 2 },
			{ talla: 'G', cantidad: 1 }
		]);
	});
});

describe('parseSizeBreakdown', () => {
	it('parses valid JSON strings and filters invalid or zero-quantity items', () => {
		expect(
			parseSizeBreakdown(
				JSON.stringify([
					{ talla: 'CH', cantidad: 1 },
					{ talla: 'M', cantidad: 0 },
					{ talla: '', cantidad: 2 },
					{ talla: 'XL', cantidad: 3 }
				])
			)
		).toEqual([
			{ talla: 'CH', cantidad: 1 },
			{ talla: 'XL', cantidad: 3 }
		]);
	});

	it('parses color field in items when present', () => {
		expect(
			parseSizeBreakdown(
				JSON.stringify([
					{ talla: 'CH', cantidad: 1, color: 'Negro' },
					{ talla: 'M', cantidad: 2, color: 'Blanco' }
				])
			)
		).toEqual([
			{ talla: 'CH', cantidad: 1, color: 'Negro' },
			{ talla: 'M', cantidad: 2, color: 'Blanco' }
		]);
	});

	it('handles empty, null, or malformed values gracefully', () => {
		expect(parseSizeBreakdown('')).toEqual([]);
		expect(parseSizeBreakdown(null)).toEqual([]);
		expect(parseSizeBreakdown('invalid-json')).toEqual([]);
		expect(parseSizeBreakdown({})).toEqual([]);
	});
});

describe('aggregateGarmentUnits', () => {
	it('aggregates multiple units grouping by matching size and color', () => {
		const units = [
			{ id: '1', talla: 'M', color: 'Negro' },
			{ id: '2', talla: 'G', color: 'Blanco' },
			{ id: '3', talla: 'M', color: 'Negro' },
			{ id: '4', talla: 'CH', color: 'Negro' }
		];
		const result = aggregateGarmentUnits(units);
		expect(result.cantidad).toBe(4);
		expect(result.color).toBe('Negro, Blanco');
		expect(result.desglose_tallas).toEqual([
			{ talla: 'M', cantidad: 2, color: 'Negro' },
			{ talla: 'G', cantidad: 1, color: 'Blanco' },
			{ talla: 'CH', cantidad: 1, color: 'Negro' }
		]);
	});

	it('handles a single unit', () => {
		const result = aggregateGarmentUnits([{ id: '1', talla: 'M', color: 'Negro' }]);
		expect(result).toEqual({
			cantidad: 1,
			color: 'Negro',
			desglose_tallas: [{ talla: 'M', cantidad: 1, color: 'Negro' }]
		});
	});

	it('handles empty units gracefully', () => {
		const result = aggregateGarmentUnits([]);
		expect(result).toEqual({
			cantidad: 1,
			color: '',
			desglose_tallas: []
		});
	});
});
