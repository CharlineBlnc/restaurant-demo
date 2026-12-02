// Pure state transitions of the loyalty programme. No React, no browser APIs.
// Every transition returns { state, events } (plus `error` / `order` where relevant);
// `events` are analytics events to be tracked by the caller.
import { donationRewardTenths } from "./social.js";
import { loyaltyConfig as cfg, socialConfig, associations, restaurants, demoUsers } from "../data.js";
import { rewardCostTenths, programFor, allPrograms, earnTenths, applyDailyCap, fundingSplit,
  withdrawalOnRefund, balanceTenths, ledgerFor, lastMovementTs, dailyEarnedTenths, expiryTimestamp, dayKey, formatPoints } from "./loyalty.js";
import { computeTotals, toCents } from "./pricing.js";

export function createInitialState() {
  return {
    seq: 1,
    users: Object.fromEntries(demoUsers.map((u) => [u.id, { ...u }])),
    session: { userId: null },
    clockOffsetMs: 0,
    // A flag set to false switches the programme off (MR-27); a missing flag means "on".
    enabled: { global: true, programs: {}, restaurants: {} },
    freezes: {}, // programId -> [{ from, to|null }] periods during which expiry is paused
    ledger: [],
    orders: [],
    bonusPhones: [],
  };
}

const ok = (state, events = []) => ({ state, events });

function addLedger(state, entry, now) {
  const e = { id: `L${state.seq}`, ts: now, ...entry };
  return { ...state, seq: state.seq + 1, ledger: [...state.ledger, e] };
}

function updateOrder(state, orderId, patch) {
  return { ...state, orders: state.orders.map((o) => (o.id === orderId ? { ...o, ...patch } : o)) };
}

const restaurantById = (id) => restaurants.find((r) => r.id === id);

// ─── Selectors ───────────────────────────────────────────
export function isProgramIdEnabled(state, programId) {
  return state.enabled.global !== false && state.enabled.programs[programId] !== false;
}

export function isProgramEnabled(state, restaurant) {
  const program = programFor(restaurant);
  return Boolean(program) && isProgramIdEnabled(state, program.id) && state.enabled.restaurants[restaurant.id] !== false;
}

export function balanceOf(state, userId, programId) {
  return balanceTenths(state.ledger, userId, programId);
}

// MR-12: points of orders that are placed but not yet delivered stay reserved.
export function reservedTenths(state, userId, programId) {
  return state.orders
    .filter((o) => o.userId === userId && o.programId === programId && o.status === "placed")
    .reduce((sum, o) => sum + o.spentTenths, 0);
}

export function availableTenths(state, userId, programId) {
  return balanceOf(state, userId, programId) - reservedTenths(state, userId, programId);
}

export const nowOf = (state, realNow = Date.now()) => realNow + state.clockOffsetMs;

// ─── Session and clock ───────────────────────────────────
export function login(state, userId) {
  return ok({ ...state, session: { userId } });
}

export function advanceClock(state, ms) {
  return ok({ ...state, clockOffsetMs: state.clockOffsetMs + ms });
}

// ─── Kill switch (MR-27) ─────────────────────────────────
// scope: { type: "global" } | { type: "program", id } | { type: "restaurant", id }
export function setEnabled(state, scope, value, now) {
  const enabled = { ...state.enabled, programs: { ...state.enabled.programs }, restaurants: { ...state.enabled.restaurants } };
  if (scope.type === "global") enabled.global = value;
  else if (scope.type === "program") enabled.programs[scope.id] = value;
  else enabled.restaurants[scope.id] = value;
  let next = { ...state, enabled };
  // The inactivity counter is frozen while a whole programme is off.
  const freezes = { ...next.freezes };
  for (const p of allPrograms()) {
    const periods = (freezes[p.id] ?? []).map((f) => ({ ...f }));
    const open = periods.find((f) => f.to === null);
    const on = isProgramIdEnabled(next, p.id);
    if (!on && !open) periods.push({ from: now, to: null });
    if (on && open) open.to = now;
    freezes[p.id] = periods;
  }
  next = { ...next, freezes };
  return ok(next);
}

