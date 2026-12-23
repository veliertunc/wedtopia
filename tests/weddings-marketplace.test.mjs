import assert from "node:assert/strict";
import test from "node:test";

import {
  allowedDealActions,
  availableUnits,
  bookingTotal,
  businessProfile,
  canTransition,
  cartTotal,
  checkoutRequest,
  committedTotal,
  dealLabels,
  dealStatusAfter,
  liveCategories,
  readCart,
  serviceKind,
} from "@acme/api/weddings/marketplace";

test("business details give readable errors and ignore padding", () => {
  const details = {
    name: "Rose shop",
    city: "Istanbul",
    contact: "0212 000 00 00",
    description: "Bouquets for small weddings.",
  };
  assert.equal(businessProfile.safeParse(details).success, true);
  for (const description of ["Too short", `Too short${" ".repeat(20)}`]) {
    const result = businessProfile.safeParse({ ...details, description });
    assert.deepEqual(
      result.error.issues.map((issue) => issue.message),
      ["About needs at least 20 characters."],
    );
  }
});
test("only pending rental requests can change state and only by the proper actor", () => {
  assert.equal(canTransition("pending", "confirmed", "supplier"), true);
  assert.equal(canTransition("pending", "declined", "supplier"), true);
  assert.equal(canTransition("pending", "cancelled", "renter"), true);
  assert.equal(canTransition("pending", "confirmed", "renter"), false);
  assert.equal(canTransition("pending", "declined", "renter"), false);
  assert.equal(canTransition("pending", "cancelled", "supplier"), false);
  for (const status of ["confirmed", "declined", "cancelled"])
    for (const next of ["pending", "confirmed", "declined", "cancelled"])
      for (const actor of ["renter", "supplier"])
        assert.equal(canTransition(status, next, actor), false);
});
test("inventory availability cannot become negative or accept malformed counts", () => {
  assert.equal(availableUnits(10, 3), 7);
  assert.equal(availableUnits(1, 1), 0);
  assert.equal(availableUnits(1, 2), 0);
  for (const [stock, confirmed] of [
    [-1, 0],
    [3, -1],
    [3, NaN],
    [3, 0.5],
  ])
    assert.throws(() => availableUnits(stock, confirmed));
});
test("rental totals use integer quantities and remain within PostgreSQL integer storage", () => {
  assert.equal(bookingTotal(12500, 3), 37500);
  for (const [price, quantity] of [
    [0, 1],
    [-1, 1],
    [100, 0],
    [100, 1.5],
    [NaN, 1],
    [10000000, 10000],
    [Number.MAX_SAFE_INTEGER, 2],
  ])
    assert.throws(() => bookingTotal(price, quantity));
});
test("flowers are ordered, food is negotiated, bands perform and the rest is rented", () => {
  assert.equal(serviceKind("Flowers"), "order");
  assert.equal(serviceKind("Catering"), "deal");
  assert.equal(serviceKind("Pastry"), "deal");
  assert.equal(serviceKind("Bands"), "performance");
  assert.equal(
    liveCategories.filter((c) => serviceKind(c) === "rental").length,
    6,
  );
});
test("neither side can accept its own price and finished deals are closed", () => {
  assert.ok(allowedDealActions("offered", "couple").includes("accept"));
  assert.ok(!allowedDealActions("offered", "supplier").includes("accept"));
  assert.ok(allowedDealActions("countered", "supplier").includes("accept"));
  assert.ok(!allowedDealActions("countered", "couple").includes("accept"));
  assert.ok(!allowedDealActions("requested", "couple").includes("accept"));
  for (const status of Object.keys(dealLabels))
    for (const actor of ["couple", "supplier"])
      for (const action of allowedDealActions(status, actor))
        assert.ok(dealStatusAfter(action) in dealLabels);
  for (const status of ["accepted", "declined", "cancelled"])
    for (const actor of ["couple", "supplier"])
      assert.deepEqual(allowedDealActions(status, actor), []);
});
test("budget commitments count only confirmed bookings and agreed deals", () => {
  assert.equal(
    committedTotal(
      [
        { status: "confirmed", total: 100 },
        { status: "pending", total: 1000 },
      ],
      [
        { status: "accepted", amount: 20 },
        { status: "offered", amount: 5000 },
        { status: "requested", amount: null },
      ],
    ),
    120,
  );
});
const cartItem = {
  key: "11111111-1111-4111-8111-111111111111",
  listingId: "22222222-2222-4222-8222-222222222222",
  shopId: "33333333-3333-4333-8333-333333333333",
  title: "Bouquet",
  businessName: "Florist",
  category: "Flowers",
  price: 1500,
  day: "2027-06-19",
  quantity: 2,
  guests: 100,
  note: "White, please",
  deliveryAddress: "Garden gate",
  deliveryTime: "09:30",
};
test("a restored cart drops malformed items", () => {
  assert.deepEqual(readCart([cartItem]), [cartItem]);
  assert.deepEqual(readCart("cart"), []);
  assert.deepEqual(
    readCart([
      null,
      { ...cartItem, price: -1 },
      { ...cartItem, quantity: 1.5 },
      { ...cartItem, listingId: "../x" },
      { ...cartItem, category: "Unknown" },
    ]),
    [],
  );
});
test("checkout totals leave negotiated services unpriced", () => {
  const dinner = { ...cartItem, category: "Catering", price: 900 };
  const place = { ...cartItem, category: "Venues", price: 50000, quantity: 1 };
  assert.equal(cartTotal([cartItem, dinner, place]), 53000);
  const request = checkoutRequest([cartItem, dinner, place]);
  assert.equal(request.expectedTotal, 53000);
  assert.deepEqual(
    request.items.map((i) => i.type),
    ["booking", "deal", "booking"],
  );
  assert.equal(request.items[0].deliveryTime, "09:30");
  assert.equal(request.items[1].brief, "White, please");
  assert.equal("deliveryAddress" in request.items[2], false);
});
