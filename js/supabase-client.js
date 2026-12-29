import { covers } from './covers.js';
import { unitCents } from './pricing.mjs';

export const normalize = value => String(value ?? '').trim().toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');

export const projectUrl = 'https://vfwpmpsjqsjtcreedtdv.supabase.co';
const endpoint = projectUrl + '/rest/v1/productos';
export const isProductPhoto = url => typeof url === 'string' &&
  url.startsWith(projectUrl + '/storage/v1/object/public/productos/');
export const publicKey = 'sb_publishable_I_5RshbhJk96n8H_UCtzIw_2P4Sv58T';
const fields = 'id,nombre,detalle,descripcion,precio,precio_oferta,stock,imagenes,categoria_id,destacado,categorias(nombre,slug)';

function title(value) {
  const name = String(value || '').trim();
  if (/[a-z]{3,}/.test(name)) return name;
  return (name.slice(0, 1) + name.slice(1).toLowerCase())
    .replace(/champión/gi, 'Champion').replace(/san-up/i, 'San-Up').replace(/leds/i, 'LED')
    .replace(/cool bear/i, 'Cool Bear').replace(/s\/manga/i, 'sin mangas').replace(/(\d)(cm|cc)\b/g, '$1 $2');
}

export function adapt(row) {
  const images = row.imagenes ?? row.img;
  const product = {
    id: Number(row.id),
    nombre: title(row.nombre),
    detalle: String(row.detalle || '').trim().replace('Champión', 'Champion'),
    descripcion: String(row.descripcion || '').trim(),
    precio: Number(row.precio),
    precio_oferta: Number(row.precio_oferta ?? row.precioOferta),
    stock: Number(row.stock),
    featured: Boolean(row.destacado),
    images: Array.isArray(images) ? images.filter(url => isProductPhoto(url) || /^img\/catalog\/\d+\.webp$/.test(url)) : [],
    category: row.categorias?.nombre || row.category || 'Otros',
    slug: normalize(row.categorias?.slug || row.categorias?.nombre || row.category || 'Otros'),
    categoryId: String(row.categoria_id || ''),
  };
  if (!Number.isSafeInteger(product.id) || product.id <= 0 || !product.nombre ||
      !Number.isSafeInteger(product.stock) || product.stock < 0 || !(product.precio > 0)) return null;
  if (!product.images.length) product.images.push('img/placeholder.svg');
  const key = product.images[0].split('/').pop();
  if (Object.hasOwn(covers, key)) product.images[0] = covers[key];
  product.price = unitCents(product);
  product.discount = Math.min(99, Math.round(100 - product.price / product.precio));
  return product;
}

export async function catalog() {
  try {
    const response = await fetch(endpoint + '?select=' + fields + '&stock=gt.0&order=destacado.desc,id.desc', {
      headers: { apikey: publicKey },
      signal: AbortSignal.timeout(5500), cache: 'no-store'
    });
    if (!response.ok) throw new Error('Catálogo no disponible');
    const rows = await response.json();
    return { products: rows.map(adapt).filter(Boolean), offline: false };
  } catch {
    const { products } = await import('./products.js');
    return { products: products.map(adapt).filter(Boolean), offline: true };
  }
}

export function matchesCategory(product, query) {
  const term = normalize(query);
  if (!term || term === 'todos') return true;
  const fields = [product.slug, normalize(product.category), product.categoryId];
  if (fields.includes(term)) return true;
  if (term === 'ropa') return fields.some(field => /indumentaria|moda|prendas/.test(field));
  if (term === 'cocina') return fields.some(field => /bazar|cocina|moldes|utensil/.test(field));
  return false;
}

export function filterCatalog(products, { category, query, offers, favorites, sort }) {
  const terms = normalize(query).split(/\s+/);
  const result = products.filter(product => {
    if (!matchesCategory(product, category) || (offers && !product.discount) ||
        (favorites && !favorites.has(product.id))) return false;
    const haystack = normalize([product.nombre, product.detalle, product.category, product.descripcion].join(' '));
    return terms.every(word => haystack.includes(word));
  });
  if (sort === 'menor') result.sort((a, b) => a.price - b.price);
  if (sort === 'mayor') result.sort((a, b) => b.price - a.price);
  if (sort === 'descuento') result.sort((a, b) => b.discount - a.discount);
  return result.sort((a, b) => Number(!a.stock) - Number(!b.stock));
}
