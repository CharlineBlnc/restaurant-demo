// Pure helpers for donations: how many meals a charity has funded so far.
import { associations, socialConfig } from "../data.js";

// Thank-you reward for a donation, paid in platform points, rounded down to 0.1 point.
export const donationRewardTenths = (donatedTenths) => Math.floor((donatedTenths * socialConfig.donationRewardPercent) / 100);

export const mealsFrom = (tenths) => Math.floor(tenths / socialConfig.mealCostTenths);

export function associationTotalTenths(ledger, associationId) {
  const base = associations.find((a) => a.id === associationId)?.baselineTenths ?? 0;
  return ledger
    .filter((e) => e.type === "donate" && e.counterpartyId === associationId)
    .reduce((sum, e) => sum - e.tenths, base);
}

// Points left before the next meal is fully funded.
export function toNextMealTenths(totalTenths) {
  return socialConfig.mealCostTenths - (totalTenths % socialConfig.mealCostTenths);
}

export function userDonatedTenths(ledger, userId) {
  return ledger.filter((e) => e.userId === userId && e.type === "donate").reduce((sum, e) => sum - e.tenths, 0);
}

// Cost of donations for a programme owner, using the funding split recorded on each donation.
export function donationsForProgram(ledger, programId) {
  const rows = ledger.filter((e) => e.type === "donate" && e.programId === programId);
  return {
    tenths: rows.reduce((sum, e) => sum - e.tenths, 0),
    ownerCostCents: rows.reduce((sum, e) => sum + (e.funding?.restaurantCents ?? 0), 0),
  };
}
