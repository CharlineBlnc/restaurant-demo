import { test } from "node:test";
import assert from "node:assert/strict";
import { createInitialState, placeOrder, finalizeOrder, cancelOrder, refundOrder, adjustBalance, verifyPhone,
  processExpirations, setEnabled, balanceOf, availableTenths, isProgramEnabled, expiryInfo } from "./loyaltyStore.js";
import { restaurants } from "../data.js";

const T0 = Date.UTC(2027, 2, 1, 12);
const DAY = 86400000;
const line = (id, price, quantity = 1, pointsQty = 0) => ({ id, name: `d${id}`, emoji: "x", price, quantity, pointsQty });

function order(state, num, restaurantId, cart, userId = "alex", promoPercent = 0, now = T0) {
  const r = placeOrder(state, { orderNumber: num, userId, restaurantId, cart, promoPercent }, now);
  assert.equal(r.error, undefined);
  return r.state;
}
const deliver = (s, id, now = T0) => finalizeOrder(s, id, now).state;
const verified = (s, userId = "alex") => verifyPhone(s, userId, T0).state;

test("AC-1.8 two restaurants of the same chain share one balance", () => {
  let s = createInitialState();
  s = deliver(order(s, "A", "mama-centre", [line(1, 12)]), "A");
  s = deliver(order(s, "B", "mama-gare", [line(2, 18)]), "B");
  assert.equal(balanceOf(s, "alex", "chain:mama"), 30);
  assert.equal(balanceOf(s, "alex", "platform"), 0);
});

test("AC-1.5 / AC-1.6 placed order or guest order earns nothing", () => {
  let s = order(createInitialState(), "A", "mama-centre", [line(1, 30)]);
  assert.equal(balanceOf(s, "alex", "chain:mama"), 0);
  s = order(s, "G", "mama-centre", [line(1, 30)], null);
  s = deliver(s, "G");
  assert.equal(s.ledger.length, 0);
});

test("AC-1.7 mixed order earns only on the euro part; AC-1.7b all in points earns nothing", () => {
  let s = createInitialState();
  s = { ...s, ledger: [{ id: "x", ts: T0, userId: "alex", programId: "chain:mama", type: "adjust", tenths: 200 }] };
  s = deliver(order(s, "A", "mama-centre", [line(10, 7.5, 1, 1), line(5, 22.5)]), "A");
  assert.equal(s.orders[0].earnedTenths, 22);
  s = deliver(order(s, "B", "mama-centre", [line(10, 7.5, 1, 1)]), "B");
  assert.equal(s.orders[1].earnedTenths, 0);
});

test("AC-3.1 / AC-3.7 points are reserved; second dessert is refused", () => {
  let s = createInitialState();
  s = { ...s, ledger: [{ id: "x", ts: T0, userId: "alex", programId: "chain:mama", type: "adjust", tenths: 80 }] };
  s = order(s, "A", "mama-centre", [line(10, 7.5, 1, 1)]);
  assert.equal(availableTenths(s, "alex", "chain:mama"), 5);
  const second = placeOrder(s, { orderNumber: "B", userId: "alex", restaurantId: "mama-centre", cart: [line(10, 7.5, 1, 1)] }, T0);
  assert.ok(second.error);
});

test("AC-3.5 Mama points cannot pay in an independent restaurant", () => {
  let s = createInitialState();
  s = { ...s, ledger: [{ id: "x", ts: T0, userId: "alex", programId: "chain:mama", type: "adjust", tenths: 200 }] };
  assert.ok(placeOrder(s, { orderNumber: "B", userId: "alex", restaurantId: "chez-paulette", cart: [line(10, 7.5, 1, 1)] }, T0).error);
});

test("MR-13 points with a promo code are refused", () => {
  let s = createInitialState();
  s = { ...s, ledger: [{ id: "x", ts: T0, userId: "alex", programId: "chain:mama", type: "adjust", tenths: 200 }] };
  assert.ok(placeOrder(s, { orderNumber: "B", userId: "alex", restaurantId: "mama-centre", cart: [line(10, 7.5, 1, 1)], promoPercent: 10 }, T0).error);
});

test("AC-3.6 funding is recorded at delivery: 8 € reward -> 4 € platform, 4 € restaurant", () => {
  let s = createInitialState();
  s = { ...s, ledger: [{ id: "x", ts: T0, userId: "alex", programId: "chain:mama", type: "adjust", tenths: 100 }] };
  const r = finalizeOrder(order(s, "A", "mama-centre", [line(9, 8, 1, 1)]), "A", T0);
  assert.deepEqual(r.state.orders[0].funding, { platformCents: 400, restaurantCents: 400 });
  assert.ok(r.events.some((e) => e.name === "loyalty_reward_redeemed"));
});

