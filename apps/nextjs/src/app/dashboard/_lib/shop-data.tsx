"use client";

import { createContext, useContext, useEffect, useState } from "react";

import type { ShopDashboard } from "@acme/api/weddings/marketplace";

import { api } from "../../weddings/api";
import { businessWords } from "./business";

interface ShopState {
  data: ShopDashboard | null;
  busy: boolean;
  status: string;
  clearStatus: () => void;
  reload: () => Promise<void>;
  /** Saves a change, then refreshes. Resolves to false when it was refused. */
  save: (path: string, body: unknown, done: string) => Promise<boolean>;
  /** The same for several steps; the task returns the message to show. */
  run: (task: () => Promise<string>) => Promise<boolean>;
}
const ShopContext = createContext<ShopState | null>(null);

export function ShopProvider({ children }: { children: React.ReactNode }) {
  const [data, setData] = useState<ShopDashboard | null>(null);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");

  useEffect(() => {
    let current = true;
    api<ShopDashboard>("supplier")
      .then((result) => current && setData(result))
      .catch((error: Error) => current && setStatus(error.message));
    return () => {
      current = false;
    };
  }, []);
  const clearStatus = () => setStatus("");
  async function reload() {
    setStatus("");
    try {
      setData(await api<ShopDashboard>("supplier"));
    } catch (error) {
      setStatus((error as Error).message);
    }
  }
  async function run(task: () => Promise<string>) {
    if (busy) return false;
    setBusy(true);
    setStatus("");
    let done: string;
    try {
      done = await task();
      setStatus(done);
    } catch (error) {
      setStatus((error as Error).message);
      setBusy(false);
      return false;
    }
    try {
      setData(await api<ShopDashboard>("supplier"));
    } catch {
      setStatus(`${done} Reload the page to see the change.`);
    } finally {
      setBusy(false);
    }
    return true;
  }
  const save = (path: string, body: unknown, done: string) =>
    run(async () => {
      await api(path, body);
      return done;
    });
  return (
    <ShopContext value={{ data, busy, status, clearStatus, reload, save, run }}>
      {children}
    </ShopContext>
  );
}
export function useShopState() {
  const state = useContext(ShopContext);
  if (!state) throw new Error("Use this inside the shop dashboard.");
  return state;
}
/** For dashboard pages, which only render once the shop has loaded. */
export function useShop() {
  const { data, ...state } = useShopState();
  const shop = data?.shops[0];
  if (!data || !shop) throw new Error("The shop has not loaded yet.");
  return { ...state, data, shop, words: businessWords[shop.kind] };
}
