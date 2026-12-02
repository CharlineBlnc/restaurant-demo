import { useState } from "react";
import { useLoyalty } from "../hooks/useLoyalty";
import { restaurants } from "../data";
import { formatPoints } from "../utils/loyalty";
import { formatEuros } from "../utils/pricing";
import { merchantStats } from "../utils/merchantStats";
import { donationsForProgram } from "../utils/social";

const DAY_MS = 86400000;
const VIEWERS = {
  mama: { label: "Mama chain manager", restaurantIds: ["mama-centre", "mama-gare"], programId: "chain:mama" },
  paulette: { label: "Chez Paulette owner", restaurantIds: ["chez-paulette"], programId: "platform" },
};
const PERIODS = { today: ["Last 24 hours", DAY_MS], month: ["Last 30 days", 30 * DAY_MS], all: ["All time", null] };

// Read-only back-office (MR-28). A single-restaurant owner only sees their own restaurant (AC-7.2).
export default function MerchantPage() {
  const { state, now } = useLoyalty();
  const [viewer, setViewer] = useState("mama");
  const [period, setPeriod] = useState("all");
  const ids = VIEWERS[viewer].restaurantIds;
  const span = PERIODS[period][1];
  const rows = merchantStats(state.orders, ids, span === null ? 0 : now - span);
  const donations = donationsForProgram(state.ledger, VIEWERS[viewer].programId);
  const total = rows.reduce((t, r) => ({
    orders: t.orders + r.orders, distributedTenths: t.distributedTenths + r.distributedTenths,
    usedTenths: t.usedTenths + r.usedTenths, costCents: t.costCents + r.costCents,
  }), { orders: 0, distributedTenths: 0, usedTenths: 0, costCents: 0 });

  return (
    <section className="page">
      <h2>Restaurant loyalty dashboard <span className="tag">read-only</span></h2>
      <div className="inline-form">
        <label className="card-label">Viewing as
          <select className="card-input" value={viewer} onChange={(e) => setViewer(e.target.value)}>
            {Object.entries(VIEWERS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
          </select>
        </label>
        <label className="card-label">Period
          <select className="card-input" value={period} onChange={(e) => setPeriod(e.target.value)}>
            {Object.entries(PERIODS).map(([k, v]) => <option key={k} value={k}>{v[0]}</option>)}
          </select>
        </label>
      </div>
      <table className="data-table">
        <thead><tr><th>Restaurant</th><th className="num">Delivered orders</th><th className="num">Points distributed</th><th className="num">Points used</th><th className="num">Cost to you</th></tr></thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.restaurantId}>
              <td>{restaurants.find((x) => x.id === r.restaurantId)?.name}</td>
              <td className="num">{r.orders}</td>
              <td className="num">{formatPoints(r.distributedTenths)}</td>
              <td className="num">{formatPoints(r.usedTenths)}</td>
              <td className="num">{formatEuros(r.costCents)}</td>
            </tr>
          ))}
          {rows.length > 1 && (
            <tr className="total-row">
              <td>Total</td><td className="num">{total.orders}</td><td className="num">{formatPoints(total.distributedTenths)}</td>
              <td className="num">{formatPoints(total.usedTenths)}</td><td className="num">{formatEuros(total.costCents)}</td>
            </tr>
          )}
        </tbody>
      </table>
      <p className="muted">
        Points donated to charities through the {viewer === "mama" ? "Mama" : "independent restaurants"} programme: {formatPoints(donations.tenths)} pts
        {viewer === "mama"
          ? <> · your share of the cost: {formatEuros(donations.ownerCostCents)} (50 %)</>
          : <> · funded by the platform, no cost for you</>}.
      </p>
      <p className="muted">Net of refunds. Rewards are funded 50 % by the platform and 50 % by the restaurant; bonuses are funded 100 % by the platform.</p>
    </section>
  );
}