test("AC-1.4 daily cap across two orders the same day", () => {
  let s = createInitialState();
  s = deliver(order(s, "A", "mama-centre", [line(1, 995)]), "A");
  assert.equal(balanceOf(s, "alex", "chain:mama"), 995);
  s = deliver(order(s, "B", "mama-centre", [line(1, 30)]), "B");
  assert.equal(balanceOf(s, "alex", "chain:mama"), 1000);
  assert.equal(s.orders[1].earnedTenths, 5);
  assert.equal(s.orders[1].lostToCapTenths, 25);
});

test("AC-4.1 cancel before delivery releases the reserved points", () => {
  let s = createInitialState();
  s = { ...s, ledger: [{ id: "x", ts: T0, userId: "alex", programId: "chain:mama", type: "adjust", tenths: 80 }] };
  s = order(s, "A", "mama-centre", [line(10, 7.5, 1, 1)]);
  s = cancelOrder(s, "A", T0).state;
  assert.equal(availableTenths(s, "alex", "chain:mama"), 80);
  assert.equal(s.orders[0].status, "cancelled");
});

test("AC-4.2 / AC-4.3 refund after delivery can make the balance negative and blocks spending", () => {
  let s = createInitialState();
  s = deliver(order(s, "A", "mama-centre", [line(1, 23.4)]), "A");
  assert.equal(balanceOf(s, "alex", "chain:mama"), 23);
  s = { ...s, ledger: [...s.ledger, { id: "y", ts: T0, userId: "alex", programId: "chain:mama", type: "spend", tenths: -13 }] };
  s = refundOrder(s, "A", { full: true }, T0).state;
  assert.equal(balanceOf(s, "alex", "chain:mama"), -13);
});

test("AC-4.4 partial refund withdraws pro rata", () => {
  let s = deliver(order(createInitialState(), "A", "mama-centre", [line(1, 40)]), "A");
  s = refundOrder(s, "A", { amountCents: 1000 }, T0).state;
  assert.equal(balanceOf(s, "alex", "chain:mama"), 30);
  assert.equal(s.orders[0].status, "partially_refunded");
});

test("MR-20 full refund restitutes spent points and withdraws earned ones", () => {
  let s = createInitialState();
  s = { ...s, ledger: [{ id: "x", ts: T0, userId: "alex", programId: "chain:mama", type: "adjust", tenths: 100 }] };
  s = deliver(order(s, "A", "mama-centre", [line(10, 7.5, 1, 1), line(5, 20)]), "A");
  assert.equal(balanceOf(s, "alex", "chain:mama"), 100 - 75 + 20);
  s = refundOrder(s, "A", { full: true }, T0).state;
  assert.equal(balanceOf(s, "alex", "chain:mama"), 100);
});

test("AC-5.1 balance expires after 12 months of inactivity; AC-5.2 a gain resets the clock", () => {
  let s = deliver(order(createInitialState(), "A", "mama-centre", [line(1, 50)]), "A");
  assert.equal(processExpirations(s, T0 + 364 * DAY).state.ledger.length, 1);
  const expired = processExpirations(s, Date.UTC(2028, 2, 1, 13)).state;
  assert.equal(balanceOf(expired, "alex", "chain:mama"), 0);
  const gain = Date.UTC(2028, 1, 15);
  s = deliver(order(s, "B", "mama-centre", [line(1, 10)], "alex", 0, gain), "B", gain);
  assert.equal(expiryInfo(s, "alex", "chain:mama", gain).expiresAt, Date.UTC(2029, 1, 15));
});

test("AC-5.3 only the inactive programme expires", () => {
  let s = deliver(order(createInitialState(), "A", "mama-centre", [line(1, 50)]), "A");
  const later = T0 + 200 * DAY;
  s = deliver(order(s, "P", "chez-paulette", [line(1, 30)], "alex", 0, later), "P", later);
  const end = Date.UTC(2028, 2, 2);
  const r = processExpirations(s, end).state;
  assert.equal(balanceOf(r, "alex", "chain:mama"), 0);
  assert.equal(balanceOf(r, "alex", "platform"), 30);
});

