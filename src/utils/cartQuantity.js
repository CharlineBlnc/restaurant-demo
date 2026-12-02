// `withPoints` adds one unit that is paid with points instead of euros.
export function addToCart(cart, dish, { withPoints = false } = {}) {
  const existing = cart.find((item) => item.id === dish.id);
  if (!existing) {
    return [...cart, { ...dish, quantity: 1, ...(withPoints ? { pointsQty: 1 } : {}) }];
  }
  return cart.map((item) => {
    if (item.id !== dish.id) return item;
    const next = { ...item, quantity: item.quantity + 1 };
    if (withPoints) next.pointsQty = (item.pointsQty ?? 0) + 1;
    return next;
  });
}

// +1 / -1 on a line. Going down to 0 removes the line. Points units never exceed the quantity.
export function changeQuantity(cart, id, delta) {
  return cart
    .map((item) => {
      if (item.id !== id) return item;
      const quantity = item.quantity + delta;
      return { ...item, quantity, ...(item.pointsQty ? { pointsQty: Math.min(item.pointsQty, quantity) } : {}) };
    })
    .filter((item) => item.quantity > 0);
}

export function removeFromCart(cart, id) {
  return cart.filter((item) => item.id !== id);
}

// Sets how many units of a line are paid with points (clamped between 0 and the quantity).
export function setPointsQty(cart, id, pointsQty) {
  return cart.map((item) =>
    item.id === id
      ? { ...item, pointsQty: Math.max(0, Math.min(pointsQty, item.quantity)) }
      : item
  );
}

export function clearPoints(cart) {
  return cart.map((item) => (item.pointsQty ? { ...item, pointsQty: 0 } : item));
}

export function cartItemCount(cart) {
  return cart.reduce((count, item) => count + item.quantity, 0);
}

export function cartSubtotal(cart) {
  return cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
}
