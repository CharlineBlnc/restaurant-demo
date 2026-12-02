import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { LoyaltyContext } from "./loyaltyContext.js";
import { loadState, saveState, clearState } from "../utils/storage.js";
import { track } from "../utils/analytics.js";
import * as store from "../utils/loyaltyStore.js";
import { createDemoState } from "../utils/demoSeed.js";

const DAY_MS = 86400000;

// Holds the persisted loyalty state (ledger, orders, session, clock) and exposes actions.
// Every action runs a pure transition from loyaltyStore.js, then tracks its analytics events once.
export function LoyaltyProvider({ children }) {
  const [state, setState] = useState(() => {
    const loaded = loadState();
    return store.processExpirations(loaded, store.nowOf(loaded)).state;
  });
  const ref = useRef(state);

  useEffect(() => {
    ref.current = state;
    saveState(state);
  }, [state]);

  // Runs a transition on the latest state, then applies expiry (so balances are always up to date).
  const run = useCallback((fn) => {
    const now = store.nowOf(ref.current);
    const result = fn(ref.current, now);
    const expired = store.processExpirations(result.state, store.nowOf(result.state));
    ref.current = expired.state;
    setState(expired.state);
    [...(result.events ?? []), ...expired.events].forEach((e) => track(e.name, e.props));
    return result;
  }, []);

  const actions = useMemo(() => ({
    login: (userId) => run((s) => store.login(s, userId)),
    advanceDays: (days) => run((s) => store.advanceClock(s, days * DAY_MS)),
    placeOrder: (args) => run((s, now) => store.placeOrder(s, args, now)),
    finalizeOrder: (id) => run((s, now) => store.finalizeOrder(s, id, now)),
    cancelOrder: (id) => run((s, now) => store.cancelOrder(s, id, now)),
    refundOrder: (id, opts) => run((s, now) => store.refundOrder(s, id, opts, now)),
    adjustBalance: (args) => run((s, now) => store.adjustBalance(s, args, now)),
    verifyPhone: (userId) => run((s, now) => store.verifyPhone(s, userId, now)),
    setEnabled: (scope, value) => run((s, now) => store.setEnabled(s, scope, value, now)),
    sendGift: (args) => run((s, now) => store.sendGift(s, args, now)),
    donatePoints: (args) => run((s, now) => store.donatePoints(s, args, now)),
    reset: () => {
      clearState();
      const fresh = createDemoState();
      ref.current = fresh;
      setState(fresh);
    },
  }), [run]);

  const value = useMemo(() => {
    const now = store.nowOf(state);
    return {
      state,
      now,
      user: state.session.userId ? state.users[state.session.userId] : null,
      ...actions,
    };
    // `now` follows real time on each render; the memo refreshes whenever state changes.
  }, [state, actions]);

  return <LoyaltyContext.Provider value={value}>{children}</LoyaltyContext.Provider>;
}
