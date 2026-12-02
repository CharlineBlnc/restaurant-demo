import { useState } from "react";
import { formatPoints } from "../utils/loyalty";
import { formatEuros, TAX_RATE_PERCENT } from "../utils/pricing";

export default function Cart({
  restaurantName, cart, totals, isOpen, onClose, onRemove, onCheckout, redeem, pointsInfo,
  promoCode, promoPercent, onApplyPromo, onClearPromo, onPointsChange, onQuantityChange,
}) {
  const [promoInput, setPromoInput] = useState("");
  const [promoError, setPromoError] = useState("");

  function submitPromo(e) {
    e.preventDefault();
    const err = onApplyPromo(promoInput);
    setPromoError(err ?? "");
    if (!err) setPromoInput("");
  }

  return (
    <aside id="cart-panel" className={`cart ${isOpen ? "cart--open" : ""}`} aria-hidden={!isOpen} inert={!isOpen}>
      <div className="cart-header">
        <div><h2>Your Order</h2><p className="muted">{restaurantName}</p></div>
        <button type="button" className="cart-close-btn" aria-label="Close order panel" onClick={onClose}>✕</button>
      </div>

      {cart.length === 0 ? (
        <p className="cart-empty">No items yet.</p>
      ) : (
        <ul className="cart-list">
          {cart.map((item) => {
            const pointsQty = item.pointsQty ?? 0;
            const r = redeem(item);
            const canMore = r.status === "available" && pointsQty < item.quantity;
            return (
              <li key={item.id} className="cart-item">
                <span className="cart-item-emoji">{item.emoji}</span>
                <div className="cart-item-details">
                  <span className="cart-item-name">{item.name}</span>
                  <span className="qty-stepper" role="group" aria-label={`Quantity of ${item.name}`}>
                    <button type="button" className="step-btn" aria-label={`Remove one ${item.name}`} onClick={() => onQuantityChange(item.id, -1)}>−</button>
                    <span className="qty-value" aria-live="polite">{item.quantity}</span>
                    <button type="button" className="step-btn" aria-label={`Add one ${item.name}`} onClick={() => onQuantityChange(item.id, 1)}>+</button>
                  </span>
                  {(pointsQty > 0 || r.status !== "hidden") && (
                    <span className="cart-points-row" role="group" aria-label={`Units of ${item.name} paid with points`}>
                      ⭐ With points
                      <button type="button" className="step-btn step-btn--gold" aria-label={`Pay one fewer ${item.name} with points`} disabled={pointsQty === 0} onClick={() => onPointsChange(item.id, pointsQty - 1)}>−</button>
                      <span className="qty-value">{pointsQty}</span>
                      <button type="button" className="step-btn step-btn--gold" aria-label={`Pay one more ${item.name} with points`} disabled={!canMore} onClick={() => onPointsChange(item.id, pointsQty + 1)}>+</button>
                      {pointsQty > 0 && <span className="muted">{formatPoints(r.costTenths * pointsQty)} pts</span>}
                    </span>
                  )}
                </div>
                <span className="cart-item-price">{formatEuros(Math.round(item.price * 100) * (item.quantity - pointsQty))}</span>
                <button className="remove-btn" aria-label={`Remove ${item.name}`} onClick={() => onRemove(item.id)}>✕</button>
              </li>
            );
          })}
        </ul>
      )}

      <form className="promo-box" onSubmit={submitPromo}>
        {promoPercent > 0 ? (
          <div className="promo-applied">
            <span>Code {promoCode} (−{promoPercent}%)</span>
            <button type="button" className="link-btn" onClick={onClearPromo}>Remove</button>
          </div>
        ) : (
          <div className="promo-row">
            <input className="card-input" placeholder="Promo code (try WELCOME10)" value={promoInput} onChange={(e) => setPromoInput(e.target.value)} />
            <button type="submit" className="modal-btn-secondary">Apply</button>
          </div>
        )}
        {promoError && <p className="points-hint">{promoError}</p>}
      </form>

      {pointsInfo.enabled && (
        <div className="points-summary">
          <div className="cart-totals-row"><span>Points available</span><span>{formatPoints(pointsInfo.availableTenths)} pts</span></div>
          {pointsInfo.cartTenths > 0 && <div className="cart-totals-row"><span>Points used in this order</span><span>{formatPoints(pointsInfo.cartTenths)} pts</span></div>}
          {pointsInfo.earnTenths > 0 && <div className="cart-totals-row"><span>You will earn after delivery</span><span>+{formatPoints(pointsInfo.earnTenths)} pts</span></div>}
        </div>
      )}

      <div className="cart-totals">
        <div className="cart-totals-row">
          <span>Subtotal</span>
          <span>{formatEuros(totals.fullCents)}</span>
        </div>
        {totals.pointsValueCents > 0 && (
          <div className="cart-totals-row"><span>Paid with points</span><span>−{formatEuros(totals.pointsValueCents)}</span></div>
        )}
        {totals.discountCents > 0 && (
          <div className="cart-totals-row"><span>Promo</span><span>−{formatEuros(totals.discountCents)}</span></div>
        )}
        <div className="cart-totals-row">
          <span>Tax ({TAX_RATE_PERCENT}%)</span>
          <span>{formatEuros(totals.taxCents)}</span>
        </div>
        <div className="cart-totals-row total">
          <span>Total</span>
          <span>{formatEuros(totals.totalCents)}</span>
        </div>
      </div>

      <button
        className="checkout-btn"
        disabled={cart.length === 0}
        onClick={onCheckout}
      >
        Place Order
      </button>
    </aside>
  );
}
