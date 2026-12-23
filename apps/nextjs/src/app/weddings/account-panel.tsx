"use client";

import { useState } from "react";

import type { WeddingPlan } from "@acme/api/weddings/domain";
import type {
  AvailabilityRequest,
  SavedPlan,
} from "@acme/api/weddings/saved-plans";
import { money, readWeddingPlan } from "@acme/api/weddings/domain";
import { cn } from "@acme/ui";

import * as ui from "~/app/_components/ui";
import { authClient } from "~/auth/client";
import SignInPanel from "./sign-in-panel";

export default function AccountPanel({
  onOpen,
  discordEnabled,
}: {
  discordEnabled: boolean;
  onOpen: (plan: WeddingPlan, id: string) => void;
}) {
  const [plans, setPlans] = useState<SavedPlan[]>([]);
  const [requests, setRequests] = useState<AvailabilityRequest[]>([]);
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const { data: session } = authClient.useSession();
  async function load() {
    setBusy(true);
    setStatus("");
    try {
      const results = await Promise.all([
        fetch("/api/weddings/plans"),
        fetch("/api/weddings/requests"),
      ]);
      const [saved, history] = (await Promise.all(
        results.map((r) => r.json()),
      )) as [
        { plans?: SavedPlan[]; error?: string },
        { requests?: AvailabilityRequest[]; error?: string },
      ];
      if (!results[0]!.ok)
        throw new Error(saved.error ?? "Could not load your plans.");
      if (!results[1]!.ok)
        throw new Error(history.error ?? "Could not load your requests.");
      setPlans(saved.plans ?? []);
      setRequests(history.requests ?? []);
      setLoaded(true);
    } catch (error) {
      setStatus((error as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section
      className="border-line mt-[30px] border-t pt-5"
      aria-label="Wedding account"
    >
      <div className="flex items-center justify-between gap-[15px] max-[500px]:block">
        <h3 className={ui.dialogSubtitle}>Your saved celebrations</h3>
        <button
          className={ui.textLink}
          disabled={busy}
          onClick={() => void load()}
        >
          {busy
            ? "Opening…"
            : loaded
              ? "Refresh account"
              : "Open account plans"}
        </button>
      </div>
      <p className="text-soft my-2.5 text-[11px] leading-[1.8]">
        {session
          ? "Choose a saved celebration to continue on this device."
          : "Sign in to reopen your saved plans and see availability requests. Your current draft stays on this device."}
      </p>
      <SignInPanel
        compact
        discordEnabled={discordEnabled}
        callbackURL="/weddings"
        onChange={() => {
          setPlans([]);
          setRequests([]);
          setLoaded(false);
        }}
      />
      {status && (
        <p className="text-soft my-2.5 text-[11px] leading-[1.8]" role="status">
          {status}
        </p>
      )}
      {loaded && !plans.length && (
        <p className="text-soft my-2.5 text-[11px] leading-[1.8]">
          No account plans yet. Save your current wedding to start.
        </p>
      )}
      {plans.map((saved) => (
        <article
          className="border-line flex items-center justify-between gap-4 border-b py-4 max-[500px]:flex-col max-[500px]:items-start max-[500px]:gap-2"
          key={saved.id}
        >
          <div>
            <strong className="text-[13px] font-medium">
              {saved.data.names}
            </strong>
            <small className="text-soft mt-[5px] block text-[10px]">
              {saved.data.city} · {saved.data.date} · {saved.data.guests} guests
            </small>
          </div>
          <button
            className={cn(
              ui.smallOutlineButton,
              "px-[13px] py-2.5 text-[10px] whitespace-normal",
            )}
            onClick={() => {
              const plan = readWeddingPlan(saved.data);
              if (!plan) {
                setStatus(
                  "This plan contains invalid or outdated rental data and could not be opened.",
                );
                return;
              }
              onOpen(plan, saved.id);
              setStatus(
                "Saved wedding opened. Future saves will update this celebration.",
              );
            }}
          >
            Continue this wedding
          </button>
        </article>
      ))}
      {loaded && (
        <>
          <h3 className={ui.dialogSubtitle}>Availability requests</h3>
          <p className="text-soft my-2.5 text-[11px] leading-[1.8]">
            Sample requests are planning records, not confirmed reservations.
          </p>
          {!requests.length && (
            <p className="text-soft my-2.5 text-[11px] leading-[1.8]">
              No availability requests yet.
            </p>
          )}
          {requests.map((request) => (
            <article
              className="border-line flex items-center justify-between gap-4 border-b py-4 max-[500px]:flex-col max-[500px]:items-start max-[500px]:gap-2"
              key={request.id}
            >
              <div>
                <strong className="text-[13px] font-medium">
                  {request.plan.names}
                </strong>
                <small className="text-soft mt-[5px] block text-[10px]">
                  {request.plan.date} · {money(request.total)} ·{" "}
                  {request.id.slice(0, 8)}
                </small>
                <small className="text-soft mt-[5px] block text-[10px]">
                  {request.status === "pending_supplier_confirmation"
                    ? "Awaiting supplier confirmation"
                    : request.status}
                </small>
              </div>
            </article>
          ))}
        </>
      )}
    </section>
  );
}
