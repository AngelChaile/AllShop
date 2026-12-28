export function read(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
}

export function save(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    window.dispatchEvent(new Event('storage-error'));
    return false;
  }
  window.dispatchEvent(new CustomEvent('shop-change', { detail: key }));
  return true;
}

export function getCart() {
  const rows = read('cart', []);
  const cart = new Map();
  if (Array.isArray(rows)) {
    for (const row of rows) {
      const id = Number(row?.id);
      const quantity = Number(row?.quantity);
      if (Number.isSafeInteger(id) && id > 0 && Number.isSafeInteger(quantity) && quantity > 0) {
        cart.set(id, { id, quantity });
      }
    }
  }
  return [...cart.values()];
}

export function getFavorites() {
  const ids = read('favorites', []);
  return new Set(Array.isArray(ids) ? ids.filter(Number.isSafeInteger) : []);
}

export function changeQuantity(id, quantity) {
  const cart = getCart().filter(row => row.id !== id || quantity > 0);
  const line = cart.find(row => row.id === id);
  if (line) line.quantity = quantity;
  else if (quantity > 0) cart.push({ id, quantity });
  if (!cart.length) save('coupon', '');
  return save('cart', cart);
}

export function remaining(product) {
  const quantity = getCart().find(item => item.id === product.id)?.quantity || 0;
  return Math.max(0, product.stock - quantity);
}
