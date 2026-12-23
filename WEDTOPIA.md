# Wedtopia

## Stack analysis

This is an existing create-t3-turbo monorepo, using pnpm workspaces and Turborepo. Next.js 16 / React 19 supplies the web client, TanStack Start supplies the gateway on port 3001, and Expo SDK 54 / React Native 0.81 supplies the mobile client. Tailwind CSS 4 and NativeWind are already installed. PostgreSQL is accessed through Drizzle, using `@vercel/postgres` for hosted databases or `pg` for an ordinary server (`POSTGRES_DRIVER=node-postgres`). Better Auth provides email/password accounts and optional Discord OAuth alongside shared tRPC, Zod validators, and UI tooling.

Wedtopia keeps the existing stack, authentication and tRPC routers. Web and mobile screens live at `/weddings`. The web design uses scoped CSS alongside the existing Tailwind setup; mobile uses React Native styles. Shared planning modules and booking logic are accessed through pnpm workspace package exports.

## Workspace modules

Applications and tests import shared code through public package entry points:

| Import                           | Responsibility                                                    |
| -------------------------------- | ----------------------------------------------------------------- |
| `@acme/api`                      | Existing server tRPC router and inferred types                    |
| `@acme/api/weddings/domain`      | Client-safe catalog, plans, matching and installment calculations |
| `@acme/api/weddings/marketplace` | Client-safe rental/request types and booking rules                |
| `@acme/api/weddings/readiness`   | Shared service-status types and readiness assessment              |
| `@acme/api/weddings/saved-plans` | Saved-plan, request-history and place-result types                |
| `@acme/api/weddings/service`     | Server-only booking service, called by the TanStack gateway       |
| `@acme/db/weddings`              | Wedding plan, sample-request and usage tables                     |
| `@acme/db/wedding-marketplace`   | Shop, listing, reservation and deal tables                        |
| `@acme/db/client`                | Existing PostgreSQL/Drizzle client                                |

The client-safe entry points do not import the server router, authentication or database client. Package exports follow the repository's existing convention: TypeScript declarations in `dist/`, runtime source in `src/`. Expo declares `@acme/api` in runtime dependencies; root tests declare their workspace dependencies explicitly. Files within one package can use ordinary relative imports; package consumers use `@acme/...` exports.

After installing dependencies, build the shared declarations with the existing dependency graph:

```powershell
pnpm exec turbo run build --filter=@acme/api...
```

## Run with Docker

| Service        | Purpose                                                     | Local address    |
| -------------- | ----------------------------------------------------------- | ---------------- |
| `db`           | PostgreSQL 17, stored in the `db-data` volume               | `127.0.0.1:5433` |
| `migrate`      | Applies `packages/db/drizzle-weddings`, then exits          |                  |
| `ollama`       | Runs the assistant's language model, kept in `ollama-data`  |                  |
| `ollama-model` | Downloads that model once, then exits                       |                  |
| `gateway`      | TanStack Start API: bookings, deals, AI, places             | `localhost:3001` |
| `web`          | Next.js web app and browser sign-in                         | `localhost:3000` |
| `seed`         | Optional sample suppliers (`demo` profile, never automatic) |                  |

Copy `.env.docker.example` to `.env`, set `POSTGRES_PASSWORD` and `AUTH_SECRET`, then:

```powershell
docker compose up --build --detach
```

Open `http://localhost:3000`. To add sample suppliers, set `SEED_DEMO_PASSWORD` in `.env` and run:

```powershell
docker compose --profile demo run --rm seed
```

This registers three places, four bands or performers and four shops with sample listings, and saves their logins to `.seed-data`. They all share the `SEED_DEMO_PASSWORD`. Git and Docker builds ignore the file. Running it again adds only what is missing.

Do not run it against a public deployment.

### Wedding assistant

