"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

import type { LiveBooking, LiveDeal } from "@acme/api/weddings/marketplace";
import type { DatabaseReadiness } from "@acme/api/weddings/readiness";
import { money, readWeddingPlan } from "@acme/api/weddings/domain";
import { committedTotal } from "@acme/api/weddings/marketplace";

import { authClient } from "~/auth/client";
import { AccountLinks } from "../account-links";
import { api } from "../api";
import SignInPanel from "../sign-in-panel";
import BookingCard from "./booking-card";
import DealCard from "./deal-card";

import "../weddings.css";
import "./marketplace.css";

export default function MarketplaceApp({
  discordEnabled,
}: {
  discordEnabled: boolean;
}) {
  const [bookings, setBookings] = useState<LiveBooking[]>([]);
  const [deals, setDeals] = useState<LiveDeal[]>([]);
  const [budget, setBudget] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [service, setService] = useState<DatabaseReadiness | null>(null);
  const { data: session } = authClient.useSession();
  async function checkService() {
    try {
      const response = await fetch("/api/weddings/readiness", {
        cache: "no-store",
        signal: AbortSignal.timeout(12000),
      });
      const result = (await response.json()) as Partial<DatabaseReadiness>;
      if (
        typeof result.ready !== "boolean" ||
        typeof result.message !== "string"
      )
        throw new Error("Unavailable");
      setService(result as DatabaseReadiness);
    } catch {
      setService({
        ready: false,
        state: "unavailable",
        message:
          "The rental service is temporarily unavailable. You can still plan with the inspiration collection.",
      });
    }
  }
  useEffect(() => {
    void checkService();
    try {
      const plan = readWeddingPlan(
        JSON.parse(localStorage.getItem("wedtopia.plan.v1") ?? "null"),
      );
      if (plan) setBudget(plan.budget);
    } catch {
      /* Without a readable plan no budget is shown. */
    }
  }, []);
  // Open the account as soon as someone is signed in.
  const userId = session?.user.id;
  useEffect(() => {
    if (userId) void account();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `account` only reads through the API
  }, [userId]);
  async function reload() {
    const [requests, negotiations] = await Promise.all([
      api<{ bookings: LiveBooking[] }>("bookings"),
      api<{ deals: LiveDeal[] }>("deals"),
    ]);
    setBookings(requests.bookings);
    setDeals(negotiations.deals);
  }
  async function account() {
    setBusy(true);
    setStatus("");
    try {
      await reload();
    } catch (error) {
      setStatus((error as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function mutate(path: string, body: unknown) {
    if (busy) return;
    setBusy(true);
    setStatus("");
    try {
      await api(path, body);
      setStatus(
        path === "deal-decision" ? "Deal updated." : "Request updated.",
      );
      await reload();
    } catch (error) {
      setStatus((error as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="wedtopia wm-page">
      <header className="w-header">
        <a className="w-logo" href="/weddings">
          wedtopia.
        </a>
        <nav aria-label="Main navigation">
          <Link href="/places">Places</Link>
          <Link href="/bands">Bands</Link>
          <Link href="/shops">Shops</Link>
          <Link href="/cart">Cart</Link>
          <a href="/weddings">Your wedding</a>
        </nav>
        <AccountLinks />
      </header>
      <section className="wm-intro">
        <span className="w-eyebrow w-green">THE PEOPLE BEHIND YOUR DAY</span>
        <h1>
          Beautiful details.
          <br />
          <em>Real connections.</em>
        </h1>
        <p>
          Rent your place, book a band, order bouquets and flowers, and agree a
          menu with cooking and pastry firms, all from the people who make it
          happen.
        </p>
        <small>
          Supplier-entered listings are not independently verified. Confirm all
          service and payment terms directly.
        </small>
      </section>
      <div className="wm-content">
        <SignInPanel
          discordEnabled={discordEnabled}
          callbackURL="/weddings/marketplace"
          onChange={() => {
            setBookings([]);
            setDeals([]);
            setStatus("");
          }}
        />
        {service && !service.ready && (
          <aside className="wm-status" role="status">
            <p>{service.message}</p>
            <div className="w-modal-actions">
              <button
                className="w-button w-outline"
                onClick={() => void checkService()}
              >
                Try live service again
              </button>
              <a className="w-link" href="/weddings">
                Continue with inspiration →
              </a>
            </div>
          </aside>
        )}
        {status && (
          <p className="wm-status" role="status">
            {status}
          </p>
        )}
        <section>
          <h2>Your day, taking shape.</h2>
          <p>
            Pending requests do not hold stock. Confirmed bookings and agreed
            deals cannot be cancelled here. Once a booking or deal is agreed,
            the supplier can see your email address.
          </p>
          <div className="wm-summary">
            <span>
              Committed{" "}
              <strong>{money(committedTotal(bookings, deals))}</strong>
            </span>
            {budget !== null && (
              <span>
                Left of your {money(budget)} budget{" "}
                <strong>
                  {money(budget - committedTotal(bookings, deals))}
                </strong>
              </span>
            )}
          </div>
          <button
            className="w-button w-outline"
            disabled={busy}
            onClick={() => void account()}
          >
            Refresh my requests
          </button>
          <h3>Catering &amp; pastry deals</h3>
          {!deals.length && <p>No negotiations yet.</p>}
          {deals.map((deal) => (
            <DealCard
              // A new revision means new terms, so start with an empty reply form.
              key={`${deal.id}:${deal.revision}`}
              deal={deal}
              actor="couple"
              busy={busy}
              onDecide={(decision) => void mutate("deal-decision", decision)}
            />
          ))}
          <h3>Rentals &amp; flower orders</h3>
          {!bookings.length && <p>No requests yet.</p>}
          {bookings.map((booking) => (
            <BookingCard
              key={booking.id}
              booking={booking}
              actor="renter"
              busy={busy}
              onDecide={(decision) =>
                void mutate("booking-decision", {
                  id: booking.id,
                  decision,
                })
              }
            />
          ))}
        </section>
      </div>
      <footer className="w-footer">
        <a className="w-logo" href="/weddings">
          wedtopia.
        </a>
        <p>
          Own a business? <Link href="/register">Register it</Link> or{" "}
          <Link href="/dashboard">open your dashboard</Link>.
        </p>
      </footer>
    </main>
  );
}
