export function fmtDate(ts) {
  return new Date(ts).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

export function fmtDateTime(ts) {
  return new Date(ts).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

export const LEDGER_LABELS = {
  earn: "Points earned",
  bonus: "Bonus",
  spend: "Points spent",
  withdraw: "Points withdrawn (refund)",
  restitute: "Points returned (refund)",
  expire: "Points expired",
  adjust: "Support adjustment",
  gift_in: "Gift received",
  gift_out: "Gift sent",
  donate: "Donation",
  donate_reward: "Donation thank-you reward",
};