**Your wedding, imagined** and **Let's dream it up** open a chat that suggests real listings. It needs no key: the `ollama` container runs a small model on this computer, and what couples write stays here unless you also configure paid models. The first start downloads the Ollama image and the model (several GB); until then the chat says that the model is still downloading. Set `OLLAMA_MODEL` in `.env` to use another [Ollama model](https://ollama.com/library), for example a larger one that writes better answers. To leave the container out, set `OLLAMA_URL=` (empty) and stop `ollama`.

A graphics card is recommended. On a four-core laptop the model took 2 to 12 seconds per answer on a GTX 1050 (4 GB), but over a minute for one sentence on the processor alone, where the chat may give up waiting. With an NVIDIA card, add this to `.env` and start again:

```
COMPOSE_PATH_SEPARATOR=:
COMPOSE_FILE=compose.yaml:compose.gpu.yaml
```

How an answer is made:

1. The model turns the couple's message into arguments for the `search_suppliers` tool: categories, city, day, guests, budget and style words. Anything they leave out comes from their plan, and so does a city or day that the model gives but the couple never mentioned.
2. The gateway runs that tool on its MCP server. It returns published listings that are free on the day, fit the guests and stay within the budget, at most four per category.
3. The model chooses one offer per category and explains why. It can only choose from the results; names, prices and links come from the database.

The same MCP server is open to other MCP clients at `http://localhost:3001/api/weddings/mcp` (Streamable HTTP). It is read-only and returns only what the site shows to everyone.

Ports are published on loopback only. For a public deployment, put an HTTPS reverse proxy in front and set `WEB_URL` and `GATEWAY_URL` to the public addresses. Both must use the same scheme, because the session cookie name depends on it. `POSTGRES_PASSWORD` is only applied when the volume is first created. The Expo app is not containerized.

## Run without Docker

With the repository's existing dependencies installed and Node 22.21 or newer within Node 22, start the web and gateway together:

```powershell
node scripts/dev-weddings.mjs --demo
# Once your original .env is configured and the wedding schema is applied:
node scripts/dev-weddings.mjs
```

The demo runs device-only inspiration planning and disables database access and paid integrations in its child processes. The live marketplace displays a setup message rather than pretending to have an empty catalog. The launcher uses the additive gateway configuration, supplies the existing Tailwind plugin path, sets matching local origins and ports, and stops its own child processes together. Ports can be changed with `--web-port=3100 --gateway-port=3101`. It binds only to loopback; use the separate Expo/network instructions below for a physical phone.

