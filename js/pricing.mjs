// Las operaciones intermedias se hacen en centavos, con el mismo redondeo por unidad que usa el checkout.
export function unitCents(product, coupon = '') {
  const regular = Number(product.precio);
  const offer = Number(product.precio_oferta);
  const amount = offer > 0 && offer < regular ? offer : regular;
  const cents = Math.round(amount * 100);
  if (!Number.isSafeInteger(cents) || cents <= 0) throw new RangeError('Precio inválido');
  return coupon === 'FAMILIA' ? Math.round(cents * 90 / 100) : cents;
}

export function totals(lines, coupon = '') {
  let subtotal = 0;
  let total = 0;
  for (const line of lines) {
    subtotal += unitCents(line) * line.quantity;
    total += unitCents(line, coupon) * line.quantity;
  }
  return { subtotal, discount: subtotal - total, total };
}
