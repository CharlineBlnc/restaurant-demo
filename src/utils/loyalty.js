// Pure business rules of the loyalty programme (see spec-programme-fidelite.md).
// Points are integers in tenths of a point; money is integer cents.
import { loyaltyConfig as cfg, restaurants } from "../data.js";

// MR-8: the programme is set by the restaurant of the order.
// Chain restaurant -> chain programme; opted-in independent -> platform programme.
export function programFor(restaurant) {
  if (!restaurant) return null;
  if (restaurant.chainId) {
    return { id: `chain:${restaurant.chainId}`, type: "chain", name: restaurant.chainName };
  }
  if (restaurant.loyaltyOptIn) return { id: "platform", type: "platform", name: "Platform" };
  return null;
}

export function allPrograms() {
  const seen = new Map();
  for (const r of restaurants) {
    const p = programFor(r);
    if (p) seen.set(p.id, p);
  }
  return [...seen.values()];
}

export function programName(programId) {
  return allPrograms().find((p) => p.id === programId)?.name ?? programId;
}

// MR-3: 10 % of the eligible amount, rounded down to 0.1 point.
export function earnTenths(eligibleCents, percent = cfg.earnPercent) {
  return Math.max(0, Math.floor((eligibleCents * percent) / 1000));
}

// MR-9: cost in points = item price, rounded up to 0.1 point (1 point = 100 cents).
export function rewardCostTenths(priceCents) {
  return Math.ceil(priceCents / 10);
}

// MR-7: daily cap on points earned from orders. Points above the cap are lost.
export function applyDailyCap(alreadyEarnedTenths, newTenths, capTenths = cfg.dailyCapTenths) {
  const room = Math.max(0, capTenths - alreadyEarnedTenths);
  const credited = Math.min(newTenths, room);
  return { credited, lost: newTenths - credited };
}

// MR-16: split of the cost of a reward between platform and restaurant.
export function fundingSplit(valueCents, platformPercent = cfg.platformSharePercent) {
  const platformCents = Math.floor((valueCents * platformPercent) / 100);
  return { platformCents, restaurantCents: valueCents - platformCents };
}

// MR-21: points withdrawn on a (partial) refund, pro rata, rounded up, never above what was earned.
export function withdrawalOnRefund(earnedTenths, refundedCents, eligibleCents) {
  if (earnedTenths <= 0 || eligibleCents <= 0 || refundedCents <= 0) return 0;
  return Math.min(earnedTenths, Math.ceil((earnedTenths * refundedCents) / eligibleCents));
}

export function addMonths(ts, months) {
  const d = new Date(ts);
  d.setUTCMonth(d.getUTCMonth() + months);
  return d.getTime();
}

// MR-7: calendar day in the Europe/Paris time zone, e.g. "2026-12-02".
export function dayKey(ts) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: cfg.timeZone }).format(ts);
}

// MR-27: time spent while the programme was switched off does not count towards expiry.
function frozenOverlapMs(freezes, fromTs, toTs) {
  let total = 0;
  for (const f of freezes) {
    const start = Math.max(f.from, fromTs);
    const end = Math.min(f.to ?? toTs, toTs);
    if (end > start) total += end - start;
  }
  return total;
}

// MR-22: balance expires 12 months after the last earning or spending, extended by frozen time.
export function expiryTimestamp(lastMovementTs, freezes = [], nowTs = Date.now()) {
  return addMonths(lastMovementTs, cfg.expiryMonths) + frozenOverlapMs(freezes, lastMovementTs, nowTs);
}

// Ledger entries that reset the inactivity counter (earning or spending, MR-22, MR-24).
// Receiving a gift also starts a fresh 12-month clock for the recipient; sending one does not.
const MOVEMENT_TYPES = new Set(["earn", "bonus", "spend", "restitute", "gift_in", "donate", "donate_reward"]);

export function ledgerFor(ledger, userId, programId) {
  return ledger.filter((e) => e.userId === userId && e.programId === programId);
}

export function balanceTenths(ledger, userId, programId) {
  return ledgerFor(ledger, userId, programId).reduce((sum, e) => sum + e.tenths, 0);
}

export function lastMovementTs(ledger, userId, programId) {
  let last = null;
  for (const e of ledgerFor(ledger, userId, programId)) {
    if (MOVEMENT_TYPES.has(e.type) && (last === null || e.ts > last)) last = e.ts;
  }
  return last;
}

// MR-7: points earned from orders today (bonuses are outside the cap).
export function dailyEarnedTenths(ledger, userId, programId, nowTs) {
  const today = dayKey(nowTs);
  return ledgerFor(ledger, userId, programId)
    .filter((e) => e.type === "earn" && dayKey(e.ts) === today)
    .reduce((sum, e) => sum + e.tenths, 0);
}

export function formatPoints(tenths) {
  const sign = tenths < 0 ? "-" : "";
  return `${sign}${(Math.abs(tenths) / 10).toFixed(1)}`;
}

// Decision table of section 6: can an item be paid with points?
export function canPayWithPoints({ loggedIn, programEnabled, hasPromo, availableTenths, costTenths }) {
  if (!loggedIn) return { status: "hidden", message: "Sign in to pay with points" };
  if (!programEnabled) return { status: "hidden", message: "" };
  if (hasPromo) return { status: "unavailable", message: "Not available with a promo code" };
  if (availableTenths < 0) return { status: "disabled", message: "Your points balance is negative" };
  if (availableTenths < costTenths) {
    return { status: "disabled", message: `You are missing ${formatPoints(costTenths - availableTenths)} points` };
  }
  return { status: "available", message: "" };
}

// MR-23: in-app stand-in for the push/e-mail reminders at 30 then 7 days before expiry.
export function expiryReminderStage(daysLeft) {
  const [first, second] = cfg.reminderDays;
  if (daysLeft <= second) return second;
  if (daysLeft <= first) return first;
  return null;
}
