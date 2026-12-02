import { test } from "node:test";
import assert from "node:assert/strict";
import { earnTenths, rewardCostTenths, applyDailyCap, fundingSplit, withdrawalOnRefund,
  canPayWithPoints, expiryTimestamp, formatPoints, programFor, expiryReminderStage, dayKey } from "./loyalty.js";
import { computeTotals } from "./pricing.js";
import { addToCart, removeFromCart, setPointsQty, clearPoints } from "./cartQuantity.js";

const mama = { id: "mama-centre", chainId: "mama", chainName: "Mama" };
const indep = { id: "p", chainId: null, loyaltyOptIn: true };
const optedOut = { id: "z", chainId: null, loyaltyOptIn: false };

// AC-1.x: earning
test("AC-1.1 promo reduces the earning base: 25 € - 5 € promo -> 2.0 points", () => {
  assert.equal(earnTenths(2000), 20);
});
test("AC-1.2 23.40 € -> 2.3 points (rounded down)", () => assert.equal(earnTenths(2340), 23));
test("AC-1.7 22.50 € paid in euros -> 2.2 points", () => assert.equal(earnTenths(2250), 22));
test("AC-1.7b nothing paid in euros -> no point", () => assert.equal(earnTenths(0), 0));
test("AC-1.3 delivery and tip are not in the cart totals", () => {
  const cart = [{ id: 1, price: 30, quantity: 1 }];
  assert.equal(earnTenths(computeTotals(cart).eligibleCents), 30);
});
test("AC-1.4 daily cap (100 points): 99.5 earned + 3.0 -> 0.5 credited, 2.5 lost", () => {
  assert.deepEqual(applyDailyCap(995, 30), { credited: 5, lost: 25 });
});
test("cap: below the limit nothing is lost", () => {
  assert.deepEqual(applyDailyCap(0, 30), { credited: 30, lost: 0 });
});

// AC-3.x: spending
test("AC-3.3 7.55 € item costs 7.6 points (rounded up)", () => assert.equal(rewardCostTenths(755), 76));
test("AC-3.1 7.50 € item costs 7.5 points", () => assert.equal(rewardCostTenths(750), 75));
test("AC-3.1/3.2 availability and missing points message", () => {
  assert.equal(canPayWithPoints({ loggedIn: true, programEnabled: true, hasPromo: false, availableTenths: 80, costTenths: 75 }).status, "available");
  const r = canPayWithPoints({ loggedIn: true, programEnabled: true, hasPromo: false, availableTenths: 70, costTenths: 75 });
  assert.equal(r.status, "disabled");
  assert.equal(r.message, "You are missing 0.5 points");
});
test("AC-3.4 a promo code makes points unavailable", () => {
  assert.equal(canPayWithPoints({ loggedIn: true, programEnabled: true, hasPromo: true, availableTenths: 999, costTenths: 75 }).status, "unavailable");
});
test("decision table: guest and switched-off programme hide the option; negative balance disables it", () => {
  assert.equal(canPayWithPoints({ loggedIn: false, programEnabled: true, hasPromo: false, availableTenths: 999, costTenths: 75 }).status, "hidden");
  assert.equal(canPayWithPoints({ loggedIn: true, programEnabled: false, hasPromo: false, availableTenths: 999, costTenths: 75 }).status, "hidden");
  assert.equal(canPayWithPoints({ loggedIn: true, programEnabled: true, hasPromo: false, availableTenths: -13, costTenths: 75 }).status, "disabled");
});
test("AC-3.6 8.00 € reward, 50/50 funding", () => {
  assert.deepEqual(fundingSplit(800), { platformCents: 400, restaurantCents: 400 });
});
test("AC-3.5/MR-8 programme follows the restaurant", () => {
  assert.equal(programFor(mama).id, "chain:mama");
  assert.equal(programFor(indep).id, "platform");
  assert.equal(programFor(optedOut), null);
});

