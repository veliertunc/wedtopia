import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { z } from "zod/v4";

import { and, desc, eq, gte, sql } from "@acme/db";
import { rentalListings } from "@acme/db/wedding-marketplace";

import type { SupplierMatch, SupplierSearch } from "./marketplace";
import type { Executor } from "./service-shared";
import { listingFields, withDetails } from "./catalog";
import { hostsGuests, liveCategories, serviceKind } from "./marketplace";
import { daySchema } from "./service-shared";

const searchInput = {
  categories: z
    .array(z.enum(liveCategories))
    .min(1)
    .max(5)
    .describe("Kinds of suppliers to look for"),
  city: z.string().trim().min(1).max(100).describe("City of the wedding"),
  day: daySchema.describe("Wedding day, YYYY-MM-DD"),
  guests: z.number().int().min(1).max(2000).describe("Number of guests"),
  budget: z
    .number()
    .int()
    .min(1)
    .max(100000000)
    .describe("The most the couple can spend, in TRY"),
  words: z
    .array(z.string().trim().min(1).max(30))
    .max(5)
    .describe("English words for the wished style, such as garden or jazz"),
};
export const searchSchema = z.object(searchInput);

const turkish = ["İIıĞğÜüŞşÖöÇç", "iiigguussoocc"] as const;
/** So "İzmir", "Izmir" and "izmir" are the same city. */
export const plain = (text: string) =>
  [...text]
    .map((c) => turkish[1][turkish[0].indexOf(c)] ?? c)
    .join("")
    .toLowerCase();

/** Published offers that are free that day, fit the guests and the budget. */
export async function searchSuppliers(
  { categories, city, day, guests, budget, words }: SupplierSearch,
  db: Executor,
): Promise<SupplierMatch[]> {
  const found = await Promise.all(
    [...new Set(categories)].map(async (category) => {
      const rows = await db
        .select(listingFields)
        .from(rentalListings)
        .where(
          and(
            eq(rentalListings.published, true),
            eq(rentalListings.category, category),
            sql`lower(translate(${rentalListings.city}, ${turkish[0]}, ${turkish[1]})) = ${plain(city)}`,
            hostsGuests(category)
              ? gte(rentalListings.capacity, guests)
              : undefined,
          ),
        )
        .orderBy(desc(rentalListings.createdAt))
        .limit(100);
      const listings = await withDetails(rows, day, db);
      const score = (listing: (typeof listings)[number]) => {
        const text = plain(
          `${listing.title} ${listing.businessName} ${listing.description}`,
        );
        return words.filter((word) => text.includes(plain(word))).length;
      };
      return listings
        .map((listing) => ({
          id: listing.id,
          shopId: listing.shopId,
          title: listing.title,
          businessName: listing.businessName,
          category: listing.category,
          city: listing.city,
          description: listing.description,
          price: listing.price,
          // Caterers and pastry firms quote per guest.
          estimate:
            serviceKind(category) === "deal"
              ? listing.price * guests
              : listing.price,
          photo: listing.photos[0] ?? null,
          available: listing.available ?? 0,
          score: score(listing),
        }))
        .filter((l) => l.available > 0 && l.estimate <= budget)
        .sort((a, b) => b.score - a.score)
        .slice(0, 4)
        .map(({ available: _available, score: _score, ...match }) => match);
    }),
  );
  return found.flat();
}

/** The supplier directory as an MCP server. It only reads what the site shows to everyone. */
function supplierServer(db: Executor) {
  const server = new McpServer({
    name: "wedtopia-suppliers",
    version: "1.0.0",
  });
  server.registerTool(
    "search_suppliers",
    {
      title: "Search wedding suppliers",
      description:
        "Finds published wedding places, bands and other performers, caterers, pastry firms, florists and rentals that are free on the day, fit the guests and stay within the budget. Returns up to four offers per category.",
      inputSchema: searchInput,
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async (search) => {
      const suppliers = await searchSuppliers(search, db);
      return {
        content: [{ type: "text", text: JSON.stringify(suppliers) }],
        structuredContent: { suppliers },
      };
    },
  );
  return server;
}
/** Answers one MCP request over HTTP; there are no sessions to keep. */
export async function supplierMcp(request: Request, db: Executor) {
  const server = supplierServer(db);
  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
  });
  await server.connect(transport);
  try {
    return await transport.handleRequest(request);
  } finally {
    await server.close();
  }
}
/** An MCP client for the assistant, connected to the same server inside this process. */
export async function supplierClient(db: Executor) {
  const server = supplierServer(db);
  const client = new Client({ name: "wedtopia-assistant", version: "1.0.0" });
  const [ours, theirs] = InMemoryTransport.createLinkedPair();
  await Promise.all([server.connect(theirs), client.connect(ours)]);
  return client;
}
