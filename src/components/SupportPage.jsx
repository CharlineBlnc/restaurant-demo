import { useState } from "react";
import { useLoyalty } from "../hooks/useLoyalty";
import { allPrograms, formatPoints } from "../utils/loyalty";
import { balanceOf } from "../utils/loyaltyStore";
import HistoryTable from "./HistoryTable";
import OpsPanel from "./OpsPanel";

// Support tools (MR-26): full history and manual adjustments with a mandatory reason. Plus the ops kill switch.
export default function SupportPage() {
  const { state, adjustBalance } = useLoyalty();
  const users = Object.values(state.users);
  const programs = allPrograms();
  const [userId, setUserId] = useState(users[0].id);
  const [programId, setProgramId] = useState(programs[0].id);
  const [points, setPoints] = useState("");
  const [reason, setReason] = useState("");
  const [message, setMessage] = useState("");

  function submit(e) {
    e.preventDefault();
    const tenths = Math.round(parseFloat(points) * 10);
    const result = adjustBalance({ userId, programId, tenths: Number.isNaN(tenths) ? 0 : tenths, reason });
    if (result.error) {
      setMessage(result.error);
    } else {
      setMessage("Balance adjusted.");
      setPoints("");
      setReason("");
    }
  }

  return (
    <section className="page">
      <h2>Support tools</h2>
      <label className="card-label">Customer
        <select className="card-input" value={userId} onChange={(e) => setUserId(e.target.value)}>
          {users.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
        </select>
      </label>
      <p className="muted">
        {programs.map((p) => `${p.type === "chain" ? p.name : "Platform"}: ${formatPoints(balanceOf(state, userId, p.id))} pts`).join(" · ")}
      </p>

      <h3>Adjust balance</h3>
      <form className="inline-form" onSubmit={submit}>
        <select className="card-input" value={programId} onChange={(e) => setProgramId(e.target.value)} aria-label="Programme">
          {programs.map((p) => <option key={p.id} value={p.id}>{p.type === "chain" ? p.name : "Platform"}</option>)}
        </select>
        <input className="card-input" type="number" step="0.1" placeholder="± points" value={points} onChange={(e) => setPoints(e.target.value)} aria-label="Points to add or remove" />
        <input className="card-input" placeholder="Reason (required)" value={reason} onChange={(e) => setReason(e.target.value)} aria-label="Reason" />
        <button className="modal-btn-primary" type="submit">Adjust</button>
      </form>
      {message && <p className="points-hint">{message}</p>}

      <h3>History</h3>
      <HistoryTable entries={state.ledger.filter((e) => e.userId === userId)} />

      <OpsPanel />
    </section>
  );
}