// ─── Orders ──────────────────────────────────────────────
// Creates a "placed" order. Points items are reserved; nothing is earned until delivery (MR-4).
export function placeOrder(state, { orderNumber, userId, restaurantId, cart, promoPercent = 0 }, now) {
  const restaurant = restaurantById(restaurantId);
  const program = programFor(restaurant);
  const totals = computeTotals(cart, promoPercent);
  let spentTenths = 0;
  for (const item of cart) {
    spentTenths += rewardCostTenths(toCents(item.price)) * Math.min(item.pointsQty ?? 0, item.quantity);
  }
  if (spentTenths > 0) {
    if (!userId || !program || !isProgramEnabled(state, restaurant)) {
      return { state, events: [], error: "Points are not available for this order." };
    }
    if (promoPercent > 0) return { state, events: [], error: "Points cannot be combined with a promo code." };
    if (spentTenths > availableTenths(state, userId, program.id)) {
      return { state, events: [], error: "Not enough points available." };
    }
  }
  const order = {
    id: orderNumber,
    userId: userId ?? null,
    restaurantId,
    programId: program?.id ?? null,
    items: cart.map(({ id, name, emoji, price, quantity, pointsQty = 0 }) => ({ id, name, emoji, price, quantity, pointsQty })),
    totals,
    promoPercent,
    spentTenths,
    funding: fundingSplit(totals.pointsValueCents),
    status: "placed",
    placedAt: now,
    completedAt: null,
    earnedTenths: 0,
    lostToCapTenths: 0,
    withdrawnTenths: 0,
    restitutedTenths: 0,
    refundedCents: 0,
  };
  return { state: { ...state, orders: [...state.orders, order] }, events: [], order };
}

// MR-6 / D17: one bonus per verified phone number, granted for the first delivered order of an account.
// Out of the daily cap (MR-7). Funded by the platform (MR-17).
export function grantFirstOrderBonus(state, userId, now) {
  const user = state.users[userId];
  if (!user || !user.phoneVerified) return ok(state);
  if (state.bonusPhones.includes(user.phone)) return ok(state);
  if (state.ledger.some((e) => e.userId === userId && e.type === "bonus")) return ok(state);
  const first = state.orders
    .filter((o) => o.userId === userId && o.completedAt !== null && o.programId)
    .sort((a, b) => a.completedAt - b.completedAt)[0];
  if (!first || !isProgramEnabled(state, restaurantById(first.restaurantId))) return ok(state);
  let next = addLedger(state, {
    userId, programId: first.programId, type: "bonus", tenths: cfg.firstOrderBonusTenths,
    orderId: first.id, note: "First order bonus",
  }, now);
  next = { ...next, bonusPhones: [...next.bonusPhones, user.phone] };
  return ok(next, [{ name: "loyalty_points_earned", props: {
    program_id: first.programId, program_type: first.programId === "platform" ? "platform" : "chain",
    restaurant_id: first.restaurantId, order_id: first.id, points_credited: cfg.firstOrderBonusTenths / 10, points_lost_to_cap: 0, bonus: true } }]);
}

export function verifyPhone(state, userId, now) {
  const user = state.users[userId];
  if (!user) return ok(state);
  const next = { ...state, users: { ...state.users, [userId]: { ...user, phoneVerified: true } } };
  return grantFirstOrderBonus(next, userId, now);
}

