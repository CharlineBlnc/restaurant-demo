import { useState } from "react";
import { useLoyalty } from "../hooks/useLoyalty";
import { associations, socialConfig } from "../data";
import { allPrograms, formatPoints } from "../utils/loyalty";
import { givableTenths, heldTenths, sentToFriendWindowTenths } from "../utils/loyaltyStore";
import { fmtDate } from "../utils/format";
import { associationTotalTenths, donationRewardTenths, mealsFrom, toNextMealTenths, userDonatedTenths } from "../utils/social";

const QUICK = [1, 2, 5, 10];
const COLORS = ["#ff8a5c", "#6a7fdb", "#2bb673", "#e0559b"];

function programLabel(p) {
  return p.type === "chain" ? `${p.name} points` : "Independent restaurants points";
}

// Programme picker (shows what you can give) + amount with quick buttons.
function GiveFields({ user, state, now, programId, onProgram, amount, onAmount }) {
  const programs = allPrograms();
  const available = givableTenths(state, user.id, programId, now);
  return (
    <>
      <div className="give-programs" role="radiogroup" aria-label="Points to give">
        {programs.map((p) => {
          const av = givableTenths(state, user.id, p.id, now);
          const held = heldTenths(state, user.id, p.id, now);
          return (
            <button key={p.id} type="button" role="radio" aria-checked={p.id === programId}
              className={`give-program give-program--${p.type} ${p.id === programId ? "is-selected" : ""}`}
              disabled={av < socialConfig.giftMinTenths} onClick={() => onProgram(p.id)}>
              <span>{programLabel(p)}</span>
              <strong>{formatPoints(Math.max(av, 0))} pts</strong>
              {held.tenths > 0 && <em>🔒 {formatPoints(held.tenths)} received, givable from {fmtDate(held.unlockTs)}</em>}
            </button>
          );
        })}
      </div>
      <div className="amount-row">
        {QUICK.map((q) => (
          <button key={q} type="button" className="chip-btn" disabled={available < q * 10} onClick={() => onAmount(String(q))}>{q} pts</button>
        ))}
        <input className="card-input amount-input" type="number" min="1" step="0.1" placeholder="Other amount" value={amount} onChange={(e) => onAmount(e.target.value)} aria-label="Points amount" />
      </div>
    </>
  );
}

function SendToFriend({ user, state, now, sendGift, defaultProgram }) {
  const friends = Object.values(state.users).filter((u) => u.id !== user.id);
  const [programId, setProgramId] = useState(defaultProgram);
  const [friendId, setFriendId] = useState("");
  const [amount, setAmount] = useState("");
  const [message, setMessage] = useState("");
  const [feedback, setFeedback] = useState(null);

  function submit(e) {
    e.preventDefault();
    const tenths = Math.round(parseFloat(amount) * 10);
    const friend = state.users[friendId];
    const result = sendGift({ fromUserId: user.id, toUserId: friendId, programId, tenths: Number.isNaN(tenths) ? 0 : tenths, message });
    if (result.error) setFeedback({ ok: false, text: result.error });
    else {
      setFeedback({ ok: true, text: `🎉 ${formatPoints(tenths)} points sent to ${friend.name}.` });
      setAmount("");
      setMessage("");
    }
  }

  return (
    <form className="give-card" onSubmit={submit}>
      <h3>🎁 Send points to a friend</h3>
      <p className="muted">Points stay in the same programme: Mama points can be used in any Mama, by your friend.</p>
      <div className="friend-list" role="radiogroup" aria-label="Friend">
        {friends.map((f, i) => (
          <button key={f.id} type="button" role="radio" aria-checked={f.id === friendId} className={`friend ${f.id === friendId ? "is-selected" : ""}`} onClick={() => setFriendId(f.id)}>
            <span className="avatar" style={{ background: COLORS[i % COLORS.length] }}>{f.name[0]}</span>
            <span>{f.name.replace(" Demo", "")}</span>
          </button>
        ))}
      </div>
      {friendId && (
        <p className="muted small">
          You can still send {formatPoints(Math.max(0, socialConfig.perFriendWindowCapTenths - sentToFriendWindowTenths(state, user.id, friendId, now)))} points to {state.users[friendId].name} this week.
        </p>
      )}
      <GiveFields user={user} state={state} now={now} programId={programId} onProgram={setProgramId} amount={amount} onAmount={setAmount} />
      <input className="card-input" placeholder="Add a message (optional)" maxLength={80} value={message} onChange={(e) => setMessage(e.target.value)} aria-label="Message" />
      {!user.phoneVerified && <p className="feedback feedback--error">Verify your phone number on the <a href="#/profile">My points</a> page to send points.</p>}
      <button type="submit" className="give-submit" disabled={!user.phoneVerified || !friendId}>Send points</button>
      {feedback && <p className={feedback.ok ? "feedback feedback--ok" : "feedback feedback--error"} role="status">{feedback.text}</p>}
      <ul className="limits small muted">
        <li>Up to {formatPoints(socialConfig.giftDailyCapTenths)} points per day and programme</li>
        <li>Up to {formatPoints(socialConfig.perFriendWindowCapTenths)} points per friend per week</li>
        <li>A friend can receive up to {formatPoints(socialConfig.receiveWindowCapTenths)} points per week</li>
        <li>Points you receive can be given away after {socialConfig.receivedHoldDays} days (you can still spend them on orders)</li>
        <li>Your phone number must be verified. Gifts cannot be taken back.</li>
      </ul>
    </form>
  );
}

