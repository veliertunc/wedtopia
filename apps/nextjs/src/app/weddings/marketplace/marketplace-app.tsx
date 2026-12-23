"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

import type {
  LiveBooking,
  LiveDeal,
  LiveRental,
  Shop,
} from "@acme/api/weddings/marketplace";
import type { DatabaseReadiness } from "@acme/api/weddings/readiness";
import { money, readWeddingPlan } from "@acme/api/weddings/domain";
import {
  bookingLabels,
  committedTotal,
  liveCategories,
  priceUnit,
  stockUnit,
} from "@acme/api/weddings/marketplace";

import type { DealDecision } from "./deal-card";
import { authClient } from "~/auth/client";
import SignInPanel from "../sign-in-panel";
import DealCard from "./deal-card";
import ShopForm from "./shop-form";

import "../weddings.css";
import "./marketplace.css";

async function api<T>(path: string, body?: unknown): Promise<T> {
  const response = await fetch(`/api/weddings/${path}`, {
    method: body ? "POST" : "GET",
    headers: { "Content-Type": "application/json" },
    ...(body ? { body: JSON.stringify(body) } : {}),
    signal: AbortSignal.timeout(30000),
  });
  const result = (await response.json()) as T & {
    error?: string;
    details?: string[];
  };
  if (!response.ok)
    throw new Error(result.details?.[0] ?? result.error ?? "Please try again.");
  return result;
}
interface SupplierData {
  shops: Shop[];
  listings: LiveRental[];
  bookings: LiveBooking[];
  deals: LiveDeal[];
}
const tabs = ["My requests", "Supplier studio"] as const;
export default function MarketplaceApp({
  discordEnabled,
}: {
  discordEnabled: boolean;
}) {
  const [tab, setTab] = useState<(typeof tabs)[number]>("My requests");
  const [shops, setShops] = useState<Shop[]>([]);
  const [owned, setOwned] = useState<LiveRental[]>([]);
  const [bookings, setBookings] = useState<LiveBooking[]>([]);
  const [incoming, setIncoming] = useState<LiveBooking[]>([]);
  const [deals, setDeals] = useState<LiveDeal[]>([]);
  const [incomingDeals, setIncomingDeals] = useState<LiveDeal[]>([]);
  const [budget, setBudget] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [service, setService] = useState<DatabaseReadiness | null>(null);
  const [draft, setDraft] = useState({
    title: "",
    businessName: "",
    contact: "",
    category: "Venues",
    city: "Istanbul",
    description: "",
    price: 10000,
    stock: 1,
    capacity: 150,
  });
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
    if (userId) void account(tab === "Supplier studio");
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `account` only reads through the API
  }, [userId, tab]);
  async function reload(supplier: boolean) {
    if (supplier) {
      const result = await api<SupplierData>("supplier");
      setShops(result.shops);
      setOwned(result.listings);
      setIncoming(result.bookings);
      setIncomingDeals(result.deals);
    } else {
      const [requests, negotiations] = await Promise.all([
        api<{ bookings: LiveBooking[] }>("bookings"),
        api<{ deals: LiveDeal[] }>("deals"),
      ]);
      setBookings(requests.bookings);
      setDeals(negotiations.deals);
    }
  }
  async function account(supplier: boolean) {
    setBusy(true);
    setStatus("");
    try {
      await reload(supplier);
    } catch (error) {
      setStatus((error as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function mutate(path: string, body: unknown, supplier = false) {
    if (busy) return;
    setBusy(true);
    setStatus("");
    try {
      await api(path, body);
      setStatus(
        path === "listing"
          ? "Listing saved."
          : path === "shop-profile"
            ? "Shop saved."
            : path === "deal-decision"
              ? "Deal updated."
              : "Request updated.",
      );
      await reload(supplier);
    } catch (error) {
      setStatus((error as Error).message);
    } finally {
      setBusy(false);
    }
  }
  function dealCard(deal: LiveDeal, supplier = false) {
    return (
      <DealCard
        // A new revision means new terms, so start with an empty reply form.
        key={`${deal.id}:${deal.revision}`}
        deal={deal}
        actor={supplier ? "supplier" : "couple"}
        busy={busy}
        onDecide={(decision: DealDecision) =>
          void mutate("deal-decision", decision, supplier)
        }
      />
    );
  }
  function bookingCard(booking: LiveBooking, supplier = false) {
    return (
      <article className="wm-request" key={booking.id}>
        <div>
          <span className="w-eyebrow w-green">
            {bookingLabels[booking.status]}
          </span>
          <h3>{booking.title}</h3>
          <p>
            {supplier
              ? [booking.customer?.name, booking.customer?.email]
                  .filter(Boolean)
                  .join(" · ")
              : `${booking.businessName} · ${booking.contact}`}{" "}
            · {booking.day} · {booking.quantity}{" "}
            {booking.deliveryAddress ? "item" : "unit"}
            {booking.quantity === 1 ? "" : "s"}
          </p>
          {booking.deliveryAddress && (
            <p>
              Deliver by {booking.deliveryTime} to {booking.deliveryAddress}
            </p>
          )}
          <strong>{money(booking.total)}</strong>
          <small>Request {booking.id.slice(0, 8)} · no online payment</small>
          {booking.note && <p className="wm-note">{booking.note}</p>}
        </div>
        {booking.status === "pending" && (
          <div className="w-modal-actions">
            {supplier ? (
              <>
                <button
                  className="w-button w-dark"
                  disabled={busy}
                  onClick={() =>
                    void mutate(
                      "booking-decision",
                      { id: booking.id, decision: "confirmed" },
                      true,
                    )
                  }
                >
                  Confirm stock
                </button>
                <button
                  className="w-button w-outline"
                  disabled={busy}
                  onClick={() =>
                    void mutate(
                      "booking-decision",
                      { id: booking.id, decision: "declined" },
                      true,
                    )
                  }
                >
                  Decline
                </button>
              </>
            ) : (
              <button
                className="w-button w-outline"
                disabled={busy}
                onClick={() =>
                  void mutate("booking-decision", {
                    id: booking.id,
                    decision: "cancelled",
                  })
                }
              >
                Cancel pending request
              </button>
            )}
          </div>
        )}
        {booking.status === "confirmed" && (
          <p>
            Confirmed for this date. Arrange handover, payment and cancellation
            terms directly before proceeding.
          </p>
        )}
      </article>
    );
  }
  return (
    <main className="wedtopia wm-page">
      <header className="w-header">
        <a className="w-logo" href="/weddings">
          wedtopia.
        </a>
        <nav aria-label="Main navigation">
          <Link href="/places">Places</Link>
          <Link href="/shops">Shops</Link>
          <Link href="/cart">Cart</Link>
          <a href="/weddings">Your wedding</a>
        </nav>
      </header>
      <section className="wm-intro">
        <span className="w-eyebrow w-green">THE PEOPLE BEHIND YOUR DAY</span>
        <h1>
          Beautiful details.
          <br />
          <em>Real connections.</em>
        </h1>
        <p>
          Rent your place, order bouquets and flowers, and agree a menu with
          cooking and pastry firms, all from the people who make it happen.
        </p>
        <small>
          Supplier-entered listings are not independently verified. Confirm all
          service and payment terms directly.
        </small>
      </section>
      <div className="wm-content">
        <nav className="wm-tabs" aria-label="Marketplace views">
          {tabs.map((value) => (
            <button
              key={value}
              className={`w-button ${value === tab ? "w-dark" : "w-outline"}`}
              onClick={() => {
                setTab(value);
                setStatus("");
              }}
            >
              {value}
            </button>
          ))}
        </nav>
        <SignInPanel
          discordEnabled={discordEnabled}
          callbackURL="/weddings/marketplace"
          onChange={() => {
            setShops([]);
            setOwned([]);
            setIncoming([]);
            setIncomingDeals([]);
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
        {tab === "My requests" && (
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
              onClick={() => void account(false)}
            >
              Refresh my requests
            </button>
            <h3>Catering &amp; pastry deals</h3>
            {!deals.length && <p>No negotiations yet.</p>}
            {deals.map((deal) => dealCard(deal))}
            <h3>Rentals &amp; flower orders</h3>
            {!bookings.length && <p>No requests yet.</p>}
            {bookings.map((b) => bookingCard(b))}
          </section>
        )}
        {tab === "Supplier studio" && (
          <section>
            <span className="w-eyebrow w-green">YOUR SUPPLIER STUDIO</span>
            <h2>
              Be part of their <em>beautiful day.</em>
            </h2>
            <p>
              Create a draft, review its details, then publish it. Listing
              details and stock stay fixed after creation; archive and create a
              new listing to change your offer. Existing reservations remain
              visible after archiving.
            </p>
            <button
              className="w-button w-outline"
              disabled={busy}
              onClick={() => void account(true)}
            >
              Refresh supplier dashboard
            </button>
            <form
              className="wm-create"
              onSubmit={(e) => {
                e.preventDefault();
                void mutate("listing", { operation: "create", ...draft }, true);
              }}
            >
              <h3>Create a listing draft</h3>
              <div className="w-plan-fields">
                <label>
                  Public business contact
                  <input
                    required
                    minLength={3}
                    maxLength={200}
                    placeholder="Business email, phone or website"
                    value={draft.contact}
                    onChange={(e) =>
                      setDraft((d) => ({ ...d, contact: e.target.value }))
                    }
                  />
                </label>
              </div>
              <div className="w-plan-fields">
                <label>
                  Listing name
                  <input
                    required
                    minLength={3}
                    maxLength={120}
                    value={draft.title}
                    onChange={(e) =>
                      setDraft((d) => ({ ...d, title: e.target.value }))
                    }
                  />
                </label>
                <label>
                  Business name
                  <input
                    required
                    minLength={2}
                    maxLength={120}
                    value={draft.businessName}
                    onChange={(e) =>
                      setDraft((d) => ({ ...d, businessName: e.target.value }))
                    }
                  />
                </label>
                <label>
                  Category
                  <select
                    value={draft.category}
                    onChange={(e) =>
                      setDraft((d) => ({ ...d, category: e.target.value }))
                    }
                  >
                    {liveCategories.map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </select>
                </label>
                <label>
                  City
                  <input
                    required
                    minLength={2}
                    maxLength={100}
                    value={draft.city}
                    onChange={(e) =>
                      setDraft((d) => ({ ...d, city: e.target.value }))
                    }
                  />
                </label>
                <label>
                  Price {priceUnit(draft.category)} · TRY
                  <input
                    type="number"
                    required
                    min={1}
                    max={10000000}
                    value={draft.price}
                    onChange={(e) =>
                      setDraft((d) => ({ ...d, price: Number(e.target.value) }))
                    }
                  />
                </label>
                <label>
                  Available {stockUnit(draft.category)}
                  <input
                    type="number"
                    required
                    min={1}
                    max={10000}
                    value={draft.stock}
                    onChange={(e) =>
                      setDraft((d) => ({ ...d, stock: Number(e.target.value) }))
                    }
                  />
                </label>
                <label>
                  Guest capacity
                  <input
                    type="number"
                    required
                    min={1}
                    max={10000}
                    value={draft.capacity}
                    onChange={(e) =>
                      setDraft((d) => ({
                        ...d,
                        capacity: Number(e.target.value),
                      }))
                    }
                  />
                </label>
                <label>
                  Description and included services
                  <textarea
                    required
                    minLength={20}
                    maxLength={2000}
                    value={draft.description}
                    onChange={(e) =>
                      setDraft((d) => ({ ...d, description: e.target.value }))
                    }
                  />
                </label>
              </div>
              <button className="w-button w-dark" disabled={busy}>
                Create draft
              </button>
            </form>
            <h3>Your shops</h3>
            {!shops.length && (
              <p>
                A shop opens for each business name you use in a listing. You
                can then introduce it to couples here.
              </p>
            )}
            {shops.map((shop) => (
              <ShopForm
                key={shop.id}
                shop={shop}
                busy={busy}
                onSave={(profile) => void mutate("shop-profile", profile, true)}
              />
            ))}
            <h3>Your listings</h3>
            {!owned.length && <p>No listings yet.</p>}
            {owned.map((listing) => (
              <article className="wm-owned" key={listing.id}>
                <div>
                  <strong>{listing.title}</strong>
                  <p>
                    {listing.category} · {listing.city} · {money(listing.price)}{" "}
                    {priceUnit(listing.category)} · {listing.stock}{" "}
                    {stockUnit(listing.category)}
                  </p>
                  <small>
                    {listing.published ? "Published" : "Draft / archived"}
                  </small>
                </div>
                <button
                  className="w-button w-outline"
                  disabled={busy}
                  onClick={() =>
                    void mutate(
                      "listing",
                      {
                        id: listing.id,
                        operation: listing.published ? "archive" : "publish",
                      },
                      true,
                    )
                  }
                >
                  {listing.published ? "Archive" : "Publish"}
                </button>
              </article>
            ))}
            <h3>Deals to negotiate</h3>
            {!incomingDeals.length && <p>No deal requests yet.</p>}
            {incomingDeals.map((deal) => dealCard(deal, true))}
            <h3>Incoming orders and rental requests</h3>
            {!incoming.length && <p>No incoming requests yet.</p>}
            {incoming.map((b) => bookingCard(b, true))}
          </section>
        )}
      </div>
      <footer className="w-footer">
        <a className="w-logo" href="/weddings">
          wedtopia.
        </a>
        <p>Borrow the details. Keep the memories.</p>
      </footer>
    </main>
  );
}