// Delivered / collected / served: points are spent and earned here (MR-4, MR-5).
export function finalizeOrder(state, orderId, now) {
  const order = state.orders.find((o) => o.id === orderId);
  if (!order || order.status !== "placed") return ok(state);
  const restaurant = restaurantById(order.restaurantId);
  const events = [];
  let next = state;
  let earned = 0;
  let lost = 0;
  const loyaltyOn = Boolean(order.userId) && isProgramEnabled(state, restaurant);

  // Reserved points are debited even if the programme was switched off meanwhile: the reward was already served.
  if (order.userId && order.spentTenths > 0) {
    next = addLedger(next, { userId: order.userId, programId: order.programId, type: "spend", tenths: -order.spentTenths, orderId }, now);
    events.push({ name: "loyalty_reward_redeemed", props: {
      program_id: order.programId, order_id: orderId, points_spent: order.spentTenths / 10,
      item_value_eur: order.totals.pointsValueCents / 100,
      platform_share_eur: order.funding.platformCents / 100, restaurant_share_eur: order.funding.restaurantCents / 100 } });
  }
  if (loyaltyOn) {
    const raw = earnTenths(order.totals.eligibleCents);
    const already = dailyEarnedTenths(next.ledger, order.userId, order.programId, now);
    ({ credited: earned, lost } = applyDailyCap(already, raw));
    if (earned > 0) {
      next = addLedger(next, { userId: order.userId, programId: order.programId, type: "earn", tenths: earned, orderId }, now);
    }
    events.push({ name: "loyalty_points_earned", props: {
      program_id: order.programId, program_type: order.programId === "platform" ? "platform" : "chain",
      restaurant_id: order.restaurantId, order_id: orderId, points_credited: earned / 10, points_lost_to_cap: lost / 10 } });
  }
  next = updateOrder(next, orderId, { status: "completed", completedAt: now, earnedTenths: earned, lostToCapTenths: lost });
  if (loyaltyOn) {
    const bonus = grantFirstOrderBonus(next, order.userId, now);
    next = bonus.state;
    events.push(...bonus.events);
  }
  return ok(next, events);
}

// Cancel before delivery: nothing earned, reserved points released (MR-19).
// Cancel after delivery behaves like a full refund (MR-20).
export function cancelOrder(state, orderId, now) {
  const order = state.orders.find((o) => o.id === orderId);
  if (!order) return ok(state);
  if (order.status === "placed") return ok(updateOrder(state, orderId, { status: "cancelled" }));
  return refundOrder(state, orderId, { full: true }, now);
}

// MR-20 / MR-21: withdraw earned points (pro rata if partial), give back spent points on a full refund.
// The balance may become negative; it then offsets future earnings.
export function refundOrder(state, orderId, { full = false, amountCents = 0 } = {}, now) {
  const order = state.orders.find((o) => o.id === orderId);
  if (!order || !["completed", "partially_refunded"].includes(order.status)) return ok(state);
  const eligible = order.totals.eligibleCents;
  const remainingCents = eligible - order.refundedCents;
  const earnedLeft = order.earnedTenths - order.withdrawnTenths;
  const spentLeft = order.spentTenths - order.restitutedTenths;
  let withdraw;
  let restitute = 0;
  let refunded;
  if (full) {
    withdraw = earnedLeft;
    restitute = spentLeft;
    refunded = remainingCents;
  } else {
    refunded = Math.max(0, Math.min(amountCents, remainingCents));
    withdraw = Math.min(earnedLeft, withdrawalOnRefund(order.earnedTenths, refunded, eligible));
  }
  let next = state;
  if (order.userId && withdraw > 0) {
    next = addLedger(next, { userId: order.userId, programId: order.programId, type: "withdraw", tenths: -withdraw, orderId }, now);
  }
  if (order.userId && restitute > 0) {
    next = addLedger(next, { userId: order.userId, programId: order.programId, type: "restitute", tenths: restitute, orderId }, now);
  }
  const refundedCents = order.refundedCents + refunded;
  const fullyRefunded = full || (refundedCents >= eligible && order.spentTenths === 0);
  next = updateOrder(next, orderId, {
    status: fullyRefunded ? "refunded" : "partially_refunded",
    refundedCents,
    withdrawnTenths: order.withdrawnTenths + withdraw,
    restitutedTenths: order.restitutedTenths + restitute,
  });
  return ok(next);
}

// ─── Social: gifts and donations ─────────────────────────
const DAY_MS = 86400000;
const fail = (state, error) => ({ state, events: [], error });
const sumTenths = (rows) => rows.reduce((t, e) => t + Math.abs(e.tenths), 0);

export function sentTodayTenths(state, userId, programId, now) {
  const today = dayKey(now);
  return sumTenths(state.ledger.filter((e) => e.userId === userId && e.programId === programId && e.type === "gift_out" && dayKey(e.ts) === today));
}