test("AC-5.6 / MR-21 negative balance does not expire", () => {
  let s = createInitialState();
  s = { ...s, ledger: [{ id: "x", ts: T0, userId: "alex", programId: "chain:mama", type: "earn", tenths: -13 }] };
  assert.equal(processExpirations(s, T0 + 800 * DAY).state.ledger.length, 1);
});

test("AC-4.5 restitution after expiry is re-credited with a new 12-month deadline", () => {
  let s = createInitialState();
  s = { ...s, ledger: [{ id: "x", ts: T0, userId: "alex", programId: "chain:mama", type: "adjust", tenths: 100 }, { id: "y", ts: T0, userId: "alex", programId: "chain:mama", type: "earn", tenths: 10 }] };
  s = order(s, "A", "mama-centre", [line(10, 7.5, 1, 1)]);
  s = deliver(s, "A");
  const expiredAt = Date.UTC(2028, 2, 2);
  s = processExpirations(s, expiredAt).state;
  assert.equal(balanceOf(s, "alex", "chain:mama"), 0);
  s = refundOrder(s, "A", { full: true }, expiredAt).state;
  assert.equal(balanceOf(s, "alex", "chain:mama"), 75);
  assert.equal(expiryInfo(s, "alex", "chain:mama", expiredAt).expiresAt, Date.UTC(2029, 2, 2));
});

test("AC-6.1 first-order bonus is outside the cap; AC-6.3 needs a verified phone", () => {
  let s = createInitialState();
  s = { ...s, ledger: [{ id: "x", ts: T0, userId: "alex", programId: "chain:mama", type: "earn", tenths: 1000 }] };
  s = deliver(order(s, "A", "mama-centre", [line(1, 30)]), "A");
  assert.equal(balanceOf(s, "alex", "chain:mama"), 1000);
  s = verified(s);
  assert.equal(balanceOf(s, "alex", "chain:mama"), 1020);
});

test("AC-6.2 a phone number gets the bonus only once", () => {
  let s = createInitialState();
  s = { ...s, users: { ...s.users, sam: { ...s.users.sam, phone: s.users.alex.phone } } };
  s = verified(verified(s, "alex"), "sam");
  s = deliver(order(s, "A", "mama-centre", [line(1, 10)], "alex"), "A");
  s = deliver(order(s, "B", "mama-centre", [line(1, 10)], "sam"), "B");
  assert.equal(balanceOf(s, "alex", "chain:mama"), 10 + 20);
  assert.equal(balanceOf(s, "sam", "chain:mama"), 10);
});

test("AC-8.2 support adjustment needs a reason", () => {
  const s = createInitialState();
  assert.ok(adjustBalance(s, { userId: "alex", programId: "platform", tenths: 10, reason: "  " }, T0).error);
  const r = adjustBalance(s, { userId: "alex", programId: "platform", tenths: 10, reason: "Goodwill" }, T0);
  assert.equal(balanceOf(r.state, "alex", "platform"), 10);
  assert.equal(r.state.ledger[0].note, "Goodwill");
});

test("AC-9.1 / AC-9.2 kill switch: no points while off, expiry counter frozen", () => {
  let s = deliver(order(createInitialState(), "A", "mama-centre", [line(1, 50)]), "A");
  const mama = restaurants.find((r) => r.id === "mama-centre");
  s = setEnabled(s, { type: "program", id: "chain:mama" }, false, T0 + 10 * DAY).state;
  assert.equal(isProgramEnabled(s, mama), false);
  const placed = order(s, "B", "mama-centre", [line(1, 50)], "alex", 0, T0 + 20 * DAY);
  const d = deliver(placed, "B", T0 + 20 * DAY);
  assert.equal(balanceOf(d, "alex", "chain:mama"), 50);
  s = setEnabled(s, { type: "program", id: "chain:mama" }, true, T0 + 40 * DAY).state;
  assert.equal(processExpirations(s, Date.UTC(2028, 2, 2)).state.ledger.length, 1);
  assert.equal(expiryInfo(s, "alex", "chain:mama", Date.UTC(2028, 2, 2)).expiresAt, Date.UTC(2028, 2, 1, 12) + 30 * DAY);
});

import { merchantStats } from "./merchantStats.js";

