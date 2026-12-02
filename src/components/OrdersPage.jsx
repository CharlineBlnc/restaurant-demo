import { useState } from "react";
import { useLoyalty } from "../hooks/useLoyalty";
import { restaurants } from "../data";
import { formatPoints } from "../utils/loyalty";
import { formatEuros } from "../utils/pricing";
import { fmtDateTime } from "../utils/format";

const STATUS = {
  placed: "Placed",
  completed: "Delivered",
  cancelled: "Cancelled",
  refunded: "Refunded",
  partially_refunded: "Partially refunded",
};

function OrderCard({ order }) {
  const { state, finalizeOrder, cancelOrder, refundOrder } = useLoyalty();
  const [amount, setAmount] = useState("");
  const restaurant = restaurants.find((r) => r.id === order.restaurantId);
  const buyer = order.userId ? state.users[order.userId]?.name : "Guest (no points)";
  const refundable = order.status === "completed" || order.status === "partially_refunded";

  function partialRefund(e) {
    e.preventDefault();
    const cents = Math.round(parseFloat(amount) * 100);
    if (!cents || cents <= 0) return;
    refundOrder(order.id, { amountCents: cents });
    setAmount("");
  }

  return (
    <li className="order-card">
      <div className="order-head">
        <strong>{order.id}</strong>
        <span className={`status status--${order.status}`}>{STATUS[order.status]}</span>
      </div>
      <p className="muted">{restaurant?.name} · {buyer} · {fmtDateTime(order.placedAt)}</p>
      <p>{order.items.map((i) => `${i.quantity}× ${i.name}${i.pointsQty ? ` (${i.pointsQty} with points)` : ""}`).join(", ")}</p>
      <p>
        Paid {formatEuros(order.totals.totalCents)}
        {order.spentTenths > 0 && <> · points used: {formatPoints(order.spentTenths)}{order.restitutedTenths > 0 && ` (${formatPoints(order.restitutedTenths)} returned)`}</>}
        {order.status !== "placed" && order.status !== "cancelled" && order.userId && (
          <> · points earned: {formatPoints(order.earnedTenths)}{order.withdrawnTenths > 0 && ` (${formatPoints(order.withdrawnTenths)} withdrawn)`}</>
        )}
        {order.lostToCapTenths > 0 && <> · {formatPoints(order.lostToCapTenths)} lost to the daily cap</>}
        {order.refundedCents > 0 && <> · refunded {formatEuros(order.refundedCents)}</>}
      </p>
      <div className="order-actions">
        {order.status === "placed" && (
          <>
            <button className="modal-btn-primary" onClick={() => finalizeOrder(order.id)}>Mark as delivered</button>
            <button className="modal-btn-secondary" onClick={() => cancelOrder(order.id)}>Cancel</button>
          </>
        )}
        {refundable && (
          <>
            <form className="inline-form" onSubmit={partialRefund}>
              <input className="card-input" type="number" step="0.01" min="0" placeholder="€ refunded" value={amount} onChange={(e) => setAmount(e.target.value)} aria-label="Partial refund amount in euros" />
              <button className="modal-btn-secondary" type="submit">Partial refund</button>
            </form>
            <button className="modal-btn-secondary" onClick={() => refundOrder(order.id, { full: true })}>Full refund</button>
          </>
        )}
      </div>
    </li>
  );
}

export default function OrdersPage() {
  const { state } = useLoyalty();
  const orders = [...state.orders].reverse();
  return (
    <section className="page">
      <h2>Orders</h2>
      <p className="muted">Demo controls: points are earned only when an order is marked as delivered, and corrected on cancel or refund.</p>
      {orders.length === 0 ? <p className="muted">No orders yet.</p> : <ul className="order-list">{orders.map((o) => <OrderCard key={o.id} order={o} />)}</ul>}
    </section>
  );
}