// AC-4.x: refunds
test("AC-4.2 full refund withdraws 2.3 points", () => assert.equal(withdrawalOnRefund(23, 2340, 2340), 23));
test("AC-4.4 40 € order refunded 10 € -> 1.0 point withdrawn", () => assert.equal(withdrawalOnRefund(40, 1000, 4000), 10));
test("partial refund never withdraws more than earned", () => assert.equal(withdrawalOnRefund(5, 9999, 100), 5));

// AC-5.x: expiry
test("AC-5.1 last movement 01/03/2027 -> expires 01/03/2028", () => {
  const last = Date.UTC(2027, 2, 1);
  assert.equal(expiryTimestamp(last, [], last), Date.UTC(2028, 2, 1));
});
test("AC-5.2 gain on 15/02/2028 -> expires 15/02/2029", () => {
  const last = Date.UTC(2028, 1, 15);
  assert.equal(expiryTimestamp(last, [], last), Date.UTC(2029, 1, 15));
});
test("MR-27 time while the programme is off is not counted", () => {
  const last = Date.UTC(2027, 0, 1);
  const freezes = [{ from: Date.UTC(2027, 5, 1), to: Date.UTC(2027, 5, 11) }];
  assert.equal(expiryTimestamp(last, freezes, Date.UTC(2027, 11, 1)), Date.UTC(2028, 0, 1) + 10 * 86400000);
});
test("MR-23 reminder stages at 30 and 7 days", () => {
  assert.equal(expiryReminderStage(45), null);
  assert.equal(expiryReminderStage(30), 30);
  assert.equal(expiryReminderStage(8), 30);
  assert.equal(expiryReminderStage(7), 7);
});

test("formatting and day key (Europe/Paris)", () => {
  assert.equal(formatPoints(-13), "-1.3");
  assert.equal(formatPoints(75), "7.5");
  assert.equal(dayKey(Date.UTC(2026, 11, 1, 23, 30)), "2026-12-02");
});

// Pricing and cart
test("totals: points items are free, promo applies to euro items, tax on the rest", () => {
  const cart = [{ id: 10, price: 7.5, quantity: 1, pointsQty: 1 }, { id: 5, price: 14, quantity: 1 }];
  const t = computeTotals(cart);
  assert.equal(t.pointsValueCents, 750);
  assert.equal(t.eligibleCents, 1400);
  assert.equal(t.totalCents, 1680);
  assert.equal(computeTotals(cart, 10).discountCents, 140);
});
test("AC-1.1 totals: 25 € items minus 5 € promo -> 20 € eligible", () => {
  assert.equal(computeTotals([{ id: 1, price: 25, quantity: 1 }], 20).eligibleCents, 2000);
});
test("cart: remove keeps the other lines, points quantity is clamped", () => {
  const dish = { id: 1, price: 5 };
  const other = { id: 2, price: 6 };
  let cart = addToCart(addToCart([], dish), other);
  assert.deepEqual(removeFromCart(cart, 1).map((i) => i.id), [2]);
  cart = setPointsQty(addToCart(cart, dish), 1, 5);
  assert.equal(cart[0].pointsQty, 2);
  assert.equal(clearPoints(cart)[0].pointsQty, 0);
  assert.equal(addToCart([], dish, { withPoints: true })[0].pointsQty, 1);
});

import { changeQuantity } from "./cartQuantity.js";

test("cart +/-: quantity changes, line disappears at 0, points units never exceed the quantity", () => {
  const dish = { id: 1, price: 5 };
  let cart = addToCart(addToCart(addToCart([], dish, { withPoints: true }), dish), dish);
  assert.deepEqual([cart[0].quantity, cart[0].pointsQty], [3, 1]);
  cart = changeQuantity(cart, 1, 1);
  assert.equal(cart[0].quantity, 4);
  cart = setPointsQty(cart, 1, 3);
  cart = changeQuantity(cart, 1, -3);
  assert.deepEqual([cart[0].quantity, cart[0].pointsQty], [1, 1]);
  assert.deepEqual(changeQuantity(cart, 1, -1), []);
});
