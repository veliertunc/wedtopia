import assert from "node:assert/strict";
import test from "node:test";

import { adviseCouple, supplierMcp } from "@acme/api/weddings/assistant";
import { marketplace } from "@acme/api/weddings/service";
import { user } from "@acme/db/schema";

import { isolatedWeddingDatabase } from "./helpers/wedding-postgres.mjs";

test(
  "the assistant suggests real suppliers from isolated PostgreSQL",
  { timeout: 240000 },
  async (t) => {
    const fixture = await isolatedWeddingDatabase();
    t.after(() => fixture.close());
    const day = new Date(Date.now() + 86400000 * 30).toISOString().slice(0, 10);
    const call = async (action, actor, body) =>
      (
        await marketplace(
          action,
          actor,
          body,
          new URL(`http://localhost/api/weddings/${action}`),
          fixture.db,
        )
      ).data;
    await fixture.db.insert(user).values(
      ["host", "couple"].map((id) => ({
        id,
        name: id,
        email: `${id}@example.invalid`,
        emailVerified: false,
        createdAt: new Date(),
        updatedAt: new Date(),
      })),
    );
    const { shop } = await call("shop-register", "host", {
      kind: "place",
      name: "Fixture host",
      city: "İzmir",
      contact: "host@example.invalid",
      description: "Hosts fixture weddings.",
    });
    const list = async (title, category, price, more = {}) =>
      (
        await call("listing", "host", {
          operation: "create",
          shopId: shop.id,
          title,
          category,
          price,
          stock: 1,
          capacity: 100,
          publish: true,
          description: "A fixture offer for tests.",
          ...more,
        })
      ).listing;
    const hall = await list("Plain hall", "Venues", 40000);
    const garden = await list("Rose garden", "Venues", 50000);
    await list("Tiny room", "Venues", 5000, { capacity: 20 });
    await list("Palace", "Venues", 900000);
    await list("Hidden garden", "Venues", 100, { publish: false });
    const menu = await list("Village menu", "Catering", 500);
    const plan = {
      city: "Izmir",
      date: day,
      guests: 80,
      budget: 60000,
      style: "Romantic",
    };
    const search = {
      categories: ["Venues"],
      city: "izmir",
      day,
      guests: 80,
      budget: 60000,
      words: ["garden"],
    };
    /** Stands in for the model with one prepared answer per question. */
    const script = (...answers) => {
      const asked = [];
      const ask = async (instructions, input, schema) => {
        asked.push({ instructions, input, schema });
        const answer = answers[asked.length - 1];
        if (answer instanceof Error) throw answer;
        return answer;
      };
      return { ask, asked };
    };
    const advise = (ask, message = "A garden for our wedding") =>
      adviseCouple({ message, plan, history: [] }, ask, fixture.db);
    const mcp = async (method, params) => {
      const response = await supplierMcp(
        new Request("http://localhost/api/weddings/mcp", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json, text/event-stream",
          },
          body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
        }),
        fixture.db,
      );
      assert.equal(response.status, 200);
      return (await response.json()).result;
    };

    await t.test("MCP lists and runs the search tool", async () => {
      const { tools } = await mcp("tools/list", {});
      assert.deepEqual(
        tools.map((tool) => tool.name),
        ["search_suppliers"],
      );
      const result = await mcp("tools/call", {
        name: "search_suppliers",
        arguments: search,
      });
      // Best match first; too small, too expensive and unpublished are left out.
      assert.deepEqual(
        result.structuredContent.suppliers.map((s) => s.id),
        [garden.id, hall.id],
      );
      assert.equal("contact" in result.structuredContent.suppliers[0], false);
      const bad = await mcp("tools/call", {
        name: "search_suppliers",
        arguments: { ...search, categories: ["Castles"] },
      });
      assert.equal(bad.isError, true);
    });
    await t.test("the model picks from what the search found", async () => {
      const { ask, asked } = script(
        { ...search, categories: ["Venues", "Catering", "Bands"] },
        {
          Venues: { offer: 2, reason: "Simple and roomy." },
          Catering: { offer: 1, reason: "Village food." },
          reply: "Here are my ideas.",
        },
      );
      const advice = await advise(ask);
      assert.equal(advice.text, "Here are my ideas.");
      assert.deepEqual(
        advice.suggestions.map((s) => [s.best.id, s.reason, s.others.length]),
        [
          [hall.id, "Simple and roomy.", 1],
          [menu.id, "Village food.", 0],
        ],
      );
      // Caterers are priced per guest, so the estimate covers all of them.
      assert.equal(advice.suggestions[1].best.estimate, 40000);
      assert.deepEqual(advice.missing, ["Bands"]);
      assert.deepEqual(asked[1].schema.required, [
        "Venues",
        "Catering",
        "reply",
      ]);
    });
    await t.test("unusable model answers fall back safely", async () => {
      const { ask } = script(
        { categories: ["Venues"], city: 5, day: "2001-01-01", guests: -4 },
        { Venues: { offer: 99, reason: "Invented" }, reply: 7 },
      );
      const advice = await advise(ask);
      assert.deepEqual(advice.search, {
        categories: ["Venues"],
        city: "Izmir",
        day,
        guests: 80,
        budget: 60000,
        words: [],
      });
      assert.equal(advice.suggestions[0].reason, "");
      assert.ok([hall.id, garden.id].includes(advice.suggestions[0].best.id));
      const silent = await advise(script(search, new Error("offline")).ask);
      assert.equal(silent.suggestions[0].best.id, garden.id);
      await assert.rejects(advise(script(new Error("offline")).ask), /offline/);
    });
    await t.test("nothing found needs no second question", async () => {
      const { ask, asked } = script({ ...search, city: "Ankara" });
      const advice = await advise(ask, "A garden in Ankara");
      assert.deepEqual(advice.suggestions, []);
      assert.deepEqual(advice.missing, ["Venues"]);
      assert.equal(asked.length, 1);
    });
    await t.test("cities and days nobody mentioned are ignored", async () => {
      const later = new Date(Date.now() + 86400000 * 40)
        .toISOString()
        .slice(0, 10);
      const answer = { ...search, city: "Ankara", day: later };
      const invented = await advise(script(answer, {}).ask);
      assert.equal(invented.search.city, "Izmir");
      assert.equal(invented.search.day, day);
      const said = await advise(
        script(answer, {}).ask,
        `A garden in ankara'da on ${later}`,
      );
      assert.equal(said.search.city, "Ankara");
      assert.equal(said.search.day, later);
      const guests = async (count, message) =>
        (await advise(script({ ...search, guests: count }, {}).ask, message))
          .search.guests;
      assert.equal(await guests(26, "Flowers for 26.06.2030"), 80);
      assert.equal(await guests(26, "26 guests on 26.06.2030"), 26);
    });
    await t.test("a confirmed day is no longer suggested", async () => {
      const { booking } = await call("reservation", "couple", {
        listingId: garden.id,
        day,
        quantity: 1,
        note: "",
        idempotencyKey: crypto.randomUUID(),
      });
      await call("booking-decision", "host", {
        id: booking.id,
        decision: "confirmed",
      });
      const advice = await advise(script(search, {}).ask);
      assert.deepEqual(
        advice.suggestions.map((s) => [s.best.id, s.others.length]),
        [[hall.id, 0]],
      );
    });
  },
);
