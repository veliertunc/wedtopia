// Creates sample suppliers and listings through the public API, for local demos only.
// Run: docker compose --profile demo run --rm seed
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
for (const { name, kind, email, about, listings } of suppliers) {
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
        city: "Istanbul",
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
