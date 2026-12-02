// Demo data: every account starts with a different points profile, built from real
// delivered orders through the store transitions (so ledger, orders and dashboards agree).
//   Alex: mostly Mama points, some platform points (signed in by default)
//   Sam:  mostly independent-restaurant points, a few Mama points, has already used points
//   Léa:  Mama points that expire soon (try the reminder banner)
//   Social: Sam sent Alex 5 platform points; Alex and Sam each donated points to a charity.
//   Noa:  a few points on both programmes, phone not verified (cannot send points yet)
//   Max:  brand new, no points and phone not verified (try the first-order bonus)
import { dishes } from "../data.js";
import { createInitialState, placeOrder, finalizeOrder, verifyPhone, sendGift, donatePoints } from "./loyaltyStore.js";

const DAY = 86400000;

// [user, order number, restaurant, days ago, [[dish id, quantity, units paid with points], ...]]
const HISTORY = [
  ["alex", "DL-10412", "mama-centre", 34, [[5, 2], [10, 1], [4, 1]]],
  ["alex", "DL-10435", "mama-gare", 21, [[6, 2], [8, 1], [12, 2]]],
  ["alex", "DL-10441", "chez-paulette", 12, [[9, 2], [1, 1]]],
  ["alex", "DL-10458", "mama-gare", 13, [[5, 3], [6, 1]]],
  ["alex", "DL-10477", "mama-centre", 6, [[7, 3], [3, 1], [11, 2]]],
  ["alex", "DL-10490", "chez-paulette", 3, [[6, 1], [2, 1], [10, 1]]],

  ["sam", "DL-20101", "chez-paulette", 52, [[6, 3], [9, 2]]],
  ["sam", "DL-20118", "chez-paulette", 30, [[5, 2], [1, 2], [12, 2]]],
  ["sam", "DL-20150", "chez-paulette", 20, [[10, 1, 1], [5, 1]]],
  ["sam", "DL-20125", "chez-paulette", 15, [[8, 2], [6, 2], [10, 2]]],
  ["sam", "DL-20140", "mama-gare", 9, [[7, 1], [11, 1]]],
  ["sam", "DL-20139", "chez-paulette", 4, [[9, 3], [3, 2]]],

  ["lea", "DL-30101", "mama-centre", 345, [[5, 2], [6, 1]]],
  ["lea", "DL-30102", "mama-gare", 340, [[7, 2], [2, 2]]],
  ["lea", "DL-30110", "chez-paulette", 25, [[5, 2], [12, 1]]],
  ["lea", "DL-30111", "chez-paulette", 10, [[6, 1], [9, 1]]],

  ["sam", "DL-20160", "mama-centre", 18, [[6, 2], [5, 1]]],
  ["sam", "DL-20161", "mama-centre", 7, [[9, 2], [4, 1]]],

  ["noa", "DL-40101", "mama-gare", 16, [[7, 2], [11, 1]]],
  ["noa", "DL-40102", "chez-paulette", 9, [[8, 1], [2, 2]]],
];

// Past social activity, applied after the orders.
const GIFTS = [{ daysAgo: 8, fromUserId: "sam", toUserId: "alex", programId: "platform", tenths: 50, message: "For your next dessert at Paulette!" }];
const DONATIONS = [
  { daysAgo: 5, userId: "alex", programId: "chain:mama", tenths: 20, associationId: "table-ouverte" },
  { daysAgo: 2, userId: "sam", programId: "platform", tenths: 30, associationId: "petits-dej" },
];

const VERIFIED = ["alex", "sam", "lea"];

export function createDemoState(now = Date.now()) {
  let state = { ...createInitialState(), session: { userId: "alex" } };
  for (const userId of VERIFIED) state = verifyPhone(state, userId, now - 400 * DAY).state;
  const ordered = [...HISTORY].sort((a, b) => b[3] - a[3]);
  for (const [userId, orderNumber, restaurantId, daysAgo, lines] of ordered) {
    const ts = now - daysAgo * DAY;
    const cart = lines.map(([id, quantity, pointsQty = 0]) => ({ ...dishes.find((d) => d.id === id), quantity, pointsQty }));
    const placed = placeOrder(state, { orderNumber, userId, restaurantId, cart }, ts);
    if (placed.error) throw new Error(`Demo seed: ${orderNumber}: ${placed.error}`);
    state = finalizeOrder(placed.state, orderNumber, ts + 40 * 60000).state;
  }
  for (const { daysAgo, ...gift } of GIFTS) {
    const r = sendGift(state, gift, now - daysAgo * DAY);
    if (r.error) throw new Error(`Demo seed gift: ${r.error}`);
    state = r.state;
  }
  for (const { daysAgo, ...donation } of DONATIONS) {
    const r = donatePoints(state, donation, now - daysAgo * DAY);
    if (r.error) throw new Error(`Demo seed donation: ${r.error}`);
    state = r.state;
  }
  return state;
}
