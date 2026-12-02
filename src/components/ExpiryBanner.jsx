import { useLoyalty } from "../hooks/useLoyalty";
import { allPrograms, expiryReminderStage, formatPoints } from "../utils/loyalty";
import { balanceOf, expiryInfo } from "../utils/loyaltyStore";

const DAY_MS = 86400000;

// In-app stand-in for the push / e-mail reminders 30 and 7 days before expiry (MR-23).
export default function ExpiryBanner() {
  const { state, user, now } = useLoyalty();
  if (!user) return null;
  const notices = allPrograms().flatMap((p) => {
    const balance = balanceOf(state, user.id, p.id);
    const info = expiryInfo(state, user.id, p.id, now);
    if (balance <= 0 || !info) return [];
    const daysLeft = Math.ceil((info.expiresAt - now) / DAY_MS);
    const stage = expiryReminderStage(daysLeft);
    return stage ? [{ id: p.id, text: `⏰ ${formatPoints(balance)} ${p.type === "chain" ? p.name : "platform"} points expire in ${daysLeft} days. Order to keep them.` }] : [];
  });
  if (notices.length === 0) return null;
  return <div className="expiry-banner" role="status">{notices.map((n) => <p key={n.id}>{n.text}</p>)}</div>;
}
