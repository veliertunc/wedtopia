"use client";

import { useState } from "react";

import type {
  DealAction,
  DealActor,
  LiveDeal,
} from "@acme/api/weddings/marketplace";
import { money } from "@acme/api/weddings/domain";
import { allowedDealActions, dealLabels } from "@acme/api/weddings/marketplace";
import { cn } from "@acme/ui";

import * as ui from "~/app/_components/ui";

export interface DealDecision {
  id: string;
  revision: number;
  action: DealAction;
  amount?: number;
  message: string;
}
const verbs = {
  request: "asked for an offer",
  offer: "offered",
  counter: "suggested",
  accept: "accepted",
  decline: "declined",
  cancel: "cancelled",
} as const;

export default function DealCard({
  deal,
  actor,
  busy,
  onDecide,
}: {
  deal: LiveDeal;
  actor: DealActor;
  busy: boolean;
  onDecide: (decision: DealDecision) => void;
}) {
  const [amount, setAmount] = useState("");
  const [message, setMessage] = useState("");
  const allowed = allowedDealActions(deal.status, actor);
  const propose = allowed.find((a) => a === "offer" || a === "counter");
  const decide = (action: DealAction, total?: number) =>
    onDecide({
      id: deal.id,
      revision: deal.revision,
      action,
      amount: total,
      message,
    });
  const who = (side: DealActor) =>
    side === actor
      ? "You"
      : side === "supplier"
        ? deal.businessName
        : (deal.customer?.name ?? "The couple");
  return (
    <article className={ui.request}>
      <span className={ui.eyebrow}>{dealLabels[deal.status]}</span>
      <h3 className={ui.requestTitle}>{deal.title}</h3>
      <p className={ui.requestText}>
        {actor === "couple"
          ? `${deal.businessName} · ${deal.contact}`
          : [deal.customer?.name, deal.customer?.email]
              .filter(Boolean)
              .join(" · ")}{" "}
        · {deal.day} · {deal.guests} guests
      </p>
      {deal.amount !== null && (
        <strong>
          {money(deal.amount)}{" "}
          {deal.status === "accepted" ? "agreed total" : "latest proposal"}
        </strong>
      )}
      <ol
        className="my-[15px] border-l-2 border-[#d8e0cb] pl-4"
        aria-label="Negotiation history"
      >
        {deal.events.map((event) => (
          <li className="my-2.5" key={event.id}>
            <strong className="font-medium">
              {who(event.actor)} {verbs[event.action]}
              {event.amount !== null &&
                ["offer", "counter", "accept"].includes(event.action) &&
                ` ${money(event.amount)}`}
            </strong>
            {event.message && (
              <p
                className={cn(
                  ui.requestText,
                  "wrap-anywhere whitespace-pre-wrap",
                )}
              >
                {event.message}
              </p>
            )}
          </li>
        ))}
      </ol>
      {allowed.length > 0 && (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            if (propose) decide(propose, Number(amount));
          }}
        >
          {propose && (
            <div className={ui.fields}>
              <label className={ui.field}>
                {propose === "offer"
                  ? "Your total price · TRY"
                  : "Suggest a different total · TRY"}
                <input
                  className={ui.input}
                  type="number"
                  required
                  min={1}
                  max={2000000000}
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                />
              </label>
              <label className={ui.field}>
                {propose === "offer"
                  ? "What is included, and your terms"
                  : "Message"}
                <textarea
                  className={ui.textarea}
                  maxLength={2000}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                />
              </label>
            </div>
          )}
          <div className={ui.actions}>
            {allowed.includes("accept") && (
              <button
                className={ui.darkButton}
                type="button"
                disabled={busy}
                onClick={() => decide("accept")}
              >
                Accept {money(deal.amount ?? 0)}
              </button>
            )}
            {propose && (
              <button
                className={
                  allowed.includes("accept") ? ui.outlineButton : ui.darkButton
                }
                disabled={busy}
              >
                {propose === "counter"
                  ? "Send counter-offer"
                  : deal.status === "offered"
                    ? "Replace offer"
                    : "Send offer"}
              </button>
            )}
            {allowed.includes("decline") && (
              <button
                className={ui.outlineButton}
                type="button"
                disabled={busy}
                onClick={() => decide("decline")}
              >
                Decline
              </button>
            )}
            {allowed.includes("cancel") && (
              <button
                className={ui.outlineButton}
                type="button"
                disabled={busy}
                onClick={() => decide("cancel")}
              >
                Cancel request
              </button>
            )}
          </div>
        </form>
      )}
      {deal.status === "accepted" && (
        <p className={ui.requestText}>
          Both sides agreed to this total. Arrange the contract and payment
          directly; Wedtopia does not collect payments.
        </p>
      )}
    </article>
  );
}