This machine originally ran Node 26, outside the declared Node 22 engine range. A portable Node 22.21.0 executable was downloaded to the ignored workspace cache and verified against the [official Node.js SHA-256 manifest](https://nodejs.org/dist/v22.21.0/SHASUMS256.txt). The system installation was not changed. On this checkout you can use:

```powershell
.\.cache\wedtopia\node22\node.exe scripts/dev-weddings.mjs --demo
```

The cached executable is local setup, not a tracked project dependency; other checkouts should use their normal Node 22 installation.

Install the repository's existing dependencies with its pinned pnpm version if necessary. Copy the existing `.env.example` to `.env` and set the PostgreSQL URL and `AUTH_SECRET`. For an ordinary PostgreSQL server also set `POSTGRES_DRIVER=node-postgres`. Then apply the committed migrations:

```powershell
pnpm db:migrate
```

After changing a table, run `pnpm -F @acme/db generate:weddings`, review the generated SQL and commit it. The first migration creates every table, so for a database that already has some of them, establish a migration baseline first.

Start the gateway using the **new** configuration so the original generated route tree stays intact:

```powershell
cd apps/tanstack-start
pnpm with-env vite --config vite.weddings.config.ts
```

In separate terminals:

```powershell
pnpm --filter @acme/nextjs dev
pnpm --filter @acme/expo dev
```

Open the web app at `http://localhost:3000/weddings`. Open `/weddings` using Expo Router in the development client. On a physical mobile device set `EXPO_PUBLIC_WEDDINGS_GATEWAY_URL` to a reachable gateway URL and start Vite with `--host` on your trusted development network. The existing mobile home screen is preserved.

The additive Vite configuration writes `src/weddings-routeTree.gen.ts` and redirects the starter router's import during compilation. The original `src/routeTree.gen.ts` and `vite.config.ts` remain unchanged. Use this configuration for gateway builds too: `pnpm with-env vite build --config vite.weddings.config.ts`. The ordinary starter command regenerates the original tree and should not be used when preserving that file is required.

## Service configuration

See `.env.weddings.example` for additional variables. Merge values into your environment; do not replace the existing environment configuration.

- `WEDDINGS_GATEWAY_URL`: server-only Next.js proxy destination. Defaults to `http://localhost:3001`.
- `WEDDINGS_ALLOWED_ORIGINS`: exact comma-separated browser origins. Match the deployed web and gateway origins.
- `EXPO_PUBLIC_WEDDINGS_GATEWAY_URL`: public gateway URL for mobile. Contains no credentials.
- `GOOGLE_MAPS_API_KEY`: server-only key with Places API (New) enabled and appropriate restrictions. Place search uses a field mask and returns Google Maps links and attribution.
- `UBER_CLIENT_ID`: optional identifier in the gateway's transport handoff. Uber controls fare review and final ride confirmation. No privileged ride-booking API is assumed; browser and mobile venue links use Uber universal links.
- `OLLAMA_URL` and `OLLAMA_MODEL`: the local assistant model. Visitors may use it without an account and share ten questions per minute. Compose sets both.
- `WEDDINGS_AI_MODELS`: optional paid models for signed-in users, next to the local one. JSON configuration for OpenAI Responses, Anthropic Messages, and other OpenAI-compatible providers. The provider's key is read from the named server environment variable. Specify an HTTPS `baseUrl` for compatible providers. Never put secrets in this JSON or public environment variables.
- `WEDDINGS_ENABLE_SAMPLE_REQUESTS`: defaults off. Set `true` only to exercise sample availability requests; these are not real vendor reservations.

Model identifiers and cost weights are deployment configuration, not frozen claims about current provider pricing. Confirm model availability in your provider account. Auto routing sorts by `inputCost + outputCost`, then the least number of previous attempts among ties. Weights are a ranking heuristic, not an exact token-price estimate or spend cap. Attempts are stored in PostgreSQL; automatic routing tries the next configured model after provider failure. Manual selection stays on the chosen model. Each call is limited to 1,000 output tokens and a 25-second provider timeout. Gateway users have a durable per-minute request limit. Clean up obsolete `limit:*` rows periodically; retain model count rows.

## Authentication

Browsing is public. Everything else needs an account: people join with an email address and password, or with Discord when both Discord variables are set. Signed-out visitors see **Sign in** and **Sign up** in the header; everyone else has a profile menu there with their saved favorites and **Sign out**. Favorites are kept in the browser, not in the account. `/register` offers a couple account or a business account: a place (`/places/register`), a band or other performer (`/bands/register`) or a shop (`/shops/register`). Each business form creates the account and its business (a `wedding_shops` row) together. An account that owns a business can no longer place orders, and an account that already has wedding requests cannot register one. The business's `kind` sets the wording and default category, not what it may list, and can be changed under Details. The browser signs in on the web app; the gateway validates the same session cookie, so `AUTH_SECRET` and the database must be the same for both. Mobile signs in against the gateway through its own Better Auth client.

`AUTH_BASE_URL` is each app's own public origin outside Vercel. Email addresses are not verified and there is no password reset yet, because no email provider is configured. For that reason password and Discord accounts are never merged automatically.

The starter allows `expo://`. Register `<AUTH_BASE_URL>/api/auth/callback/discord` with Discord. For production across unrelated hostnames, serve gateway authentication through a shared origin or configure an appropriate authentication domain strategy. This implementation does not silently relax the original authentication settings.

## What works

- Responsive inspiration catalog: venues, vehicles, installations, equipment, wedding dresses, suits/costumes, flowers, catering and pastry; category/search/sort and web favorites.
- Local wedding drafts, rental bundle selection and removal, budget tracking, deterministic city/capacity/budget matching, and a JSON export on web.
- Exact-cent installment estimates for 1, 3, 6 or 12 payments. No financing or payment is executed.
- Authenticated PostgreSQL plan storage and opt-in sample availability requests with server-calculated totals, validation and idempotency.
- Web and mobile account panels reopen saved celebrations and show request history. Saving an opened plan updates that celebration after a gateway ownership check. A separate celebration can be started explicitly.
- A persistent text box during the session, manual model switching, recent conversation context and automatic provider fallback.
- Live Google Places search on web and mobile when configured, plus area links and Uber ride handoff. The mobile Places tab uses the authenticated gateway and displays attribution.

## Three ways to book

| Category                                          | How it works                                                                            | `stock` means |
| ------------------------------------------------- | --------------------------------------------------------------------------------------- | ------------- |
| Venues, vehicles, equipment, installations, dress | **Rental**: request a day, supplier confirms                                            | units per day |
| Flowers                                           | **Order**: quantity, delivery address and time, supplier confirms                       | items per day |
| Catering, Pastry                                  | **Deal**: couple sends a brief, supplier offers a total, then accept, counter or cancel | events a day  |

`serviceKind()` in `@acme/api/weddings/marketplace` is the single definition of this mapping. Deal prices are per guest and only a guide; the agreed total comes from the negotiation. Neither side can accept its own price, and each decision names the `revision` the person was looking at, so an offer cannot be accepted after it changed. Accepting checks the number of events already agreed that day under a lock on the listing. Every step is kept in `wedding_deal_events`.

Suppliers see the couple's name with each request. They see the email address only once the booking is confirmed or the deal is agreed. "My requests" totals confirmed bookings and agreed deals against the budget planned on that device.

## Web routes

| Route                                                    | Purpose                                                                            |
| -------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| `/`                                                      | Goes to `/dashboard` for a signed-in business, otherwise to `/weddings`            |
| `/places`                                                | Ceremony places; filter by `ceremonyDate`, `city` and `guests`                     |
| `/places/[id]`                                           | One place                                                                          |
| `/places/[id]/book`                                      | Add the place to the cart; accepts `?ceremonyDate=` and `guests=`                  |
| `/shops`                                                 | Every other shop; filter by `category` and `city`                                  |
| `/shops/[shopId]`                                        | One shop with its description and products                                         |
| `/shops/[shopId]/products/[productId]/purchase`          | Add a product or service to the cart                                               |
| `/cart`                                                  | Items in the cart                                                                  |
| `/cart/purchase`                                         | Sign in and place the order                                                        |
| `/weddings`                                              | Planner and inspiration collection                                                 |
| `/weddings/marketplace`                                  | My requests                                                                        |
| `/bands`                                                 | Bands, DJs, musicians and dancers; filter by `ceremonyDate`, `city` and `category` |
| `/bands/[id]`, `/bands/[id]/book`                        | One act, and adding it to the cart with an address and start time                  |
| `/sign-in`                                               | Sign in, then continue to the dashboard or to the couple's requests                |
| `/register`, `/register/couple`                          | Choose a kind of account; register as a couple                                     |
| `/places/register`, `/bands/register`, `/shops/register` | Register a business                                                                |
| `/dashboard`                                             | Shop overview: requests to answer, upcoming dates, sales                           |
| `/dashboard/products`                                    | Search, publish, hide, duplicate and delete products                               |
| `/dashboard/products/new`, `/[id]`                       | Add (optionally `?copy=<id>`) or edit a product                                    |
| `/dashboard/orders`                                      | Confirm orders and negotiate deals                                                 |
| `/dashboard/profile`                                     | Shop name, description, contact and city                                           |

Next.js requires one parameter name per path level, so the shop folder is `[shopId]` everywhere. The pages live in `apps/nextjs/src/app/(storefront)` and render catalogue data on the server.

The cart is kept on the device (`localStorage`), so nobody needs an account until checkout. `POST checkout` sends the whole cart in one transaction: every item is requested or none is. Each item's key is its idempotency key, so retrying never orders twice. The server uses its own prices and rejects the order if the total on screen differs. Checkout does **not** charge anyone: it creates pending requests that suppliers confirm, and catering or pastry items start a deal. The Expo app still uses its single-screen request flow.

## Supplier marketplace

The live marketplace is separate from the sample inspiration collection. Couples browse `/places` and `/shops` on the web, or **Browse supplier rentals** in Expo. Shops manage their products in the web **dashboard** and choose when to publish or hide each one. The database stores supplier-owned listings and daily reservation requests. Listings are supplier-entered, not independently verified.

After applying the additive schema configuration, these gateway endpoints are available:

- `GET marketplace?day=YYYY-MM-DD&city=Istanbul&category=Flowers`: published listings with remaining confirmed inventory for that day. `kind=performer` finds all kinds of performers. Day, city, category and kind are optional; `available` is only returned with a day. Returns the latest 100 matches; no sample fallback.
- `GET supplier`: everything on the signed-in shop's dashboard. Open requests come first.
- `POST shop-register`: register the account's one business, with `kind` `place`, `performer` or `shop` (default). Repeating it with the same name returns the same business.
- `GET product?id=&day=`, `GET shops?city=&category=`, `GET shop?id=&day=`: public details behind the storefront pages.
- `GET photo?id=`: one product photo, cached permanently.
- `POST photo-add`: add a photo to an owned product, as base64 `data` or `copyOf` another of the shop's photos.
- `POST photo-order`: save the order of a product's photos, cover first, and delete those left out.
- `POST checkout`: place every cart item, or none.
- `POST shop-profile`: update the name, description, contact and city of an owned shop. Name and contact are copied to its products.
- `GET deals`: the signed-in couple's deals with their negotiation history.
- `POST deal-request`: ask a catering or pastry supplier for an offer, with a client idempotency key.
- `POST deal-decision`: `offer`, `counter`, `accept`, `decline` or `cancel`, with the `revision` being answered.
- `POST listing`: `create` (hidden unless `publish` is true), `update`, `publish` or `archive` up to 100 `ids`, or `delete` a product nobody has requested.
- `GET bookings`: the signed-in renter's request history.
- `POST ai`: `message`, `plan`, `history` and `model`; returns `text`, the `search` that was made, `suggestions` with one `best` offer, a `reason` and `others` per category, and `missing` categories.
- `POST mcp`: the `search_suppliers` tool for MCP clients.
- `GET readiness`: a database-only readiness check (200 when ready, 503 otherwise). It checks the wedding tables' required columns, times out after eight seconds, coalesces requests for ten seconds, and never returns connection details or raw provider errors. It does not certify OAuth, payments or external AI/Maps services. Web and Expo show an ordinary service-status message with a retry action when live rentals are unavailable.
- `POST reservation`: request one day and an integer quantity, with a client idempotency key. Flowers also need `deliveryAddress` and `deliveryTime`.
- `POST booking-decision`: suppliers confirm/decline pending requests; renters cancel pending requests.

Request creation snapshots the rental title, business name, public contact details and price. The server calculates the total. Reusing a request key for different details returns a conflict. Pending requests do not reserve stock. Supplier confirmation runs in a database transaction, locks the listing first, and checks confirmed units for the requested day before changing status. Archiving removes a listing from discovery without deleting its reservation history. Edits apply to new requests only, because each request keeps its own title and price. The category is fixed, since it decides how requests work. Confirmed cancellations require direct supplier agreement and are not automated.

A product has up to 8 photos, stored in PostgreSQL (`wedding_photos`) so no file storage service is needed. The browser resizes each to at most 1600 pixels and 1 MB before upload, which also removes camera metadata. The server accepts JPEG, PNG and WebP by checking the file's own signature. Photo ids are random and photos are public to anyone who has the id, including those of hidden products. Plan for database size and backups; move the bytes to object storage if a site grows to many thousands of photos.

No real listings are seeded or published during development. The marketplace needs the existing PostgreSQL and authentication configuration, but no paid external API to manage inventory. No payments are collected. Supplier verification, contracts, delivery tracking, fitting appointments, deposits, refunds, tax, payouts and multi-day rentals remain outside this implementation.

## Boundaries before launch

The inspiration catalog, prices and coordinates are illustrative; coordinates identify general areas, not verified suppliers. Remote Unsplash imagery is used as visual illustration. The supplier marketplace has separate persistent inventory and supplier-confirmed daily reservations. Vendor verification, deposits, cancellation policies, payment-provider financing, refunds, supplier payouts and cross-device draft reconciliation still need product-specific provider integrations. Sample requests are disabled by default. The application never claims a payment occurred.

No keys, database URL or OAuth credentials are supplied. Offline draft planning works without those services; the root layouts still require the starter environment to launch normally. Live integrations require account credentials and have not been verified against paid provider accounts.

## Checks

```powershell
node --test tests/weddings.test.mjs tests/weddings-drafts.test.mjs tests/weddings-marketplace.test.mjs tests/weddings-readiness.test.mjs
node node_modules/typescript/bin/tsc --noEmit -p apps/nextjs/tsconfig.json
node node_modules/typescript/bin/tsc --noEmit -p apps/tanstack-start/tsconfig.json
node node_modules/typescript/bin/tsc --noEmit -p apps/expo/tsconfig.json
```

Run gateway generation once with the additive Vite configuration before checking its types. Node 22.21 supports TypeScript stripping for the domain tests.

### Isolated PostgreSQL integration checks

```powershell
# Validate generated DDL and load the production marketplace without connecting to a database:
node tests/run-weddings-integration.mjs --prepare-only
# With a running Docker Linux engine:
node tests/run-weddings-integration.mjs
```

The runner uses the already-locked `tsx` development tool and the existing Drizzle / Vercel PostgreSQL driver. Each suite creates its own uniquely named, loopback-only, disposable PostgreSQL 17 container with no mounted volumes, so the suites run in parallel. DDL is generated directly from the actual Drizzle schema. A test-only loopback WebSocket bridge supports the driver's transport. The runner overrides the child process's database URL with a localhost sentinel and never connects to the application's database or reads an application `.env` file. Fixture cleanup removes only the container it created.

The integration suite calls the production marketplace handler with an injected isolated database and covers listing ownership, publication, server-calculated totals, concurrent idempotent requests, unauthorized decisions, concurrent stock confirmations, cancellation rules, request history after archiving, flower orders, deal negotiation and concurrent deal acceptance. It does not bypass authentication in the deployed gateway; OAuth/session behavior is outside this direct service test. An unavailable Docker engine fails the suite rather than reporting skipped or passed database checks.

The assistant's search, MCP endpoint and handling of bad model answers are covered with a scripted stand-in for the model.

Tests cover installment rounding and precision limits, rental matching, draft restoration and Google Maps links. AI and Google paid calls, Discord OAuth and native-device rendering need service configuration and are not covered.

Official integration references: [TanStack server routes](https://tanstack.com/start/latest/docs/framework/react/guide/server-routes), [OpenAI Responses](https://developers.openai.com/api/reference/responses/overview), [Anthropic Messages](https://platform.claude.com/docs/en/api/overview), [Google Places text search](https://developers.google.com/maps/documentation/places/web-service/text-search), [Uber deep links](https://developer.uber.com/docs/riders/ride-requests/tutorials/deep-links/introduction).
