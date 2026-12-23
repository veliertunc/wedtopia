// Creates sample suppliers and listings through the public API, for local demos only.
// Run: docker compose --profile demo run --rm seed
// The logins are saved to .seed-data in the project folder, which git ignores.
import { chown, stat, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const base = process.env.SEED_URL ?? "http://localhost:3000";
const origin = process.env.SEED_ORIGIN ?? base;
const password = process.env.SEED_DEMO_PASSWORD;
if (!password || password.length < 8)
  throw new Error("Set SEED_DEMO_PASSWORD (at least 8 characters) first.");

const suppliers = [
  {
    name: "Bosphorus Venues",
    kind: "place",
    email: "venues@demo.example",
    about:
      "Family-run venues along the Bosphorus and in the old city, with an on-site host for every ceremony.",
    listings: [
      {
        title: "Bosphorus garden terrace",
        category: "Venues",
        price: 85000,
        stock: 1,
        capacity: 250,
        description:
          "Waterfront garden with a covered terrace, chairs and ceremony arch for one full day.",
      },
      {
        title: "Stone courtyard in Balat",
        category: "Venues",
        price: 42000,
        stock: 1,
        capacity: 90,
        description:
          "An intimate walled courtyard with string lights and an indoor hall in case of rain.",
      },
    ],
  },
  {
    name: "Golden Horn Quintet",
    kind: "performer",
    email: "band@demo.example",
    about:
      "Five musicians playing Turkish classics, jazz and dance-floor favourites at weddings since 2012.",
    listings: [
      {
        title: "Evening live set",
        category: "Bands",
        price: 38000,
        stock: 1,
        capacity: 1,
        description:
          "Three hours of live music with two breaks, including sound system and a first-dance request.",
      },
    ],
  },
  {
    name: "Peony & Thyme Florist",
    kind: "shop",
    email: "flowers@demo.example",
    about:
      "A small Cihangir flower studio working with seasonal blooms from local growers.",
    listings: [
      {
        title: "Hand-tied bridal bouquet",
        category: "Flowers",
        price: 3200,
        stock: 15,
        capacity: 1,
        description:
          "Seasonal peonies, roses and herbs, tied with silk ribbon and delivered on the day.",
      },
      {
        title: "Table centrepiece",
        category: "Flowers",
        price: 950,
        stock: 60,
        capacity: 1,
        description:
          "Low arrangement of garden roses and olive branches for a table of eight to ten.",
      },
    ],
  },
  {
    name: "Long Table Kitchen",
    kind: "shop",
    email: "kitchen@demo.example",
    about:
      "Cooks and pastry chefs preparing generous Anatolian menus and wedding cakes for up to 300 guests.",
    listings: [
      {
        title: "Anatolian wedding dinner",
        category: "Catering",
        price: 950,
        stock: 1,
        capacity: 300,
        description:
          "Meze, two mains, service staff and tableware. Vegetarian and gluten-free menus available.",
      },
      {
        title: "Tiered cake & dessert table",
        category: "Pastry",
        price: 180,
        stock: 3,
        capacity: 300,
        description:
          "Custom wedding cake with baklava and petit fours, including tasting and set-up.",
      },
    ],
  },
  {
    name: "Lavender Hill Farm",
    kind: "place",
    email: "farm@demo.example",
    city: "Izmir",
    about:
      "A working lavender farm with a stone barn and open-air ceremony lawn.",
    listings: [
      {
        title: "Lavender field ceremony",
        category: "Venues",
        price: 56000,
        stock: 1,
        capacity: 180,
        description:
          "Open-air ceremony between the lavender rows, with benches, arch and parking.",
      },
      {
        title: "Restored stone barn",
        category: "Venues",
        price: 38000,
        stock: 1,
        capacity: 120,
        description:
          "A heated stone barn with long tables, a dance floor and a small kitchen.",
      },
    ],
  },
  {
    name: "Cave Terrace Weddings",
    kind: "place",
    email: "caves@demo.example",
    city: "Nevsehir",
    about:
      "Cave rooms and a valley-view terrace for small weddings in Cappadocia.",
    listings: [
      {
        title: "Sunrise valley terrace",
        category: "Venues",
        price: 64000,
        stock: 1,
        capacity: 60,
        description:
          "A private terrace over the valley for a sunrise ceremony and breakfast.",
      },
    ],
  },
  {
    name: "DJ Night Ferry",
    kind: "performer",
    email: "dj@demo.example",
    city: "Istanbul",
    about:
      "A wedding DJ mixing Turkish pop, disco and house, with lights and sound included.",
    listings: [
      {
        title: "Six-hour DJ set",
        category: "DJs",
        price: 22000,
        stock: 1,
        capacity: 1,
        description:
          "Dinner music and a full party set, with speakers, lights and a microphone.",
      },
    ],
  },
  {
    name: "Aegean Strings Duo",
    kind: "performer",
    email: "strings@demo.example",
    city: "Izmir",
    about: "Violin and cello for ceremonies, cocktails and quiet dinners.",
    listings: [
      {
        title: "Ceremony music for two strings",
        category: "Musicians",
        price: 14000,
        stock: 2,
        capacity: 1,
        description:
          "One hour of violin and cello, including the entrance and one song you choose.",
      },
    ],
  },
  {
    name: "Seven Hills Folk Dancers",
    kind: "performer",
    email: "dancers@demo.example",
    city: "Istanbul",
    about: "A folk dance group bringing halay, zeybek and horon to weddings.",
    listings: [
      {
        title: "Folk dance show",
        category: "Dancers",
        price: 18000,
        stock: 2,
        capacity: 1,
        description:
          "Eight dancers in regional costume for thirty minutes, then halay with your guests.",
      },
    ],
  },
  {
    name: "Atelier Tulip",
    kind: "shop",
    email: "dresses@demo.example",
    city: "Istanbul",
    about: "Bridal gowns and suits for hire, fitted in our Nisantasi studio.",
    listings: [
      {
        title: "Lace A-line gown",
        category: "Dresses",
        price: 12500,
        stock: 2,
        capacity: 1,
        description:
          "French lace gown with a detachable train, two fittings and cleaning included.",
      },
      {
        title: "Three-piece wool suit",
        category: "Suits & costumes",
        price: 5500,
        stock: 6,
        capacity: 1,
        description:
          "Navy or charcoal suit with waistcoat and tie, with one fitting included.",
      },
    ],
  },
  {
    name: "Old Road Classics",
    kind: "shop",
    email: "cars@demo.example",
    city: "Izmir",
    about: "Lovingly kept classic cars, each hired out with its own driver.",
    listings: [
      {
        title: "1960s white convertible",
        category: "Vehicles",
        price: 9500,
        stock: 1,
        capacity: 1,
        description:
          "A decorated classic convertible with a driver for up to eight hours.",
      },
    ],
  },
];

async function call(path, { body, cookie } = {}) {
  for (let attempt = 0; ; attempt++) {
    const response = await fetch(`${base}/api/${path}`, {
      method: body ? "POST" : "GET",
      headers: {
        "Content-Type": "application/json",
        Origin: origin,
        ...(cookie ? { Cookie: cookie } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    // Sign-in attempts are rate limited in production builds.
    if (response.status === 429 && attempt < 5) {
      await new Promise((resolve) => setTimeout(resolve, 11000));
      continue;
    }
    return { response, data: await response.json() };
  }
}
for (const {
  name,
  kind,
  email,
  city = "Istanbul",
  about,
  listings,
} of suppliers) {
  let session = await call("auth/sign-up/email", {
    body: { name, email, password },
  });
  if (!session.response.ok)
    session = await call("auth/sign-in/email", { body: { email, password } });
  if (!session.response.ok)
    throw new Error(`${email}: ${session.data.message ?? "sign-in failed"}`);
  const cookie = session.response.headers
    .getSetCookie()
    .map((value) => value.split(";")[0])
    .join("; ");
  const request = async (path, body) => {
    const { response, data } = await call(`weddings/${path}`, { body, cookie });
    if (!response.ok) throw new Error(`${email}: ${data.error}`);
    return data;
  };
  const { shops, listings: products } = await request("supplier");
  const shop =
    shops[0] ??
    (
      await request("shop-register", {
        name,
        kind,
        description: about,
        contact: email,
        city,
      })
    ).shop;
  const existing = products.map((product) => product.title);
  for (const listing of listings)
    if (!existing.includes(listing.title))
      await request("listing", {
        operation: "create",
        shopId: shop.id,
        publish: true,
        ...listing,
      });
  console.log(`${name}: ready (${email})`);
}

const types = {
  place: "Places",
  performer: "Bands and performers",
  shop: "Shops",
};
const lines = [
  "Demo logins made by scripts/seed-demo.mjs. For local use only.",
  `Sign in at ${origin}/sign-in`,
];
for (const [kind, title] of Object.entries(types)) {
  lines.push("", title);
  for (const { name, email } of suppliers.filter((s) => s.kind === kind))
    lines.push(
      `  ${name}`,
      `    email:    ${email}`,
      `    password: ${password}`,
    );
}
const folder = fileURLToPath(new URL("..", import.meta.url));
const file = fileURLToPath(new URL("../.seed-data", import.meta.url));
await writeFile(file, `${lines.join("\n")}\n`, { mode: 0o600 });
// The container runs as root; hand the file to whoever owns the project.
if (process.getuid?.() === 0) {
  const { uid, gid } = await stat(folder);
  await chown(file, uid, gid);
}
console.log("Logins saved to .seed-data");
