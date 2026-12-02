import { formatPoints, programName } from "../utils/loyalty";
import { fmtDateTime, LEDGER_LABELS } from "../utils/format";

// Ledger of points movements, newest first.
export default function HistoryTable({ entries }) {
  if (entries.length === 0) return <p className="muted">No movements yet.</p>;
  const sorted = [...entries].sort((a, b) => b.ts - a.ts || b.id.localeCompare(a.id));
  return (
    <table className="data-table">
      <thead>
        <tr><th>Date</th><th>Programme</th><th>Type</th><th>Order</th><th className="num">Points</th><th>Note</th></tr>
      </thead>
      <tbody>
        {sorted.map((e) => (
          <tr key={e.id}>
            <td>{fmtDateTime(e.ts)}</td>
            <td>{programName(e.programId)}</td>
            <td>{LEDGER_LABELS[e.type] ?? e.type}</td>
            <td>{e.orderId ?? "–"}</td>
            <td className={`num ${e.tenths < 0 ? "neg" : "pos"}`}>{e.tenths > 0 ? "+" : ""}{formatPoints(e.tenths)}</td>
            <td>{e.note ?? ""}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