test("AC-7.1 merchant stats: points distributed, used and restaurant cost, net of refunds", () => {
  let s = createInitialState();
  s = { ...s, ledger: [{ id: "x", ts: T0, userId: "alex", programId: "chain:mama", type: "adjust", tenths: 200 }] };
  s = deliver(order(s, "A", "mama-centre", [line(9, 8, 1, 1), line(5, 20)]), "A");
  s = deliver(order(s, "B", "mama-gare", [line(5, 40)]), "B");
  const [centre, gare] = merchantStats(s.orders, ["mama-centre", "mama-gare"]);
  assert.deepEqual(centre, { restaurantId: "mama-centre", orders: 1, distributedTenths: 20, usedTenths: 80, costCents: 400 });
  assert.equal(gare.distributedTenths, 40);
  s = refundOrder(s, "A", { full: true }, T0).state;
  const refunded = merchantStats(s.orders, ["mama-centre"])[0];
  assert.equal(refunded.usedTenths, 0);
  assert.equal(refunded.costCents, 0);
});

import { createDemoState } from "./demoSeed.js";

test("demo seed: Alex starts signed in with points in Mama and on the platform", () => {
  const s = createDemoState(Date.UTC(2026, 11, 2));
  assert.equal(s.session.userId, "alex");
  assert.equal(balanceOf(s, "alex", "chain:mama"), 20 + 42 + 66 + 60 + 61 - 20); // minus a 2.0 donation
  assert.equal(balanceOf(s, "alex", "platform"), 38 + 31 + 50 + 2); // plus a 5.0 gift from Sam and a 0.2 thank-you for the donation
  // Each profile has a different distribution of points.
  assert.deepEqual([balanceOf(s, "sam", "chain:mama"), balanceOf(s, "sam", "platform")], [19 + 51 + 39, 250 - 50 - 30 + 3]);
  assert.deepEqual([balanceOf(s, "lea", "chain:mama"), balanceOf(s, "lea", "platform")], [102, 34 + 35]);
  assert.deepEqual([balanceOf(s, "noa", "chain:mama"), balanceOf(s, "noa", "platform")], [32, 25]);
  assert.deepEqual([balanceOf(s, "max", "chain:mama"), balanceOf(s, "max", "platform")], [0, 0]); // brand-new account
  assert.ok(s.ledger.some((e) => e.userId === "sam" && e.type === "spend"));
  const lea = expiryInfo(s, "lea", "chain:mama", Date.UTC(2026, 11, 2));
  assert.ok(lea.expiresAt - Date.UTC(2026, 11, 2) < 30 * 86400000);
});

import { sendGift, donatePoints, sentTodayTenths, givableTenths, giftBalanceTenths } from "./loyaltyStore.js";
import { associationTotalTenths, mealsFrom, donationsForProgram } from "./social.js";
import { associations } from "../data.js";
import { addMonths } from "./loyalty.js";

const funded = (tenths, programId = "chain:mama") => ({
  ...createInitialState(),
  users: { ...createInitialState().users, alex: { ...createInitialState().users.alex, phoneVerified: true } },
  ledger: [{ id: "x", ts: T0, userId: "alex", programId, type: "adjust", tenths }],
});

test("gift: points move between friends inside one programme", () => {
  const r = sendGift(funded(100), { fromUserId: "alex", toUserId: "sam", programId: "chain:mama", tenths: 30, message: "Enjoy!" }, T0);
  assert.equal(r.error, undefined);
  assert.equal(balanceOf(r.state, "alex", "chain:mama"), 70);
  assert.equal(balanceOf(r.state, "sam", "chain:mama"), 30);
  assert.equal(balanceOf(r.state, "sam", "platform"), 0);
  assert.equal(r.state.ledger.at(-1).note, "From Alex Demo: Enjoy!");
});

test("gift: refused for yourself, unknown friend, too little, too much, or reserved points", () => {
  const s = funded(100);
  const base = { fromUserId: "alex", toUserId: "sam", programId: "chain:mama", tenths: 30 };
  assert.ok(sendGift(s, { ...base, toUserId: "alex" }, T0).error);
  assert.ok(sendGift(s, { ...base, toUserId: "nobody" }, T0).error);
  assert.ok(sendGift(s, { ...base, tenths: 5 }, T0).error);
  assert.ok(sendGift(s, { ...base, tenths: 101 }, T0).error);
  const reserved = order(s, "R", "mama-centre", [line(10, 7.5, 1, 1)]);
  assert.ok(sendGift(reserved, { ...base, tenths: 30 }, T0).error); // only 2.5 available
  assert.equal(sendGift(reserved, { ...base, tenths: 25 }, T0).error, undefined);
});

