import { useLoyalty } from "../hooks/useLoyalty";
import { restaurants } from "../data";
import { allPrograms } from "../utils/loyalty";

// Kill switch (MR-27): turn the programme off globally, per programme or per restaurant.
export default function OpsPanel() {
  const { state, setEnabled } = useLoyalty();
  const flag = (value) => value !== false;
  return (
    <div className="ops-panel">
      <h3>Ops: kill switch</h3>
      <p className="muted">While a programme is off, no points are earned or spent, balances stay visible and the expiry clock is paused.</p>
      <label className="toggle"><input type="checkbox" checked={flag(state.enabled.global)} onChange={(e) => setEnabled({ type: "global" }, e.target.checked)} /> Loyalty programme (global)</label>
      {allPrograms().map((p) => (
        <label key={p.id} className="toggle"><input type="checkbox" checked={flag(state.enabled.programs[p.id])} onChange={(e) => setEnabled({ type: "program", id: p.id }, e.target.checked)} /> {p.type === "chain" ? `${p.name} chain` : "Platform (independents)"}</label>
      ))}
      {restaurants.filter((r) => r.chainId || r.loyaltyOptIn).map((r) => (
        <label key={r.id} className="toggle"><input type="checkbox" checked={flag(state.enabled.restaurants[r.id])} onChange={(e) => setEnabled({ type: "restaurant", id: r.id }, e.target.checked)} /> {r.name}</label>
      ))}
    </div>
  );
}
