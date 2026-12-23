"use client";

import { useSyncExternalStore } from "react";

import type { CartItem } from "@acme/api/weddings/marketplace";
import { maxCartItems, readCart } from "@acme/api/weddings/marketplace";

// The cart lives on this device until checkout, so browsing needs no account.
const storageKey = "wedtopia.cart.v1";
const empty: CartItem[] = [];
const listeners = new Set<() => void>();
let raw: string | null = null;
let items: CartItem[] = empty;

function snapshot() {
  let stored: string | null = null;
  try {
    stored = localStorage.getItem(storageKey);
  } catch {
    return items;
  }
  if (stored !== raw) {
    raw = stored;
    try {
      items = readCart(JSON.parse(stored ?? "[]"));
    } catch {
      items = empty;
    }
  }
  return items;
}
function save(next: CartItem[]) {
  try {
    localStorage.setItem(storageKey, JSON.stringify(next));
  } catch {
    throw new Error("Allow device storage in your browser to use the cart.");
  }
  listeners.forEach((listener) => listener());
}
function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}
export const useCart = () =>
  useSyncExternalStore(subscribe, snapshot, () => empty);
const never = () => () => undefined;
/** False while rendering on the server, where the cart is not known yet. */
export const useCartReady = () =>
  useSyncExternalStore(
    never,
    () => true,
    () => false,
  );
export function addToCart(item: CartItem) {
  if (snapshot().length >= maxCartItems)
    throw new Error(`Your cart holds up to ${maxCartItems} items.`);
  save([...snapshot(), item]);
}
export function removeFromCart(keys: string[]) {
  save(snapshot().filter((item) => !keys.includes(item.key)));
}