test("gift: daily limit of 50 points per programme", () => {
  let s = funded(1000);
  const send = (st, to, tenths, now = T0) => sendGift(st, { fromUserId: "alex", toUserId: to, programId: "chain:mama", tenths }, now);
  s = send(s, "sam", 200).state;
  s = send(s, "lea", 200).state;
  assert.equal(sentTodayTenths(s, "alex", "chain:mama", T0), 400);
  const r = send(s, "noa", 200);
  assert.match(r.error, /10\.0 points today/);
  assert.equal(send(s, "noa", 100).error, undefined);
  assert.equal(send(s, "noa", 100, T0 + DAY).error, undefined);
});

test("gift: blocked while the programme is switched off", () => {
  const s = setEnabled(funded(100), { type: "program", id: "chain:mama" }, false, T0).state;
  assert.ok(sendGift(s, { fromUserId: "alex", toUserId: "sam", programId: "chain:mama", tenths: 30 }, T0).error);
});

test("gift: receiving starts a 12-month clock for the recipient, sending does not reset the sender's", () => {
  let s = funded(100);
  s = { ...s, ledger: [{ id: "e", ts: T0, userId: "alex", programId: "chain:mama", type: "earn", tenths: 100 }] };
  const later = T0 + 200 * DAY;
  s = sendGift(s, { fromUserId: "alex", toUserId: "sam", programId: "chain:mama", tenths: 20 }, later).state;
  assert.equal(expiryInfo(s, "sam", "chain:mama", later).expiresAt, addMonths(later, 12));
  assert.equal(expiryInfo(s, "alex", "chain:mama", later).expiresAt, Date.UTC(2028, 2, 1, 12));
});

test("donation: debits the points, records the funding split and counts towards meals", () => {
  const id = associations[0].id;
  const before = associationTotalTenths([], id);
  const r = donatePoints(funded(100), { userId: "alex", programId: "chain:mama", tenths: 50, associationId: id }, T0);
  assert.equal(r.error, undefined);
  assert.equal(balanceOf(r.state, "alex", "chain:mama"), 50);
  assert.deepEqual(r.state.ledger.find((e) => e.type === "donate").funding, { platformCents: 250, restaurantCents: 250 });
  assert.equal(associationTotalTenths(r.state.ledger, id), before + 50);
  assert.equal(mealsFrom(50), 1);
  assert.equal(mealsFrom(49), 0);
  assert.deepEqual(donationsForProgram(r.state.ledger, "chain:mama"), { tenths: 50, ownerCostCents: 250 });
});

test("donation: refused with unknown charity, too much, negative balance or no account", () => {
  const id = associations[0].id;
  const s = funded(100);
  assert.ok(donatePoints(s, { userId: "alex", programId: "chain:mama", tenths: 50, associationId: "nope" }, T0).error);
  assert.ok(donatePoints(s, { userId: "alex", programId: "chain:mama", tenths: 500, associationId: id }, T0).error);
  assert.ok(donatePoints(funded(-20), { userId: "alex", programId: "chain:mama", tenths: 10, associationId: id }, T0).error);
  assert.ok(donatePoints(s, { userId: null, programId: "chain:mama", tenths: 10, associationId: id }, T0).error);
});

import { donationRewardTenths } from "./social.js";

test("donation reward: 10 % of the points donated come back as platform points, funded by the platform", () => {
  assert.equal(donationRewardTenths(100), 10);
  assert.equal(donationRewardTenths(55), 5); // rounded down
  assert.equal(donationRewardTenths(9), 0);
  const r = donatePoints(funded(200), { userId: "alex", programId: "chain:mama", tenths: 100, associationId: associations[0].id }, T0);
  assert.equal(r.rewardTenths, 10);
  assert.equal(balanceOf(r.state, "alex", "chain:mama"), 100); // donated 10 Mama points
  assert.equal(balanceOf(r.state, "alex", "platform"), 10); // got 1 platform point back
  const reward = r.state.ledger.find((e) => e.type === "donate_reward");
  assert.deepEqual(reward.funding, { platformCents: 100, restaurantCents: 0 });
  assert.ok(r.events[0].props.reward_points === 1);
  // the reward is always smaller than the donation
  assert.ok(reward.tenths < 100);
});

