import { useState, useEffect } from "react";
import { formatEuros, toCents, TAX_RATE_PERCENT } from "../utils/pricing";
import { formatPoints, rewardCostTenths, earnTenths as computeEarn } from "../utils/loyalty";

// Price of a cart line in euros, and the points used for it (if any).
function LinePrice({ item }) {
  const pointsQty = item.pointsQty ?? 0;
  const euros = toCents(item.price) * (item.quantity - pointsQty);
  const pts = rewardCostTenths(toCents(item.price)) * pointsQty;
  return (
    <span className="modal-item-price">
      {pointsQty > 0 && <span className="line-points">⭐ {formatPoints(pts)} pts </span>}
      {formatEuros(euros)}
    </span>
  );
}

function generateOrderNumber() {
  return "DL-" + Math.floor(10000 + Math.random() * 90000);
}

// `onPlaceOrder(orderNumber)` creates the order (and reserves points). It returns { order } or { error }.
export default function PaymentModal({ cart, totals, onPlaceOrder, onClose, onSuccess }) {
  const [placed, setPlaced] = useState(null);
  const [error, setError] = useState("");
  // After the order is placed the cart is emptied, so the receipt uses the placed order's snapshot.
  const lines = placed ? placed.items : cart;
  const t = placed ? placed.totals : totals;

  const [step, setStep] = useState("summary");
  const [orderNumber] = useState(generateOrderNumber);
  const [orderTime] = useState(() => new Date());
  const [form, setForm] = useState({ name: "", number: "", expiry: "", cvv: "" });

  useEffect(() => {
    if (step !== "processing") return;
    const timer = setTimeout(() => setStep("success"), 2000);
    return () => clearTimeout(timer);
  }, [step]);

  function handleOverlayClick() {
    if (step !== "processing") onClose();
  }

  function handleNumberChange(e) {
    const digits = e.target.value.replace(/\D/g, "").slice(0, 16);
    const formatted = digits.replace(/(.{4})/g, "$1 ").trim();
    setForm((f) => ({ ...f, number: formatted }));
  }

  function handleExpiryChange(e) {
    const raw = e.target.value.replace(/\D/g, "").slice(0, 4);
    const formatted = raw.length > 2 ? raw.slice(0, 2) + "/" + raw.slice(2) : raw;
    setForm((f) => ({ ...f, expiry: formatted }));
  }

  function handlePay() {
    const result = onPlaceOrder(orderNumber);
    if (result.error) {
      setError(result.error);
      return;
    }
    setPlaced(result.order);
    setStep("processing");
  }

  const canPay =
    form.name.trim() &&
    form.number.replace(/\s/g, "").length === 16 &&
    form.expiry.length === 5 &&
    form.cvv.length >= 3;

  const formattedTime = orderTime.toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

  return (
    <div className="modal-overlay" onClick={handleOverlayClick}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>

        {step === "summary" && (
          <div className="modal-step">
            <h2 className="modal-title">Order Summary</h2>
            <ul className="modal-item-list">
              {lines.map((item) => (
                <li key={item.id} className="modal-item-row">
                  <span className="modal-item-emoji">{item.emoji}</span>
                  <span className="modal-item-name">{item.name}</span>
                  <span className="modal-item-qty">x{item.quantity}</span>
                  <LinePrice item={item} />
                </li>
              ))}
            </ul>
            <div className="modal-totals">
              <div className="modal-totals-row">
                <span>Subtotal</span><span>{formatEuros(t.fullCents)}</span>
              </div>
              {t.pointsValueCents > 0 && (
                <div className="modal-totals-row"><span>Paid with points</span><span>−{formatEuros(t.pointsValueCents)}</span></div>
              )}
              {t.discountCents > 0 && (
                <div className="modal-totals-row"><span>Promo</span><span>−{formatEuros(t.discountCents)}</span></div>
              )}
              <div className="modal-totals-row">
                <span>Tax ({TAX_RATE_PERCENT}%)</span><span>{formatEuros(t.taxCents)}</span>
              </div>
              <div className="modal-totals-row modal-totals-total">
                <span>Total</span><span>{formatEuros(t.totalCents)}</span>
              </div>
            </div>
            <div className="modal-actions">
              <button className="modal-btn-secondary" onClick={onClose}>Cancel</button>
              <button className="modal-btn-primary" onClick={() => setStep("card")}>
                Proceed to Payment
              </button>
            </div>
          </div>
        )}

        {step === "card" && (
          <div className="modal-step">
            <h2 className="modal-title">Payment Details</h2>
            <div className="card-form">
              <label className="card-label">
                Name on card
                <input
                  className="card-input"
                  type="text"
                  placeholder="Jane Smith"
                  value={form.name}
                  onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                />
              </label>
              <label className="card-label">
                Card number
                <input
                  className="card-input"
                  type="text"
                  inputMode="numeric"
                  placeholder="1234 5678 9012 3456"
                  value={form.number}
                  onChange={handleNumberChange}
                />
              </label>
              <div className="card-row">
                <label className="card-label">
                  Expiry
                  <input
                    className="card-input"
                    type="text"
                    inputMode="numeric"
                    placeholder="MM/YY"
                    value={form.expiry}
                    onChange={handleExpiryChange}
                  />
                </label>
                <label className="card-label">
                  CVV
                  <input
                    className="card-input"
                    type="text"
                    inputMode="numeric"
                    placeholder="123"
                    maxLength={4}
                    value={form.cvv}
                    onChange={(e) => setForm((f) => ({ ...f, cvv: e.target.value.replace(/\D/g, "").slice(0, 4) }))}
                  />
                </label>
              </div>
            </div>
            {error && <p className="points-hint">{error}</p>}
            <div className="modal-actions">
              <button className="modal-btn-secondary" onClick={() => setStep("summary")}>Back</button>
              <button
                className="modal-btn-primary"
                disabled={!canPay}
                onClick={handlePay}
              >
                Pay {formatEuros(t.totalCents)}
              </button>
            </div>
          </div>
        )}

        {step === "processing" && (
          <div className="modal-step modal-step-centered">
            <div className="spinner" />
            <p className="processing-title">Processing your payment…</p>
            <p className="processing-subtitle">Please do not close this window.</p>
          </div>
        )}

        {step === "success" && (
          <div className="modal-step modal-step-centered">
            <div className="success-icon">✓</div>
            <h2 className="success-title">Payment Successful!</h2>
            <p className="success-meta">Order {orderNumber} · {formattedTime}</p>
            <ul className="modal-item-list modal-item-list--receipt">
              {lines.map((item) => (
                <li key={item.id} className="modal-item-row">
                  <span className="modal-item-emoji">{item.emoji}</span>
                  <span className="modal-item-name">{item.name}</span>
                  <span className="modal-item-qty">x{item.quantity}</span>
                  <LinePrice item={item} />
                </li>
              ))}
            </ul>
            <div className="modal-totals">
              <div className="modal-totals-row modal-totals-total">
                <span>Total paid</span><span>{formatEuros(t.totalCents)}</span>
              </div>
              {placed.spentTenths > 0 && (
                <div className="modal-totals-row"><span>Points used</span><span>{formatPoints(placed.spentTenths)} pts</span></div>
              )}
              {placed.userId && placed.programId && computeEarn(t.eligibleCents) > 0 && (
                <div className="modal-totals-row"><span>Points you will earn once delivered</span><span>+{formatPoints(computeEarn(t.eligibleCents))} pts</span></div>
              )}
            </div>
            {placed.userId === null && <p className="processing-subtitle">Sign in to earn loyalty points on your orders.</p>}
            <button className="modal-btn-primary modal-btn-full" onClick={onSuccess}>
              Start New Order
            </button>
          </div>
        )}

      </div>
    </div>
  );
}
