import { restaurants } from "../data";
import { useLoyalty } from "../hooks/useLoyalty";
import { allPrograms, formatPoints, programFor, programName } from "../utils/loyalty";
import { balanceOf, expiryInfo, isProgramEnabled } from "../utils/loyaltyStore";
import { fmtDate } from "../utils/format";

function Wallet() {
  const { state, user, now } = useLoyalty();
  if (!user) {
    return (
      <div className="wallet wallet--guest">
        <div>
          <h2>Earn points on every order</h2>
          <p>Get 10 % back in points at your favourite restaurants and pay for dishes with them.</p>
        </div>
        <span className="wallet-hint">Sign in with the Demo bar below</span>
      </div>
    );
  }
  const gifts = state.ledger.filter((e) => e.userId === user.id && e.type === "gift_in" && now - e.ts < 14 * 86400000);
  return (
    <section className="wallet" aria-label="My points">
      <h2>My points <span className="muted">· 1 point = €1 off the menu</span></h2>
      <div className="wallet-cards">
        {allPrograms().map((p) => {
          const balance = balanceOf(state, user.id, p.id);
          const info = expiryInfo(state, user.id, p.id, now);
          const where = restaurants.filter((r) => programFor(r)?.id === p.id).map((r) => r.name);
          return (
            <div key={p.id} className={`wallet-card wallet-card--${p.type}`}>
              <span className="wallet-title">{p.type === "chain" ? `${p.name} rewards` : "Independent restaurants"}</span>
              <span className="wallet-balance">{formatPoints(balance)}<small> pts</small></span>
              <span className="wallet-meta">Valid at {where.join(", ")}</span>
              {info && balance > 0 && <span className="wallet-meta">Expires {fmtDate(info.expiresAt)} if unused</span>}
            </div>
          );
        })}
      </div>
      {gifts.map((g) => (
        <p key={g.id} className="gift-line">
          🎁 {state.users[g.counterpartyId]?.name.replace(" Demo", "")} sent you {formatPoints(g.tenths)} {programName(g.programId)} points
          {g.note.includes(": ") && <em> “{g.note.split(": ").slice(1).join(": ")}”</em>}
          <span className="muted"> · {Math.max(0, Math.floor((now - g.ts) / 86400000))} days ago</span>
        </p>
      ))}
    </section>
  );
}

export default function HomePage({ onOpen }) {
  const { state, user } = useLoyalty();
  return (
    <div className="home">
      <Wallet />
      <h2 className="section-title">Restaurants near you</h2>
      <div className="resto-grid">
        {restaurants.map((r) => {
          const program = programFor(r);
          const on = isProgramEnabled(state, r);
          let chip;
          if (!program) chip = <span className="chip chip--off">No loyalty</span>;
          else if (!on) chip = <span className="chip chip--off">Points paused</span>;
          else if (!user) chip = <span className="chip chip--gold">Earn 10 % back</span>;
          else chip = <span className="chip chip--gold">⭐ {formatPoints(balanceOf(state, user.id, program.id))} pts</span>;
          return (
            <button key={r.id} className="resto-card" onClick={() => onOpen(r.id)}>
              <span className="resto-cover" style={{ background: r.gradient }}>
                <span className="resto-emoji" aria-hidden="true">{r.emoji}</span>
                {chip}
              </span>
              <span className="resto-body">
                <strong>{r.name}</strong>
                <span className="muted">{r.cuisine} · {r.address}</span>
                <span className="resto-tags">
                  <span className="tag-soft">{r.chainId ? `${r.chainName} chain` : "Independent"}</span>
                  <span className="tag-soft">🛵 25–35 min</span>
                </span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
