// All money is handled in integer cents. Dish prices in data.js are in euros.
export const TAX_RATE_PERCENT = 20;

export function toCents(euros) {
  return Math.round(euros * 100);
}

export function formatEuros(cents) {
  return `€${(cents / 100).toFixed(2)}`;
}

// Totals for a cart. Each line may have `pointsQty` units paid with points (0 € in cash).
// `eligibleCents` is the base for earning points: items paid in euros, after promotions,
// excluding tax (MR-2, MR-5).
export function computeTotals(cart, promoPercent = 0) {
  let fullCents = 0;
  let pointsValueCents = 0;
  let payableCents = 0;
  for (const item of cart) {
    const unit = toCents(item.price);
    const pointsQty = Math.min(item.pointsQty ?? 0, item.quantity);
    fullCents += unit * item.quantity;
    pointsValueCents += unit * pointsQty;
    payableCents += unit * (item.quantity - pointsQty);
  }
  const discountCents = Math.round((payableCents * promoPercent) / 100);
  const eligibleCents = payableCents - discountCents;
  const taxCents = Math.round((eligibleCents * TAX_RATE_PERCENT) / 100);
  return {
    fullCents,
    pointsValueCents,
    payableCents,
    discountCents,
    eligibleCents,
    taxCents,
    totalCents: eligibleCents + taxCents,
  };
}
