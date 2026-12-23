import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";

import {
  marketplace,
  MarketplaceError,
  readPhoto,
} from "@acme/api/weddings/service";
import { user } from "@acme/db/schema";

import { isolatedWeddingDatabase } from "./helpers/wedding-postgres.mjs";

test(
  "shop accounts and products against isolated PostgreSQL",
  { timeout: 240000 },
  async (t) => {
    const fixture = await isolatedWeddingDatabase();
    t.after(() => fixture.close());
    const day = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
    const call = async (action, actor, body = null, query = "") =>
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
    await fixture.db.insert(user).values(
      ["florist", "tailor", "band", "couple"].map((id) => ({
        id,
        name: id,
        email: `${id}@example.invalid`,
        emailVerified: false,
        createdAt: new Date(),
        updatedAt: new Date(),
      })),
    );
    const profile = {
      name: "Fixture flowers",
      contact: "florist@example.invalid",
      city: "Istanbul",
      description: "A test-only flower shop with fresh stems.",
    };
    const product = {
      operation: "create",
      title: "Rose bouquet",
      category: "Flowers",
      description: "Two dozen garden roses tied with ribbon.",
      price: 1000,
      stock: 5,
      capacity: 1,
    };
    const order = (listingId) => ({
      listingId,
      day,
      quantity: 2,
      deliveryAddress: "Garden gate, Beykoz",
      deliveryTime: "09:30",
      idempotencyKey: randomUUID(),
    });
    let shop, roses;
    await t.test("registering opens exactly one shop", async () => {
      await assert.rejects(
        call("shop-register", null, profile),
        expectStatus(401),
      );
      await assert.rejects(
        call("shop-register", "florist", { ...profile, description: "Short" }),
      );
      const copies = await Promise.all([
        call("shop-register", "florist", profile),
        call("shop-register", "florist", profile),
      ]);
      shop = copies[0].shop;
      assert.equal(copies[1].shop.id, shop.id);
      await assert.rejects(
        call("shop-register", "florist", { ...profile, name: "Another shop" }),
        expectStatus(409),
      );
      assert.equal((await call("supplier", "florist")).shops.length, 1);
    });
    await t.test("products belong to the owner's shop", async () => {
      await assert.rejects(
        call("listing", "tailor", { ...product, shopId: shop.id }),
        expectStatus(404),
      );
      roses = (
        await call("listing", "florist", {
          ...product,
          shopId: shop.id,
          publish: true,
        })
      ).listing;
      assert.equal(roses.published, true);
      assert.equal(roses.businessName, profile.name);
      assert.equal(roses.city, profile.city);
      for (const command of [
        { operation: "archive", ids: [roses.id] },
        { operation: "delete", id: roses.id },
        { ...product, operation: "update", id: roses.id, city: "Izmir" },
      ])
        await assert.rejects(
          call("listing", "tailor", command),
          expectStatus(404),
        );
    });
    await t.test("shop and couple accounts stay separate", async () => {
      const tailorShop = (
        await call("shop-register", "tailor", { ...profile, name: "Tailor" })
      ).shop;
      assert.ok(tailorShop.id);
      await assert.rejects(
        call("reservation", "tailor", order(roses.id)),
        expectStatus(403),
      );
      const { booking } = await call("reservation", "couple", order(roses.id));
      await assert.rejects(
        call("shop-register", "couple", { ...profile, name: "Couple shop" }),
        expectStatus(409),
      );
      const before = await call("supplier", "florist");
      assert.equal(before.confirmedTotal, 0);
      await call("booking-decision", "florist", {
        id: booking.id,
        decision: "confirmed",
      });
      const after = await call("supplier", "florist");
      assert.equal(after.confirmedTotal, 2000);
      assert.equal((await call("supplier", "tailor")).bookings.length, 0);
    });
    await t.test("editing changes new orders, never past ones", async () => {
      await call("listing", "florist", {
        operation: "update",
        id: roses.id,
        title: "Peony bouquet",
        description: "Seasonal peonies tied with a silk ribbon.",
        city: "Izmir",
        price: 1500,
        stock: 1,
        capacity: 1,
        category: "Catering",
      });
      await call("shop-profile", "florist", {
        ...profile,
        id: shop.id,
        name: "Renamed flowers",
      });
      const { listing } = await call(
        "product",
        null,
        null,
        `?id=${roses.id}&day=${day}`,
      );
      assert.equal(listing.title, "Peony bouquet");
      assert.equal(listing.businessName, "Renamed flowers");
      assert.equal(listing.category, "Flowers");
      // Two are already confirmed, which is more than the new stock.
      assert.equal(listing.available, 0);
      const [past] = (await call("bookings", "couple")).bookings;
      assert.equal(past.title, "Rose bouquet");
      assert.equal(past.businessName, profile.name);
      assert.equal(past.total, 2000);
    });
    await t.test("photos keep their order, owner and limits", async () => {
      // The smallest bytes that identify a JPEG; `n` tells photos apart.
      const image = (n) =>
        Buffer.from([0xff, 0xd8, 0xff, n]).toString("base64");
      const add = (n, actor = "florist") =>
        call("photo-add", actor, { listingId: roses.id, data: image(n) });
      const view = async () =>
        (await call("product", null, null, `?id=${roses.id}`)).listing.photos;
      const arrange = (photos, actor = "florist") =>
        call("photo-order", actor, { listingId: roses.id, photos });
      await assert.rejects(add(1, "tailor"), expectStatus(404));
      await assert.rejects(
        call("photo-add", "florist", {
          listingId: roses.id,
          data: Buffer.from("<svg onload=alert(1)>").toString("base64"),
        }),
        expectStatus(400),
      );
      await assert.rejects(
        call("photo-add", "florist", {
          listingId: roses.id,
          data: Buffer.alloc(1000001, 0xff).toString("base64"),
        }),
      );
      const first = (await add(1)).photo.id;
      const second = (await add(2)).photo.id;
      assert.deepEqual(await view(), [first, second]);
      const stored = await readPhoto(first, fixture.db);
      assert.equal(stored.type, "image/jpeg");
      assert.equal(Buffer.from(stored.data).toString("base64"), image(1));
      const [shopCard] = (await call("shops", null)).shops;
      assert.equal(shopCard.photo, first);
      assert.equal("productIds" in shopCard, false);

      await assert.rejects(
        arrange([second, first], "tailor"),
        expectStatus(404),
      );
      await assert.rejects(arrange([randomUUID()]), expectStatus(404));
      await arrange([second, first]);
      assert.deepEqual(await view(), [second, first]);
      await arrange([second]);
      assert.deepEqual(await view(), [second]);
      await assert.rejects(readPhoto(first, fixture.db), expectStatus(404));

      // Nine uploads at once on top of one photo: only seven fit.
      const uploads = await Promise.allSettled(
        Array.from({ length: 9 }, (_, n) => add(n + 3)),
      );
      assert.equal(uploads.filter((u) => u.status === "fulfilled").length, 7);
      assert.equal((await view()).length, 8);

      const tailorShop = (await call("supplier", "tailor")).shops[0];
      const { listing: other } = await call("listing", "tailor", {
        ...product,
        shopId: tailorShop.id,
      });
      const copy = (actor, listingId) =>
        call("photo-add", actor, { listingId, copyOf: second });
      await assert.rejects(copy("tailor", other.id), expectStatus(404));
      const { listing: duplicate } = await call("listing", "florist", {
        ...product,
        shopId: shop.id,
      });
      const copied = (await copy("florist", duplicate.id)).photo.id;
      // Deleting a product deletes its photos but not the ones it was copied from.
      await call("listing", "florist", {
        operation: "delete",
        id: duplicate.id,
      });
      await assert.rejects(readPhoto(copied, fixture.db), expectStatus(404));
      assert.equal((await view()).length, 8);
    });
    await t.test(
      "performers register and are booked for a time and place",
      async () => {
        assert.equal(shop.kind, "shop");
        await assert.rejects(
          call("shop-register", "band", { ...profile, kind: "circus" }),
        );
        const { shop: band } = await call("shop-register", "band", {
          ...profile,
          name: "Fixture quintet",
          kind: "performer",
        });
        assert.equal(band.kind, "performer");
        const { listing: act } = await call("listing", "band", {
          ...product,
          shopId: band.id,
          title: "Evening live set",
          category: "Bands",
          stock: 1,
          publish: true,
        });
        const found = async (kind) =>
          (await call("marketplace", null, null, `?kind=${kind}`)).listings.map(
            (l) => l.id,
          );
        assert.deepEqual(await found("performer"), [act.id]);
        assert.equal((await found("shop")).includes(act.id), false);
        const shops = (await call("shops", null)).shops.map((s) => s.id);
        assert.equal(shops.includes(band.id), false);
        assert.equal(
          (await call("shop", null, null, `?id=${band.id}`)).shop.kind,
          "performer",
        );

        const request = (changes) =>
          call("reservation", "couple", {
            ...order(act.id),
            quantity: 1,
            ...changes,
          });
        await assert.rejects(
          request({ deliveryAddress: undefined }),
          expectStatus(400),
        );
        await assert.rejects(request({ quantity: 2 }), expectStatus(400));
        const first = (await request()).booking;
        const second = (await request()).booking;
        const confirm = (id) =>
          call("booking-decision", "band", { id, decision: "confirmed" });
        await confirm(first.id);
        // A band cannot play two weddings on one day.
        await assert.rejects(confirm(second.id), expectStatus(409));

        await call("listing", "band", { operation: "archive", ids: [act.id] });
        const { name, contact, city, description } = band;
        const details = { id: band.id, name, contact, city, description };
        assert.equal(
          (await call("shop-profile", "band", details)).shop.kind,
          "performer",
        );
        assert.equal(
          (await call("shop-profile", "band", { ...details, kind: "shop" }))
            .shop.kind,
          "shop",
        );
      },
    );
    await t.test("bulk changes and deletion protect history", async () => {
      const { listing: draft } = await call("listing", "florist", {
        ...product,
        shopId: shop.id,
        title: "Table centrepiece",
      });
      assert.equal(draft.published, false);
      const count = async () =>
        (await call("marketplace", null)).listings.length;
      await assert.rejects(
        call("listing", "florist", {
          operation: "publish",
          ids: [draft.id, randomUUID()],
        }),
        expectStatus(404),
      );
      assert.equal(await count(), 1);
      const ids = [draft.id, roses.id, roses.id];
      await call("listing", "florist", { operation: "publish", ids });
      assert.equal(await count(), 2);
      await call("listing", "florist", { operation: "archive", ids });
      assert.equal(await count(), 0);
      await assert.rejects(
        call("listing", "florist", { operation: "delete", id: roses.id }),
        expectStatus(409),
      );
      await call("listing", "florist", { operation: "delete", id: draft.id });
      const { listings } = await call("supplier", "florist");
      assert.deepEqual(
        listings.map((l) => l.id),
        [roses.id],
      );
    });
  },
);
