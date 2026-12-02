import { useLoyalty } from "../hooks/useLoyalty";
import { fmtDate } from "../utils/format";

// Demo-only controls: sign in as a test account, time travel (to see expiry), reset data.
export default function DemoBar() {
  const { state, now, login, advanceDays, reset } = useLoyalty();
  return (
    <footer className="demo-bar">
      <strong>Demo</strong>
      <label>Account{" "}
        <select value={state.session.userId ?? ""} onChange={(e) => login(e.target.value || null)}>
          <option value="">Guest (no points)</option>
          {Object.values(state.users).map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
        </select>
      </label>
      <span>Simulated date: {fmtDate(now)}</span>
      <button onClick={() => advanceDays(30)}>+30 days</button>
      <button onClick={() => advanceDays(335)}>+11 months</button>
      <button onClick={() => advanceDays(366)}>+12 months</button>
      <a href="#/merchant">Restaurant dashboard</a>
      <a href="#/support">Support &amp; ops</a>
      <button onClick={() => { if (window.confirm("Reset the demo to its starting data?")) reset(); }}>Reset demo</button>
    </footer>
  );
}