test("donation reward: not paid while the platform programme is off, and it starts an expiry clock", () => {
  const off = setEnabled(funded(200), { type: "program", id: "platform" }, false, T0).state;
  const r = donatePoints(off, { userId: "alex", programId: "chain:mama", tenths: 100, associationId: associations[0].id }, T0);
  assert.equal(r.error, undefined);
  assert.equal(r.rewardTenths, 0);
  assert.equal(balanceOf(r.state, "alex", "platform"), 0);
  const ok = donatePoints(funded(200), { userId: "alex", programId: "chain:mama", tenths: 100, associationId: associations[0].id }, T0);
  assert.ok(expiryInfo(ok.state, "alex", "platform", T0));
});

const gift = (state, to, tenths, now = T0, from = "alex", programId = "chain:mama") => sendGift(state, { fromUserId: from, toUserId: to, programId, tenths }, now);
const entry = (id, userId, type, tenths, ts, extra = {}) => ({ id, ts, userId, programId: "chain:mama", type, tenths, ...extra });

test("limit 1: points received from a friend are on hold for 7 days (cannot be sent or donated)", () => {
  const s = { ...funded(0), ledger: [entry("g", "alex", "gift_in", 50, T0, { counterpartyId: "sam" })] };
  assert.equal(givableTenths(s, "alex", "chain:mama", T0), 0);
  assert.match(gift(s, "lea", 20, T0 + DAY).error, /after 7 days/);
  assert.ok(donatePoints(s, { userId: "alex", programId: "chain:mama", tenths: 20, associationId: associations[0].id }, T0 + DAY).error);
  assert.equal(availableTenths(s, "alex", "chain:mama"), 50); // still usable on orders
  assert.equal(gift(s, "lea", 20, T0 + 8 * DAY).error, undefined);
});

test("limit 1: only the recent part is on hold", () => {
  const s = { ...funded(100), ledger: [entry("a", "alex", "adjust", 100, T0), entry("g", "alex", "gift_in", 50, T0 + 10 * DAY, { counterpartyId: "sam" })] };
  const now = T0 + 11 * DAY;
  assert.equal(givableTenths(s, "alex", "chain:mama", now), 100);
  assert.ok(gift(s, "lea", 101, now).error);
  assert.equal(gift(s, "lea", 100, now).error, undefined);
});

test("limit 2: at most 20 points per friend per week, then it frees up", () => {
  let s = funded(1000);
  s = gift(s, "sam", 150).state;
  assert.match(gift(s, "sam", 100).error, /5\.0 points to Sam Demo this week/);
  assert.equal(gift(s, "lea", 100).error, undefined); // another friend is fine
  assert.equal(gift(s, "sam", 100, T0 + 8 * DAY).error, undefined);
});

test("limit 3: a user cannot receive more than 100 points per week", () => {
  const s = { ...funded(1000), ledger: [...funded(1000).ledger, entry("r", "sam", "gift_in", 950, T0, { counterpartyId: "lea" })] };
  assert.match(gift(s, "sam", 100).error, /cannot receive/);
  assert.equal(gift(s, "sam", 50).error, undefined);
  assert.equal(gift(s, "sam", 100, T0 + 8 * DAY).error, undefined);
});

test("limit 4: sending requires a verified phone number", () => {
  const s = { ...funded(100), users: { ...funded(100).users, alex: { ...funded(100).users.alex, phoneVerified: false } } };
  assert.match(gift(s, "sam", 30).error, /Verify your phone/);
  assert.equal(donatePoints(s, { userId: "alex", programId: "chain:mama", tenths: 30, associationId: associations[0].id }, T0).error, undefined);
});

test("limit 5: no donation reward on points received from friends", () => {
  const id = associations[0].id;
  const s = { ...funded(0), ledger: [entry("a", "alex", "adjust", 100, T0), entry("g", "alex", "gift_in", 100, T0, { counterpartyId: "sam" })] };
  const now = T0 + 10 * DAY;
  assert.equal(giftBalanceTenths(s, "alex", "chain:mama"), 100);
  const r = donatePoints(s, { userId: "alex", programId: "chain:mama", tenths: 150, associationId: id }, now);
  assert.equal(r.rewardTenths, 5); // only the 50 own points are rewarded: 10 % of 5.0 = 0.5
  assert.equal(giftBalanceTenths(r.state, "alex", "chain:mama"), 0);
  const second = donatePoints(r.state, { userId: "alex", programId: "chain:mama", tenths: 50, associationId: id }, now);
  assert.equal(second.rewardTenths, 5);
  const all = donatePoints(s, { userId: "alex", programId: "chain:mama", tenths: 200, associationId: id }, now);
  assert.equal(all.rewardTenths, 10);
});
