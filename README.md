# 🍕 Restaurant Demo

A Deliveroo-style restaurant ordering app built with React + Vite.

## Features

- Browse menu items and add to cart
- Multi-step payment flow
- Deliveroo brand identity
- Loyalty programme (points), see below

## Loyalty programme

Implements the MVP of `spec-programme-fidelite.md` as a front-end-only demo (no backend: everything is stored in the browser's localStorage).

- **Earn**: 10 % of the items paid in euros (after promo, excluding tax), credited only when an order is marked as delivered. 1 point = €1. Daily cap: 100 points per programme.
- **Programmes**: one balance per chain (Mama) and one shared balance for opted-in independent restaurants. Points never cross programmes.
- **Spend**: pay any menu item with points (rounded up to 0.1 point), no partial payment, not combinable with a promo code (try `WELCOME10`). Items paid in points earn nothing.
- **Life cycle**: cancel before delivery releases points; a refund withdraws earned points and returns spent ones (balance can go negative); balances expire after 12 months without earning or spending.
- **First-order bonus**: 2 points, once per verified phone number.
- **Social** (`#/share`): send points to a friend (same programme; limits: 50 pts/day, 20 pts per friend per week, 100 pts received per week, verified phone, received points givable after 7 days) or donate them to a charity (5 points = 1 meal; cost shared 50/50 between the platform and the programme owner). As a thank-you, the donor gets 10 % of the donated points back as platform points (platform-funded). The associations are fictional.
- **Demo profiles**: Alex (mostly Mama points), Sam (mostly independents), Léa (points about to expire), Noa (no points).
- **Back-office**: read-only restaurant dashboard (`#/merchant`), support adjustments with a mandatory reason and a kill switch (`#/support`).
- **Demo bar** (page footer): switch account, travel in time (to see expiry and the 30/7-day reminders, shown in-app instead of push/e-mail) and reset data.

Money is handled in integer cents and points in tenths of a point to avoid rounding errors. Business rules live in `src/utils/loyalty.js` and `src/utils/loyaltyStore.js` and are covered by `npm test`.

## Getting Started

```bash
npm install
npm run dev
```

## Tech Stack

- React 19
- Vite
- GitHub Actions (Claude PR review)
