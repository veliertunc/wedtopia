"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

import type { LiveBooking, LiveDeal } from "@acme/api/weddings/marketplace";
import type { DatabaseReadiness } from "@acme/api/weddings/readiness";
import { money, readWeddingPlan } from "@acme/api/weddings/domain";
import { committedTotal } from "@acme/api/weddings/marketplace";
import { cn } from "@acme/ui";

import * as ui from "~/app/_components/ui";
import { authClient } from "~/auth/client";
import { AccountLinks } from "../account-links";
import { api } from "../api";
import SignInPanel from "../sign-in-panel";
import BookingCard from "./booking-card";
import DealCard from "./deal-card";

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
    <main className={ui.site}>
      <header className={ui.header}>
        <a className={ui.logo} href="/weddings">
          wedtopia.
        </a>
        <nav className={ui.nav} aria-label="Main navigation">
          <Link className={ui.navLink} href="/places">
            Places
          </Link>
          <Link className={ui.navLink} href="/bands">
            Bands
          </Link>
          <Link className={ui.navLink} href="/shops">
            Shops
          </Link>
          <Link className={ui.navLink} href="/cart">
            Cart
          </Link>
          <a className={ui.navLink} href="/weddings">
            Your wedding
          </a>
        </nav>
        <AccountLinks />
      </header>
      <section className="bg-sage border-y border-[#e0e5d7] px-[max(5%,calc((100%-1140px)/2))] py-[55px] max-[900px]:px-[6%] max-[900px]:py-10 max-[550px]:px-[25px] max-[550px]:py-[35px]">
        <span className={ui.eyebrow}>THE PEOPLE BEHIND YOUR DAY</span>
        <h1 className="font-display my-5 text-[56px]/[1.1] tracking-[-1.5px] max-[550px]:text-[43px]">
          Beautiful details.
          <br />
          <em>Real connections.</em>
        </h1>
        <p className="max-w-[580px] leading-[1.9] text-[#6f7e61]">
          Rent your place, book a band, order bouquets and flowers, and agree a
          menu with cooking and pastry firms, all from the people who make it
          happen.
        </p>
        <small className="mt-5 block text-[12px] text-[#86917b]">
          Supplier-entered listings are not independently verified. Confirm all
          service and payment terms directly.
        </small>
      </section>
      <div className={ui.main}>
        <SignInPanel
          discordEnabled={discordEnabled}
          callbackURL="/weddings/marketplace"
          className="mt-0 border-t-0"
          onChange={() => {
            setBookings([]);
            setDeals([]);
            setStatus("");
          }}
        />
        {service && !service.ready && (
          <aside className={ui.status} role="status">
            <p>{service.message}</p>
            <div className={ui.actions}>
              <button
                className={ui.outlineButton}
                onClick={() => void checkService()}
              >
                Try live service again
              </button>
              <a className={ui.textLink} href="/weddings">
                Continue with inspiration →
              </a>
            </div>
          </aside>
        )}
        {status && (
          <p className={ui.status} role="status">
            {status}
          </p>
        )}
        <section>
          <h2 className="font-display my-3.5 text-[38px]/[1.15] tracking-[-0.9px]">
            Your day, taking shape.
          </h2>
          <p className="text-soft leading-[1.9]">
            Pending requests do not hold stock. Confirmed bookings and agreed
            deals cannot be cancelled here. Once a booking or deal is agreed,
            the supplier can see your email address.
          </p>
          <div className="bg-sage shadow-card my-5 flex flex-wrap gap-x-[35px] gap-y-2 rounded-[7px] px-[25px] py-5">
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
            className={ui.outlineButton}
            disabled={busy}
            onClick={() => void account()}
          >
            Refresh my requests
          </button>
          <h3 className={ui.subtitle}>Catering &amp; pastry deals</h3>
          {!deals.length && (
            <p className="text-soft leading-[1.9]">No negotiations yet.</p>
          )}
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
          <h3 className={ui.subtitle}>Rentals &amp; flower orders</h3>
          {!bookings.length && (
            <p className="text-soft leading-[1.9]">No requests yet.</p>
          )}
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
      <footer className={cn(ui.footer, "mx-auto my-0")}>
        <a
          className={cn(ui.logo, "text-[28px] max-[760px]:text-[28px]")}
          href="/weddings"
        >
          wedtopia.
        </a>
        <p className={ui.footerText}>
          Own a business?{" "}
          <Link className="underline" href="/register">
            Register it
          </Link>{" "}
          or{" "}
          <Link className="underline" href="/dashboard">
            open your dashboard
          </Link>
          .
        </p>
      </footer>
    </main>
  );
}
