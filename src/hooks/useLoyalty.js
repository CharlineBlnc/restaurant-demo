import { useContext } from "react";
import { LoyaltyContext } from "./loyaltyContext.js";

export function useLoyalty() {
  const ctx = useContext(LoyaltyContext);
  if (!ctx) throw new Error("useLoyalty must be used inside <LoyaltyProvider>");
  return ctx;
}
