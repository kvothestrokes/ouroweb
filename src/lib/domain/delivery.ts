export const DELIVERY_METHODS = [
	{ value: 'recoger', label: 'Recoger en el taller' },
	{ value: 'domicilio', label: 'Entrega a domicilio (local)' },
	{ value: 'paqueteria', label: 'Paquetería nacional' }
] as const;

export type DeliveryMethod = (typeof DELIVERY_METHODS)[number]['value'];

export function deliveryLabel(method: DeliveryMethod): string {
	return DELIVERY_METHODS.find((option) => option.value === method)?.label ?? method;
}
