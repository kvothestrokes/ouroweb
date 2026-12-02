import sharp, { type Metadata } from 'sharp';
import { MAX_PHOTO_WIDTH } from '#lib/domain/design-variant.js';
import { MAX_INPUT_PIXELS, MAX_UPLOAD_BYTES } from './design-files.js';
import { uploadImage } from './imagekit.js';

export { MAX_PHOTO_WIDTH };

const MIN_PHOTO_WIDTH = 600;
const FORMATS = new Set(['jpeg', 'png', 'webp']);
const NOT_A_PHOTO = 'La foto debe ser JPG, PNG o WebP.';

export type PreparedPhoto =
	{ ok: true; bytes: Buffer; width: number; height: number } | { ok: false; message: string };

/** Validates a real product photo and normalizes it to WebP no wider than MAX_PHOTO_WIDTH. */
export async function preparePhoto(file: File): Promise<PreparedPhoto> {
	if (file.size === 0) return { ok: false, message: NOT_A_PHOTO };
	if (file.size > MAX_UPLOAD_BYTES) return { ok: false, message: 'La foto pesa más de 15 MB.' };
	const input = Buffer.from(await file.arrayBuffer());
	const open = () => sharp(input, { limitInputPixels: MAX_INPUT_PIXELS });

	let meta: Metadata;
	try {
		meta = await open().metadata();
	} catch {
		return { ok: false, message: NOT_A_PHOTO };
	}
	if (!meta.format || !FORMATS.has(meta.format) || !meta.width) {
		return { ok: false, message: NOT_A_PHOTO };
	}
	if (meta.width * (meta.height ?? 0) > MAX_INPUT_PIXELS) {
		return { ok: false, message: 'La foto es demasiado grande (máximo 40 megapíxeles).' };
	}
	if (meta.width < MIN_PHOTO_WIDTH) {
		return {
			ok: false,
			message: `La foto es muy pequeña: súbela de al menos ${MIN_PHOTO_WIDTH} px de ancho.`
		};
	}

	const { data: bytes, info } = await open()
		.rotate() // honor the camera orientation before EXIF is dropped
		.resize({ width: MAX_PHOTO_WIDTH, withoutEnlargement: true })
		.webp({ quality: 85 })
		.toBuffer({ resolveWithObject: true });
	return { ok: true, bytes, width: info.width, height: info.height };
}

const MIN_LOGO_WIDTH = 80;
const MAX_LOGO_DIMENSION = 1200;

/**
 * Validates a company logo (PNG, WebP, or JPG) and normalizes it to WebP
 * preserving alpha transparency for dark/light mockup surfaces.
 */
export async function prepareLogoPhoto(file: File): Promise<PreparedPhoto> {
	if (file.size === 0)
		return { ok: false, message: 'El archivo del logotipo debe ser PNG, WebP o JPG.' };
	if (file.size > MAX_UPLOAD_BYTES) return { ok: false, message: 'El logotipo pesa más de 15 MB.' };
	const input = Buffer.from(await file.arrayBuffer());
	const open = () => sharp(input, { limitInputPixels: MAX_INPUT_PIXELS });

	let meta: Metadata;
	try {
		meta = await open().metadata();
	} catch {
		return { ok: false, message: 'El archivo del logotipo debe ser PNG, WebP o JPG.' };
	}
	if (!meta.format || !FORMATS.has(meta.format) || !meta.width) {
		return { ok: false, message: 'El archivo del logotipo debe ser PNG, WebP o JPG.' };
	}
	if (meta.width * (meta.height ?? 0) > MAX_INPUT_PIXELS) {
		return { ok: false, message: 'La imagen es demasiado grande (máximo 40 megapíxeles).' };
	}
	if (meta.width < MIN_LOGO_WIDTH) {
		return {
			ok: false,
			message: `El logotipo es muy pequeño: súbelo de al menos ${MIN_LOGO_WIDTH} px de ancho.`
		};
	}

	const { data: bytes, info } = await open()
		.rotate()
		.resize({
			width: MAX_LOGO_DIMENSION,
			height: MAX_LOGO_DIMENSION,
			fit: 'inside',
			withoutEnlargement: true
		})
		.webp({ quality: 90, alphaQuality: 100 })
		.toBuffer({ resolveWithObject: true });
	return { ok: true, bytes, width: info.width, height: info.height };
}

/** Validates and uploads a product photo to the `products` folder; returns its path. */
export async function storeProductPhoto(
	file: File
): Promise<{ ok: true; path: string } | { ok: false; message: string }> {
	const prepared = await preparePhoto(file);
	if (!prepared.ok) return prepared;
	try {
		const path = await uploadImage(
			new File([new Uint8Array(prepared.bytes)], 'producto.webp', { type: 'image/webp' }),
			'products'
		);
		return { ok: true, path };
	} catch {
		return { ok: false, message: 'No pudimos subir la foto. Intenta de nuevo.' };
	}
}
