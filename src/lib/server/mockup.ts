import sharp, { type OverlayOptions } from 'sharp';

/** Print area in pixels of the real base photo (spec section 10, `garment_bases.area_impresion`). */
export type PrintArea = { x: number; y: number; ancho: number };

export type MockupInput = {
	base: Buffer;
	/** Transparent PNG of the design; it never leaves the server on its own. */
	design: Buffer;
	area: PrintArea;
	/** Logo for the watermark; omitted only in tests and admin previews. */
	watermark?: Buffer;
	/** Longest side of the served image (spec section 5.3: bounded resolution). */
	maxSize?: number;
};

/** Watermark width as a share of the base width, and its opacity. */
const WATERMARK_SCALE = 0.1;
const WATERMARK_OPACITY = 0.18;

/** RGBA layer ready to composite, keyed by its rendered size. */
type RawLayer = { data: Buffer; width: number; height: number; channels: 4 };

/** Watermarks are cheap to reuse: one per rendered size and server instance. */
const watermarkLayers = new Map<number, Promise<RawLayer>>();
const WATERMARK_CACHE_MAX = 12;

function watermarkLayer(source: Buffer, size: number): Promise<RawLayer> {
	const hit = watermarkLayers.get(size);
	if (hit) return hit;

	const r = size / 2;
	const mask = Buffer.from(
		`<svg width="${size}" height="${size}"><circle cx="${r}" cy="${r}" r="${r}" fill="#fff" fill-opacity="${WATERMARK_OPACITY}"/></svg>`
	);
	const pending = (async (): Promise<RawLayer> => {
		const { data, info } = await sharp(source)
			.resize(size, size, { fit: 'cover' })
			.ensureAlpha()
			.composite([{ input: mask, blend: 'dest-in' }])
			.raw()
			.toBuffer({ resolveWithObject: true });
		return { data, width: info.width, height: info.height, channels: 4 };
	})();

	watermarkLayers.set(size, pending);
	pending.catch(() => watermarkLayers.delete(size));
	if (watermarkLayers.size > WATERMARK_CACHE_MAX) {
		watermarkLayers.delete(watermarkLayers.keys().next().value!);
	}
	return pending;
}

/** Design scaled to the print area, as a raw RGBA layer cropped to the visible height. */
async function designLayer(
	design: Buffer,
	width: number,
	visibleHeight: number
): Promise<RawLayer | null> {
	const { data, info } = await sharp(design)
		.resize({ width })
		.ensureAlpha()
		.raw()
		.toBuffer({ resolveWithObject: true });
	const height = Math.min(visibleHeight, info.height);
	if (height <= 0) return null;
	const rowBytes = info.width * info.channels;
	const cropped = height === info.height ? data : data.subarray(0, rowBytes * height);
	return { data: cropped, width: info.width, height, channels: 4 };
}

function clamp(value: number, min: number, max: number): number {
	return Math.min(Math.max(value, min), max);
}

/** Scales a buffer down to fit `maxSize` (never up), returning its target dimensions. */
function targetSize(width: number, height: number, maxSize: number) {
	const scale = Math.min(1, maxSize / Math.max(width, height));
	return {
		scale,
		width: Math.max(1, Math.round(width * scale)),
		height: Math.max(1, Math.round(height * scale))
	};
}

/**
 * Composes design + watermark over a base garment photo and returns a WebP no larger
 * than `maxSize`. Coordinates are in pixels of the original base photo.
 *
 * Todo ocurre en un solo pipeline de sharp: se resizea la base al tamaño final, se
 * componen capas RAW (sin PNG intermedios) y se codifica WebP una sola vez.
 */
export async function composeMockup({
	base,
	design,
	area,
	watermark,
	maxSize = 1000
}: MockupInput): Promise<Buffer> {
	const { width, height } = await sharp(base).metadata();
	if (!width || !height) throw new Error('base image has no dimensions');

	const { x, y, ancho } = area;
	const valid =
		[x, y, ancho].every(Number.isInteger) &&
		x >= 0 &&
		y >= 0 &&
		ancho > 0 &&
		x + ancho <= width &&
		y < height;
	if (!valid) throw new Error(`print area ${JSON.stringify(area)} is outside the base`);

	const target = targetSize(width, height, maxSize);
	const left = Math.round(x * target.scale);
	const top = Math.round(y * target.scale);
	const designWidth = Math.max(1, Math.round(ancho * target.scale));
	const visibleHeight = Math.min(Math.round((height - y) * target.scale), target.height - top) || 1;

	const layers: OverlayOptions[] = [];
	const layer = await designLayer(design, designWidth, visibleHeight);
	if (layer) {
		layers.push({
			input: layer.data,
			raw: { width: layer.width, height: layer.height, channels: layer.channels },
			left,
			top
		});
	}

	if (watermark) {
		const originalMarkSize = Math.max(1, Math.round(width * WATERMARK_SCALE));
		const markSize = Math.max(1, Math.round(originalMarkSize * target.scale));
		const mark = await watermarkLayer(watermark, markSize);
		const margin = Math.round(markSize * 0.25);
		// Centered under the visible design, like before, but in final-image pixels.
		const designHeight = layer?.height ?? 0;
		const markLeft = clamp(
			left + Math.round((designWidth - markSize) / 2),
			0,
			target.width - markSize
		);
		const markTop = clamp(top + designHeight + margin, 0, target.height - markSize);
		layers.push({
			input: mark.data,
			raw: { width: mark.width, height: mark.height, channels: mark.channels },
			left: markLeft,
			top: markTop
		});
	}

	return sharp(base)
		.resize({ width: target.width, height: target.height, fit: 'inside', withoutEnlargement: true })
		.composite(layers)
		.webp({ quality: 80 })
		.toBuffer();
}

/** Real product photo (mugs, candles…): resized WebP with the watermark in the bottom-right corner. */
export async function watermarkPhoto({
	photo,
	watermark,
	maxSize = 1000
}: {
	photo: Buffer;
	watermark: Buffer;
	maxSize?: number;
}): Promise<Buffer> {
	const meta = await sharp(photo).metadata();
	if (!meta.width || !meta.height) throw new Error('photo has no dimensions');

	// EXIF orientations 5–8 rotate the image, swapping its width and height.
	const swap = (meta.orientation ?? 1) >= 5;
	const sourceWidth = swap ? meta.height : meta.width;
	const sourceHeight = swap ? meta.width : meta.height;
	const target = targetSize(sourceWidth, sourceHeight, maxSize);

	const markSize = Math.max(1, Math.round(sourceWidth * WATERMARK_SCALE * target.scale));
	const mark = await watermarkLayer(watermark, markSize);
	const margin = Math.round(markSize * 0.25);

	return sharp(photo)
		.rotate()
		.resize({ width: target.width, height: target.height, fit: 'inside', withoutEnlargement: true })
		.composite([
			{
				input: mark.data,
				raw: { width: mark.width, height: mark.height, channels: mark.channels },
				left: Math.max(0, target.width - mark.width - margin),
				top: Math.max(0, target.height - mark.height - margin)
			}
		])
		.webp({ quality: 80 })
		.toBuffer();
}