const inWindow = (e, now) => now - e.ts < socialConfig.windowDays * DAY_MS;

// Points sent to one friend over the rolling week (all programmes together).
export function sentToFriendWindowTenths(state, fromUserId, toUserId, now) {
  return sumTenths(state.ledger.filter((e) => e.userId === fromUserId && e.type === "gift_out" && e.counterpartyId === toUserId && inWindow(e, now)));
}

// Points received over the rolling week (all programmes together).
export function receivedWindowTenths(state, userId, now) {
  return sumTenths(state.ledger.filter((e) => e.userId === userId && e.type === "gift_in" && inWindow(e, now)));
}

// Points received from friends less than 7 days ago: usable on orders, but not yet givable.
export function heldTenths(state, userId, programId, now) {
  const rows = state.ledger.filter((e) => e.userId === userId && e.programId === programId && e.type === "gift_in" && now - e.ts < socialConfig.receivedHoldDays * DAY_MS);
  const latest = rows.reduce((t, e) => Math.max(t, e.ts), 0);
  return { tenths: sumTenths(rows), unlockTs: rows.length ? latest + socialConfig.receivedHoldDays * DAY_MS : null };
}

// What can be sent or donated right now: available points minus the ones received too recently.
export function givableTenths(state, userId, programId, now) {
  return Math.max(0, availableTenths(state, userId, programId) - heldTenths(state, userId, programId, now).tenths);
}

// Points that came from friends and have not been given away yet (they earn no donation reward).
// Simplification: the first points you give away are assumed to be the received ones.
export function giftBalanceTenths(state, userId, programId) {
  const rows = ledgerFor(state.ledger, userId, programId);
  const received = sumTenths(rows.filter((e) => e.type === "gift_in"));
  const sent = sumTenths(rows.filter((e) => e.type === "gift_out"));
  const donated = rows.filter((e) => e.type === "donate").reduce((t, e) => t + (e.giftPartTenths ?? 0), 0);
  return Math.max(0, Math.min(received - sent - donated, balanceOf(state, userId, programId)));
}

// Checks shared by gifts and donations.
function checkGiving(state, userId, programId, tenths, now) {
  if (!allPrograms().some((p) => p.id === programId)) return "Choose which points to give.";
  if (!isProgramIdEnabled(state, programId)) return "This programme is paused: points cannot be given right now.";
  if (!Number.isInteger(tenths) || tenths < socialConfig.giftMinTenths) {
    return `The minimum is ${formatPoints(socialConfig.giftMinTenths)} point.`;
  }
  const available = availableTenths(state, userId, programId);
  if (available < tenths) return `You only have ${formatPoints(Math.max(available, 0))} points available.`;
  const givable = givableTenths(state, userId, programId, now);
  if (givable < tenths) {
    const held = heldTenths(state, userId, programId, now);
    return `Points received from friends can be given after ${socialConfig.receivedHoldDays} days. You can give ${formatPoints(givable)} points now (${formatPoints(held.tenths)} are on hold).`;
  }
  return null;
}

// Send points to a friend. Same programme only; the recipient gets the points in that programme.
export function sendGift(state, { fromUserId, toUserId, programId, tenths, message = "" }, now) {
  const from = state.users[fromUserId];
  const to = state.users[toUserId];
  if (!from || !to) return fail(state, "Choose a friend to send points to.");
  if (fromUserId === toUserId) return fail(state, "You cannot send points to yourself.");
  if (!from.phoneVerified) return fail(state, "Verify your phone number (My points page) to send points.");
  const problem = checkGiving(state, fromUserId, programId, tenths, now);
  if (problem) return fail(state, problem);
  const room = socialConfig.giftDailyCapTenths - sentTodayTenths(state, fromUserId, programId, now);
  if (tenths > room) return fail(state, `Daily limit reached: you can still send ${formatPoints(Math.max(room, 0))} points today.`);
  const friendRoom = socialConfig.perFriendWindowCapTenths - sentToFriendWindowTenths(state, fromUserId, toUserId, now);
  if (tenths > friendRoom) return fail(state, `Limit per friend: you can still send ${formatPoints(Math.max(friendRoom, 0))} points to ${to.name} this week.`);
  const receiveRoom = socialConfig.receiveWindowCapTenths - receivedWindowTenths(state, toUserId, now);
  if (tenths > receiveRoom) return fail(state, `${to.name} cannot receive that many points this week (limit reached).`);
  const text = message.trim().slice(0, 80);
  let next = addLedger(state, { userId: fromUserId, programId, type: "gift_out", tenths: -tenths, counterpartyId: toUserId, note: `To ${to.name}${text ? `: ${text}` : ""}` }, now);
  next = addLedger(next, { userId: toUserId, programId, type: "gift_in", tenths, counterpartyId: fromUserId, note: `From ${from.name}${text ? `: ${text}` : ""}` }, now);
  return ok(next, [{ name: "loyalty_gift_sent", props: { program_id: programId, points: tenths / 10, from_user_id: fromUserId, to_user_id: toUserId } }]);
}