function DonateToCause({ user, state, now, donatePoints, defaultProgram }) {
  const [programId, setProgramId] = useState(defaultProgram);
  const [associationId, setAssociationId] = useState(associations[0].id);
  const [amount, setAmount] = useState("");
  const [feedback, setFeedback] = useState(null);
  const tenths = Math.round(parseFloat(amount) * 10);
  const preview = Number.isNaN(tenths) ? 0 : tenths;

  function submit(e) {
    e.preventDefault();
    const result = donatePoints({ userId: user.id, programId, tenths: preview, associationId });
    if (result.error) setFeedback({ ok: false, text: result.error });
    else {
      const name = associations.find((a) => a.id === associationId).name;
      const thanks = result.rewardTenths > 0 ? ` As a thank-you, you get ${formatPoints(result.rewardTenths)} platform points back.` : "";
      setFeedback({ ok: true, text: `💚 Thank you! ${formatPoints(preview)} points donated to ${name}.${thanks}` });
      setAmount("");
    }
  }

  return (
    <form className="give-card" onSubmit={submit}>
      <h3>💚 Donate points to offer meals</h3>
      <p className="muted">Every {formatPoints(socialConfig.mealCostTenths)} points donated fund one meal. The platform thanks you with {socialConfig.donationRewardPercent} % of your donation back in platform points (e.g. {formatPoints(socialConfig.mealCostTenths)} points given = {formatPoints(donationRewardTenths(socialConfig.mealCostTenths))} points back), except on points received from friends.</p>
      <div className="cause-list" role="radiogroup" aria-label="Charity">
        {associations.map((a) => {
          const total = associationTotalTenths(state.ledger, a.id);
          const pct = 100 - Math.round((toNextMealTenths(total) / socialConfig.mealCostTenths) * 100);
          return (
            <button key={a.id} type="button" role="radio" aria-checked={a.id === associationId} className={`cause ${a.id === associationId ? "is-selected" : ""}`} onClick={() => setAssociationId(a.id)}>
              <span className="cause-emoji" aria-hidden="true">{a.emoji}</span>
              <span className="cause-body">
                <strong>{a.name}</strong>
                <span className="muted">{a.description}</span>
                <span className="cause-meals">{mealsFrom(total).toLocaleString("en-GB")} meals funded by the community</span>
                <span className="progress progress--green" aria-hidden="true"><span style={{ width: `${pct}%` }} /></span>
              </span>
            </button>
          );
        })}
      </div>
      <GiveFields user={user} state={state} now={now} programId={programId} onProgram={setProgramId} amount={amount} onAmount={setAmount} />
      {preview > 0 && (
        <p className="meal-preview">
          ≈ {(preview / socialConfig.mealCostTenths).toFixed(1)} meal{preview >= socialConfig.mealCostTenths * 2 ? "s" : ""} funded by this donation
          {donationRewardTenths(preview) > 0 && <span className="reward-preview"> · 🎁 +{formatPoints(donationRewardTenths(preview))} platform points as a thank-you</span>}
        </p>
      )}
      <button type="submit" className="give-submit give-submit--green">Donate points</button>
      {feedback && <p className={feedback.ok ? "feedback feedback--ok" : "feedback feedback--error"} role="status">{feedback.text}</p>}
    </form>
  );
}

export default function GivePage() {
  const { state, user, now, sendGift, donatePoints } = useLoyalty();
  if (!user) {
    return <section className="page"><h2>Share</h2><p className="muted">Sign in (Demo bar at the bottom) to send points to friends or donate them to charities.</p></section>;
  }
  const programs = allPrograms();
  const richest = programs.reduce((best, p) => (givableTenths(state, user.id, p.id, now) > givableTenths(state, user.id, best.id, now) ? p : best), programs[0]);
  const donated = userDonatedTenths(state.ledger, user.id);
  const sent = state.ledger.filter((e) => e.userId === user.id && e.type === "gift_out");
  const received = state.ledger.filter((e) => e.userId === user.id && e.type === "gift_in");
  const sum = (rows) => rows.reduce((t, e) => t + Math.abs(e.tenths), 0);

  return (
    <section className="page give-page">
      <h2>Share your points</h2>
      <div className="impact">
        <div><strong>{(donated / socialConfig.mealCostTenths).toFixed(1)}</strong><span>meals you funded</span></div>
        <div><strong>{formatPoints(sum(sent))}</strong><span>pts sent to friends</span></div>
        <div><strong>{formatPoints(sum(received))}</strong><span>pts received</span></div>
      </div>
      <div className="give-grid">
        <SendToFriend key={`s-${user.id}`} user={user} state={state} now={now} sendGift={sendGift} defaultProgram={richest.id} />
        <DonateToCause key={`d-${user.id}`} user={user} state={state} now={now} donatePoints={donatePoints} defaultProgram={richest.id} />
      </div>
    </section>
  );
}
