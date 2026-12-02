import { error, redirect } from '@sveltejs/kit';
import sharp from 'sharp';
import { categoryImageVersion } from '#lib/domain/store-product.js';
import { renderDesignMockup } from './designs.js';
import { parseFotoKey, loadWatermarkSource } from './garment-assets.js';
import { downloadImage } from './imagekit.js';
import { watermarkPhoto } from './mockup.js';
import { isPublicProduct, publicDb } from './store.js';
import { supabaseAdmin } from './supabase-admin.js';

/** Widths the store asks for (srcset); anything else is rejected so the CDN cache stays small. */
export const STORE_IMAGE_WIDTHS = [200, 400, 800, 1000] as const;

/**
 * Only `w` (an allowed width) and `v` (the product version) are accepted, and `v` must be
 * the current one: otherwise `?v=1`, `?v=2`… would each miss the CDN cache and make the
 * server compose the image again. A stale or missing `v` redirects to the current URL.
 */
export function canonicalImageQuery(url: URL, version: number): number {
	const params = url.searchParams;
	if ([...params.keys()].some((key) => key !== 'w' && key !== 'v'))
		error(400, 'Parámetro no permitido');
	const width = Number(params.get('w') ?? 800);
	if (!STORE_IMAGE_WIDTHS.includes(width as (typeof STORE_IMAGE_WIDTHS)[number])) {
		error(400, 'Tamaño no permitido');
	}
	if (params.get('v') !== String(version) || params.getAll('w').length > 1) {
		redirect(308, `${url.pathname}?w=${width}&v=${version}`);
	}
	return width;
}

/**
 * Composed mockup of a public product in one of its colors. The design path is read with
 * the secret key and never leaves the server; only the composed, watermarked image does.
 */
export async function productMockup(slug: string, color: string, url: URL): Promise<Buffer> {
	const { data: product } = await supabaseAdmin
		.from('products')
		.select(
			`id, tipo_imagen, updated_at,
			designs(path_prenda_oscura, path_prenda_clara),
			product_colors(garment_bases(foto, es_clara, area_impresion))`
		)
		.eq('slug', slug)
		.maybeSingle();
	if (!product || product.tipo_imagen !== 'mockup' || !product.designs) error(404, 'No encontrado');

	const base = product.product_colors
		.map((row) => row.garment_bases)
		.find((garment) => garment && parseFotoKey(garment.foto)?.color === color);
	if (!base || !(await isPublicProduct(product.id))) error(404, 'No encontrado');

	const width = canonicalImageQuery(url, Date.parse(product.updated_at));
	const webp = await renderDesignMockup(product.designs, base, { maxSize: width });
	if (!webp) error(404, 'No encontrado');
	return webp;
}

/** Real photo of a public product, resized and watermarked. */
export async function productPhoto(imageId: string, url: URL): Promise<Buffer> {
	const { data: image } = await supabaseAdmin
		.from('product_images')
		.select('imagekit_path, products(id, updated_at)')
		.eq('id', imageId)
		.maybeSingle();
	if (!image?.products || !(await isPublicProduct(image.products.id))) error(404, 'No encontrado');

	const width = canonicalImageQuery(url, Date.parse(image.products.updated_at));
	return watermarkPhoto({
		photo: await downloadImage(image.imagekit_path, [{ width }]),
		watermark: await loadWatermarkSource(),
		maxSize: width
	});
}

async function watermarked(path: string, width: number): Promise<Buffer> {
	return watermarkPhoto({
		// La CDN de ImageKit entrega la foto ya redimensionada: menos descarga y menos CPU.
		photo: await downloadImage(path, [{ width }]),
		watermark: await loadWatermarkSource(),
		maxSize: width
	});
}

/** Photo of an approved review. The path holds the folio, so only the server reads it. */
export async function reviewPhoto(id: string, url: URL): Promise<Buffer> {
	const { data } = await supabaseAdmin
		.from('reviews')
		.select('foto_path, updated_at')
		.eq('id', id)
		.eq('aprobada', true)
		.maybeSingle();
	if (!data?.foto_path) error(404, 'No encontrado');
	return watermarked(data.foto_path, canonicalImageQuery(url, Date.parse(data.updated_at)));
}

/** Gallery photo (spec F12). */
export async function galleryPhoto(id: string, url: URL): Promise<Buffer> {
	const { data } = await publicDb()
		.from('gallery_items')
		.select('imagekit_path, updated_at')
		.eq('id', id)
		.maybeSingle();
	if (!data) error(404, 'No encontrado');
	return watermarked(data.imagekit_path, canonicalImageQuery(url, Date.parse(data.updated_at)));
}

/** Category cover photo configured in `/admin/categorias`. */
export async function categoryPhoto(id: string, url: URL): Promise<Buffer> {
	const { data } = await publicDb()
		.from('categories')
		.select('imagen_hero')
		.eq('id', id)
		.maybeSingle();
	if (!data?.imagen_hero) error(404, 'No encontrado');
	const width = canonicalImageQuery(url, categoryImageVersion(data.imagen_hero));
	return watermarked(data.imagen_hero, width);
}

/** B2B portfolio or corporate package photo configured in `/admin/empresas`. */
export async function b2bPhoto(id: string, url: URL): Promise<Buffer> {
	const { data: portfolio } = await publicDb()
		.from('b2b_portfolio')
		.select('imagekit_path, updated_at')
		.eq('id', id)
		.maybeSingle();
	if (portfolio?.imagekit_path) {
		return watermarked(
			portfolio.imagekit_path,
			canonicalImageQuery(url, Date.parse(portfolio.updated_at))
		);
	}

	const { data: pack } = await publicDb()
		.from('b2b_packages')
		.select('imagekit_path, updated_at')
		.eq('id', id)
		.maybeSingle();
	if (!pack?.imagekit_path) error(404, 'No encontrado');
	return watermarked(pack.imagekit_path, canonicalImageQuery(url, Date.parse(pack.updated_at)));
}

/**
 * Preloaded prospect logo configured in `/admin/empresas`.
 * Served unwatermarked and preserving alpha transparency so the company's own
 * identity renders authentically on dark/light mockup surfaces.
 */
export async function b2bProspectLogo(id: string, url: URL): Promise<Buffer> {
	const { data: prospect } = await publicDb()
		.from('b2b_prospects')
		.select('logo_imagekit_path, updated_at')
		.eq('id', id)
		.eq('activo', true)
		.maybeSingle();
	if (!prospect?.logo_imagekit_path) error(404, 'No encontrado');

	const width = canonicalImageQuery(url, Date.parse(prospect.updated_at) || 1);
	const raw = await downloadImage(prospect.logo_imagekit_path, [{ width }]);
	return sharp(raw)
		.resize({ width, height: width, fit: 'inside', withoutEnlargement: true })
		.webp({ quality: 90, alphaQuality: 100 })
		.toBuffer();
}

/**
 * Reviews and gallery photos can be hidden or deleted at any time, so the CDN keeps them
 * for an hour only.
 */
export const SHORT_IMAGE_HEADERS = {
	'content-type': 'image/webp',
	'cache-control': 'public, max-age=3600, s-maxage=3600'
};

/**
 * CDN cache of a week: URLs carry the product version, so a saved product gets new URLs,
 * and an image of a product hidden later stops being served within days.
 */
export const STORE_IMAGE_HEADERS = {
	'content-type': 'image/webp',
	// Las URLs llevan `?v=`, así que el contenido es inmutable para esa versión.
	'cache-control':
		'public, max-age=604800, s-maxage=604800, stale-while-revalidate=86400, immutable'
};