// Donate points to a charity (5 points fund one meal). The cost is shared like a reward (MR-16).
export function donatePoints(state, { userId, programId, tenths, associationId }, now) {
  const association = associations.find((a) => a.id === associationId);
  if (!state.users[userId]) return fail(state, "Sign in to donate points.");
  if (!association) return fail(state, "Choose a charity.");
  const problem = checkGiving(state, userId, programId, tenths, now);
  if (problem) return fail(state, problem);
  const funding = fundingSplit(tenths * 10);
  const giftPart = Math.min(tenths, giftBalanceTenths(state, userId, programId));
  let next = addLedger(state, { userId, programId, type: "donate", tenths: -tenths, counterpartyId: associationId, note: `Donated to ${association.name}`, funding, giftPartTenths: giftPart }, now);
  // Thank-you: a smaller amount of platform points, funded 100 % by the platform, outside the daily earning cap.
  // No reward on points that came from friends; skipped while the platform programme is switched off.
  const reward = isProgramIdEnabled(next, "platform") ? donationRewardTenths(tenths - giftPart) : 0;
  if (reward > 0) {
    next = addLedger(next, {
      userId, programId: "platform", type: "donate_reward", tenths: reward, counterpartyId: associationId,
      note: `Thank-you for your donation to ${association.name}`, funding: { platformCents: reward * 10, restaurantCents: 0 },
    }, now);
  }
  const events = [{ name: "loyalty_points_donated", props: { program_id: programId, association_id: associationId, points: tenths / 10, user_id: userId, reward_points: reward / 10 } }];
  return { ...ok(next, events), rewardTenths: reward };
}

// ─── Support (MR-26) ─────────────────────────────────────
export function adjustBalance(state, { userId, programId, tenths, reason }, now) {
  if (!reason || !reason.trim()) return { state, events: [], error: "A reason is required." };
  if (!tenths) return { state, events: [], error: "Enter a non-zero amount." };
  return ok(addLedger(state, { userId, programId, type: "adjust", tenths, note: reason.trim(), actor: "support" }, now));
}

// ─── Expiry (MR-22) ──────────────────────────────────────
export function expiryInfo(state, userId, programId, now) {
  const last = lastMovementTs(state.ledger, userId, programId);
  if (last === null) return null;
  return { lastMovementTs: last, expiresAt: expiryTimestamp(last, state.freezes[programId] ?? [], now) };
}

// Zeroes every positive balance that has been inactive for 12 months. Paused programmes are skipped.
export function processExpirations(state, now) {
  let next = state;
  const events = [];
  for (const userId of Object.keys(state.users)) {
    for (const program of allPrograms()) {
      const balance = balanceOf(next, userId, program.id);
      if (balance <= 0 || !isProgramIdEnabled(next, program.id)) continue;
      const info = expiryInfo(next, userId, program.id, now);
      if (info && now >= info.expiresAt) {
        next = addLedger(next, { userId, programId: program.id, type: "expire", tenths: -balance, note: "Expired after 12 months of inactivity" }, now);
        events.push({ name: "loyalty_points_expired", props: { program_id: program.id, points_expired: balance / 10, user_id: userId } });
      }
    }
  }
  return ok(next, events);
}
