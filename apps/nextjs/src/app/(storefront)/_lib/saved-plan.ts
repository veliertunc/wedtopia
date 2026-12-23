"use client";

import { useSyncExternalStore } from "react";

import type { WeddingPlan } from "@acme/api/weddings/domain";
import { readWeddingPlan } from "@acme/api/weddings/domain";

let raw: string | null = null;
let plan: WeddingPlan | null = null;
function snapshot() {
  try {
    const stored = localStorage.getItem("wedtopia.plan.v1");
    if (stored !== raw) {
      raw = stored;
      plan = readWeddingPlan(JSON.parse(stored ?? "null"));
    }
  } catch {
    plan = null;
  }
  return plan;
}
function subscribe(listener: () => void) {
  window.addEventListener("storage", listener);
  return () => window.removeEventListener("storage", listener);
}
/** The wedding already being planned on this device, if there is one. */
export const useSavedPlan = () =>
  useSyncExternalStore(subscribe, snapshot, () => null);
