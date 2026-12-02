import { useLoyalty } from "../hooks/useLoyalty";
import { allPrograms, formatPoints, expiryReminderStage } from "../utils/loyalty";
import { availableTenths, balanceOf, expiryInfo } from "../utils/loyaltyStore";
import { fmtDate } from "../utils/format";
import HistoryTable from "./HistoryTable";

const DAY_MS = 86400000;

export default function ProfilePage() {
  const { state, user, now, verifyPhone } = useLoyalty();
  if (!user) {
    return <section className="page"><h2>Profile</h2><p className="muted">Sign in (demo bar at the bottom) to see your points. Guests do not earn points.</p></section>;
  }
  const mine = state.ledger.filter((e) => e.userId === user.id);
  return (
    <section className="page">
      <h2>Profile</h2>
      <p className="muted">
        {user.name} · {user.phone} · {user.phoneVerified ? "phone verified ✓" : "phone not verified"}
        {!user.phoneVerified && (
          <> <button className="link-btn" onClick={() => verifyPhone(user.id)}>Verify phone</button> (needed for the first-order bonus)</>
        )}
      </p>

      <h3>My points</h3>
      <div className="program-cards">
        {allPrograms().map((p) => {
          const balance = balanceOf(state, user.id, p.id);
          const info = expiryInfo(state, user.id, p.id, now);
          const daysLeft = info ? Math.ceil((info.expiresAt - now) / DAY_MS) : null;
          const stage = balance > 0 && daysLeft !== null ? expiryReminderStage(daysLeft) : null;
          return (
            <div key={p.id} className="program-card">
              <span className="program-name">{p.type === "chain" ? `${p.name} (all restaurants)` : "Independent restaurants"}</span>
              <span className="program-balance">{formatPoints(balance)} pts</span>
              <span className="muted">Available: {formatPoints(availableTenths(state, user.id, p.id))} pts</span>
              {info && balance > 0 && <span className="muted">Expires {fmtDate(info.expiresAt)} if no activity</span>}
              {stage && <span className="expiry-warning">⏰ Reminder ({stage} days): expires in {daysLeft} days</span>}
              {balance < 0 && <span className="expiry-warning">Negative balance: offset by your next earnings.</span>}
            </div>
          );
        })}
      </div>

      <h3>History</h3>
      <HistoryTable entries={mine} />
    </section>
  );
}
