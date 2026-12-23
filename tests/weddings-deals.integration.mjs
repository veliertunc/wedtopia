import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";

import { marketplace, MarketplaceError } from "@acme/api/weddings/service";
import { user } from "@acme/db/schema";

import { isolatedWeddingDatabase } from "./helpers/wedding-postgres.mjs";

test(
  "flower orders and negotiated deals against isolated PostgreSQL",
  { timeout: 240000 },
  async (t) => {
    const fixture = await isolatedWeddingDatabase();
    t.after(() => fixture.close());
    const day = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
    const call = async (action, actor, body = null, query = `?day=${day}`) =>
      (
        await marketplace(
          action,
          actor,
          body,
          new URL(`http://localhost/api/weddings/${action}${query}`),
          fixture.db,
        )
      ).data;
    const expectStatus = (status) => (error) =>
      error instanceof MarketplaceError && error.status === status;
    const openShop = async (owner, name) =>
      (
        await call("shop-register", owner, {
          name,
          contact: `${owner}@example.invalid`,
          city: "Istanbul",
          description: "A test-only shop in an isolated database.",
        })
      ).shop;
    const publish = async (values, shop = supplierShop) =>
      (
        await call("listing", shop.ownerId, {
          operation: "create",
          shopId: shop.id,
          description: "A test-only listing in an isolated database.",
          publish: true,
          ...values,
        })
      ).listing;
    await fixture.db.insert(user).values(
      ["supplier", "venue-owner", "couple-a", "couple-b"].map((id) => ({
        id,
        name: `Name ${id}`,
        email: `${id}@example.invalid`,
        emailVerified: false,
        createdAt: new Date(),
        updatedAt: new Date(),
      })),
    );
    const supplierShop = await openShop("supplier", "Fixture supplier");
    const flowers = await publish({
      title: "Peony bouquet",
      category: "Flowers",
      price: 1500,
      stock: 10,
      capacity: 1,
    });
    const caterer = await publish({
      title: "Long table dinner",
      category: "Catering",
      price: 900,
      stock: 1,
      capacity: 200,
    });
    const requestDeal = (couple, extra = {}) =>
      call("deal-request", couple, {
        listingId: caterer.id,
        day,
        guests: 100,
        brief: "Buffet dinner with vegetarian options",
        idempotencyKey: randomUUID(),
        ...extra,
      });
    const decide = (actor, deal, action, extra = {}) =>
      call("deal-decision", actor, {
        id: deal.id,
        revision: deal.revision,
        action,
        ...extra,
      });

    await t.test("discovery filters by service category", async () => {
      const found = await call(
        "marketplace",
        null,
        null,
        `?day=${day}&category=Flowers`,
      );
      assert.deepEqual(
        found.listings.map((l) => l.id),
        [flowers.id],
      );
    });
    await t.test("flower orders need delivery details", async () => {
      const order = {
        listingId: flowers.id,
        day,
        quantity: 3,
        idempotencyKey: randomUUID(),
      };
      await assert.rejects(
        call("reservation", "couple-a", order),
        expectStatus(400),
      );
      const delivery = {
        deliveryAddress: "Garden gate, Beykoz",
        deliveryTime: "09:30",
      };
      const { booking } = await call("reservation", "couple-a", {
        ...order,
        ...delivery,
      });
      assert.equal(booking.total, 4500);
      assert.equal(booking.deliveryTime, "09:30");
      await assert.rejects(
        call("reservation", "couple-a", {
          ...order,
          ...delivery,
          deliveryTime: "11:00",
        }),
        expectStatus(409),
      );
      const before = (await call("supplier", "supplier")).bookings[0];
      assert.deepEqual(before.customer, { name: "Name couple-a", email: null });
      await call("booking-decision", "supplier", {
        id: booking.id,
        decision: "confirmed",
      });
      const after = (await call("supplier", "supplier")).bookings[0];
      assert.equal(after.customer.email, "couple-a@example.invalid");
    });
    await t.test("shops group products and leave out places", async () => {
      await publish(
        {
          title: "Garden terrace",
          category: "Venues",
          price: 50000,
          stock: 1,
          capacity: 150,
        },
        await openShop("venue-owner", "Fixture venues"),
      );
      const { shops } = await call("shops", null, null, "");
      assert.equal(shops.length, 1);
      assert.deepEqual([...shops[0].categories].sort(), [
        "Catering",
        "Flowers",
      ]);
      const { shop, listings } = await call(
        "shop",
        null,
        null,
        `?id=${shops[0].id}`,
      );
      assert.equal(shop.name, "Fixture supplier");
      assert.equal("ownerId" in shop, false);
      assert.equal(listings.length, 2);
      assert.equal("available" in listings[0], false);
      const product = await call(
        "product",
        null,
        null,
        `?id=${flowers.id}&day=${day}`,
      );
      assert.equal(product.shop.id, shop.id);
      assert.equal(product.listing.available, 7);
      await assert.rejects(
        call("shop-profile", "couple-a", {
          id: shop.id,
          name: "Taken over",
          description: "Taking over someone else's shop",
          contact: "nobody",
          city: "Izmir",
        }),
        expectStatus(404),
      );
    });
    await t.test("checkout places the whole cart or nothing", async () => {
      const booking = {
        type: "booking",
        listingId: flowers.id,
        day,
        quantity: 2,
        note: "",
        deliveryAddress: "Garden gate, Beykoz",
        deliveryTime: "09:30",
        idempotencyKey: randomUUID(),
      };
      const deal = {
        type: "deal",
        listingId: caterer.id,
        day,
        guests: 80,
        brief: "Lunch for eighty people",
        idempotencyKey: randomUUID(),
      };
      const count = async () =>
        (await call("bookings", "couple-b")).bookings.length +
        (await call("deals", "couple-b")).deals.length;
      const buy = (items, expectedTotal) =>
        call("checkout", "couple-b", { items, expectedTotal });
      // Valid first item, impossible second item: nothing may be kept.
      await assert.rejects(
        buy([booking, { ...deal, guests: 500 }], 3000),
        expectStatus(400),
      );
      await assert.rejects(buy([booking, deal], 1), expectStatus(409));
      await assert.rejects(
        buy([{ ...booking, quantity: 8 }], 12000),
        expectStatus(409),
      );
      assert.equal(await count(), 0);
      const [once, again] = await Promise.all([
        buy([booking, deal], 3000),
        buy([booking, deal], 3000),
      ]);
      assert.equal(once.total, 3000);
      assert.equal(again.bookings[0].id, once.bookings[0].id);
      assert.equal(again.deals[0].id, once.deals[0].id);
      assert.equal(once.bookings[0].status, "pending");
      assert.equal(await count(), 2);
    });
    await t.test("reservations and deals cannot be mixed up", async () => {
      await assert.rejects(
        call("reservation", "couple-a", {
          listingId: caterer.id,
          day,
          quantity: 1,
          idempotencyKey: randomUUID(),
        }),
        expectStatus(400),
      );
      await assert.rejects(
        requestDeal("couple-a", { listingId: flowers.id }),
        expectStatus(400),
      );
      await assert.rejects(
        requestDeal("couple-a", { guests: 201 }),
        expectStatus(400),
      );
      await assert.rejects(requestDeal("supplier"), expectStatus(400));
    });
    let first, second;
    await t.test("negotiation follows turns and the latest terms", async () => {
      const idempotencyKey = randomUUID();
      const copies = await Promise.all([
        requestDeal("couple-a", { idempotencyKey }),
        requestDeal("couple-a", { idempotencyKey }),
      ]);
      first = copies[0].deal;
      assert.equal(copies[1].deal.id, first.id);
      await assert.rejects(
        decide("couple-a", first, "accept"),
        expectStatus(409),
      );
      await assert.rejects(
        decide("couple-b", first, "cancel"),
        expectStatus(404),
      );
      await assert.rejects(decide("supplier", first, "offer"));
      const offered = (
        await decide("supplier", first, "offer", { amount: 90000 })
      ).deal;
      await assert.rejects(
        decide("supplier", offered, "accept"),
        expectStatus(409),
      );
      const raised = (
        await decide("supplier", offered, "offer", { amount: 95000 })
      ).deal;
      // The couple still has the 90,000 offer on screen.
      await assert.rejects(
        decide("couple-a", offered, "accept"),
        expectStatus(409),
      );
      first = (
        await decide("couple-a", raised, "counter", {
          amount: 85000,
          message: "Without the late snack?",
        })
      ).deal;
      assert.equal(first.status, "countered");
      const [mine] = (await call("deals", "couple-a")).deals;
      assert.deepEqual(
        mine.events.map((e) => [e.actor, e.action, e.amount]),
        [
          ["couple", "request", null],
          ["supplier", "offer", 90000],
          ["supplier", "offer", 95000],
          ["couple", "counter", 85000],
        ],
      );
    });
    await t.test("one event per day cannot be agreed twice", async () => {
      second = (await requestDeal("couple-b")).deal;
      second = (await decide("supplier", second, "offer", { amount: 70000 }))
        .deal;
      const results = await Promise.allSettled([
        decide("supplier", first, "accept"),
        decide("couple-b", second, "accept"),
      ]);
      assert.equal(results.filter((r) => r.status === "fulfilled").length, 1);
      const rejected = results.find((r) => r.status === "rejected");
      assert.ok(expectStatus(409)(rejected.reason));
      const { listings } = await call(
        "marketplace",
        null,
        null,
        `?day=${day}&category=Catering`,
      );
      assert.equal(listings[0].available, 0);
      const { deals } = await call("supplier", "supplier");
      for (const deal of deals)
        assert.equal(!!deal.customer.email, deal.status === "accepted");
    });
  },
);
