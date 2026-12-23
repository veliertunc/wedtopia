import { z } from "zod/v4";

import { adviseCouple, supplierMcp } from "@acme/api/weddings/assistant";
import {
  initialPlan,
  rentals,
  suitsGuests,
  totalFor,
  uberLink,
} from "@acme/api/weddings/domain";
import {
  catalogActions,
  marketplace,
  MarketplaceError,
  readPhoto,
} from "@acme/api/weddings/service";
import { and, desc, eq, sql } from "@acme/db";
import { db } from "@acme/db/client";
import {
  weddingAiUsage,
  weddingPlans,
  weddingRequests,
} from "@acme/db/weddings";

import { auth } from "../auth/server";
import { weddingReadiness } from "./readiness";

const planSchema = z.object({
  names: z.string().trim().min(1).max(120),
  date: z.iso
    .date()
    .refine(
      (value) => value >= new Date().toISOString().slice(0, 10),
      "Choose a future wedding date",
    ),
  city: z.enum(["Istanbul", "Izmir"]),
  guests: z.number().int().min(2).max(2000),
  budget: z.number().int().min(1000).max(100000000),
  style: z.string().max(200),
  rentalIds: z
    .array(z.enum(rentals.map((r) => r.id) as [string, ...string[]]))
    .max(30)
    .refine((ids) => new Set(ids).size === ids.length),
  months: z.union([z.literal(1), z.literal(3), z.literal(6), z.literal(12)]),
});
const modelSchema = z.object({
  id: z.string().min(1),
  provider: z.enum(["openai", "anthropic", "compatible"]),
  model: z.string().min(1),
  inputCost: z.number().nonnegative(),
  outputCost: z.number().nonnegative(),
  keyEnv: z.string().min(1),
  baseUrl: z.url().optional(),
});
interface Model extends Omit<z.infer<typeof modelSchema>, "provider"> {
  provider: z.infer<typeof modelSchema>["provider"] | "ollama";
}
/** The model in the `ollama` container. It is free, so visitors may use it too. */
function localModel(): Model | undefined {
  const { OLLAMA_URL: baseUrl, OLLAMA_MODEL: model } = process.env;
  return baseUrl && model
    ? {
        id: "local",
        provider: "ollama",
        model,
        inputCost: 0,
        outputCost: 0,
        keyEnv: "",
        baseUrl,
      }
    : undefined;
}
function models(): Model[] {
  const configured = z
    .array(modelSchema)
    .parse(JSON.parse(process.env.WEDDINGS_AI_MODELS ?? "[]"));
  const local = localModel();
  return [
    ...(local ? [local] : []),
    ...configured.filter((model) => !!process.env[model.keyEnv]),
  ];
}
function json(data: unknown, status = 200) {
  return Response.json(data, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}
class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
// Durable fixed-window limit shared by every gateway worker; fail closed if DB is unavailable.
async function limit(userId: string, action: string, maximum: number) {
  const key = `limit:${action}:${userId}:${Math.floor(Date.now() / 60000)}`;
  const [row] = await db
    .insert(weddingAiUsage)
    .values({ model: key, calls: 1 })
    .onConflictDoUpdate({
      target: weddingAiUsage.model,
      set: { calls: sql`${weddingAiUsage.calls} + 1` },
    })
    .returning();
  if (!row || row.calls > maximum)
    throw new HttpError(
      429,
      "Too many requests. Please try again in a minute.",
    );
}
async function askLocalModel(
  model: Model,
  instructions: string,
  input: string,
  schema: Record<string, unknown>,
): Promise<string> {
  const response = await fetch(new URL("/api/chat", model.baseUrl), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: model.model,
      stream: false,
      think: false,
      // Ollama only lets the model write JSON that fits this schema.
      format: schema,
      options: { temperature: 0, num_predict: 700 },
      messages: [
        { role: "system", content: instructions },
        { role: "user", content: input },
      ],
    }),
    // Without a graphics card, the first answer also has to load the model.
    signal: AbortSignal.timeout(110000),
  });
  if (response.status === 404)
    throw new HttpError(
      503,
      "The assistant is still downloading its model. Please try again in a few minutes.",
    );
  if (!response.ok) throw new Error(`Ollama returned ${response.status}`);
  const data = (await response.json()) as { message?: { content?: string } };
  return data.message?.content ?? "";
}
async function askModel(
  model: Model,
  task: string,
  prompt: string,
  schema: Record<string, unknown>,
): Promise<string> {
  if (model.provider === "ollama")
    return askLocalModel(model, task, prompt, schema);
  const key = process.env[model.keyEnv]!;
  const instructions = `${task}\nFollow this JSON schema: ${JSON.stringify(schema)}`;
  const base =
    model.provider === "anthropic"
      ? "https://api.anthropic.com/v1"
      : model.provider === "openai"
        ? "https://api.openai.com/v1"
        : model.baseUrl;
  if (!base || !base.startsWith("https://"))
    throw new Error("Invalid model base URL");
  const endpoint =
    model.provider === "anthropic"
      ? "messages"
      : model.provider === "openai"
        ? "responses"
        : "chat/completions";
  const body =
    model.provider === "anthropic"
      ? {
          model: model.model,
          max_tokens: 1000,
          system: instructions,
          messages: [{ role: "user", content: prompt }],
        }
      : model.provider === "openai"
        ? {
            model: model.model,
            instructions,
            input: prompt,
            max_output_tokens: 1000,
            store: false,
          }
        : {
            model: model.model,
            max_tokens: 1000,
            messages: [
              { role: "system", content: instructions },
              { role: "user", content: prompt },
            ],
          };
  const response = await fetch(`${base.replace(/\/$/, "")}/${endpoint}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(model.provider === "anthropic"
        ? { "x-api-key": key, "anthropic-version": "2023-06-01" }
        : { Authorization: `Bearer ${key}` }),
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(25000),
  });
  if (!response.ok) throw new Error(`Provider returned ${response.status}`);
  const data = (await response.json()) as {
    content?: { type: string; text?: string }[];
    output?: { content?: { type: string; text?: string }[] }[];
    choices?: { message?: { content?: string } }[];
  };
  const text =
    model.provider === "anthropic"
      ? data.content
          ?.filter((x) => x.type === "text")
          .map((x) => x.text)
          .join("\n")
      : model.provider === "openai"
        ? data.output
            ?.flatMap((x) => x.content ?? [])
            .filter((x) => x.type === "output_text")
            .map((x) => x.text)
            .join("\n")
        : data.choices?.[0]?.message?.content;
  if (!text) throw new Error("Empty model response");
  return text;
}
function checkOrigin(request: Request) {
  const origin = request.headers.get("origin");
  const allowed = (
    process.env.WEDDINGS_ALLOWED_ORIGINS ??
    "http://localhost:3000,http://localhost:3001"
  ).split(",");
  if (origin && !allowed.includes(origin))
    throw new HttpError(403, "Origin not allowed");
}
export async function gateway(request: Request): Promise<Response> {
  try {
    const url = new URL(request.url);
    const action = url.pathname.replace(/^\/api\/weddings\/?/, "");
    if (request.method === "GET" && action === "readiness")
      return await weddingReadiness();
    if (request.method === "GET" && catalogActions.includes(action)) {
      const result = await marketplace(action, null, null, url);
      return json(result.data, result.status);
    }
    if (action === "mcp") {
      // The public directory for any MCP client. Each request stands alone.
      if (request.method !== "POST")
        throw new HttpError(405, "Method not allowed");
      checkOrigin(request);
      if (Number(request.headers.get("content-length") ?? 0) > 24000)
        throw new HttpError(413, "Request too large");
      return await supplierMcp(request, db);
    }
    if (request.method === "GET" && action === "photo") {
      const photo = await readPhoto(url.searchParams.get("id"), db);
      return new Response(new Uint8Array(photo.data), {
        headers: {
          "Content-Type": photo.type,
          // A photo never changes under its id.
          "Cache-Control": "public, max-age=31536000, immutable",
          "X-Content-Type-Options": "nosniff",
        },
      });
    }
    if (request.method === "GET" && action === "catalog")
      return json({ rentals, demo: true, currency: "TRY" });
    if (request.method === "GET" && action === "models")
      return json({
        models: models().map(
          ({ id, provider, model, inputCost, outputCost }) => ({
            id,
            provider,
            model,
            inputCost,
            outputCost,
          }),
        ),
      });
    const marketActions = [
      "supplier",
      "bookings",
      "listing",
      "reservation",
      "booking-decision",
      "deals",
      "deal-request",
      "deal-decision",
      "shop-profile",
      "shop-register",
      "photo-add",
      "photo-order",
      "checkout",
    ];
    const readable = ["plans", "requests", "supplier", "bookings", "deals"];
    const supported = [
      "plans",
      "requests",
      "ai",
      "places",
      "transport",
      ...marketActions,
    ];
    if (!supported.includes(action))
      throw new HttpError(404, "Endpoint not found");
    if (
      request.method !== "POST" &&
      !(request.method === "GET" && readable.includes(action))
    )
      throw new HttpError(405, "Method not allowed");
    if (request.method === "POST") {
      checkOrigin(request);
      if (!request.headers.get("content-type")?.includes("application/json"))
        throw new HttpError(415, "Send JSON");
    }
    const session = await auth.api.getSession({ headers: request.headers });
    // Visitors can ask the local assistant; everything else needs an account.
    const guest = !session && action === "ai" && !!localModel();
    if (!session && !guest)
      throw new HttpError(
        401,
        "Sign in to the gateway to use live services. Your local plan is still saved on this device.",
      );
    if (session)
      await limit(
        session.user.id,
        action,
        action === "ai" ? 8 : action === "photo-add" ? 60 : 30,
      );
    // Visitors share one allowance, so they cannot keep the model busy.
    else await limit("guests", action, 10);
    if (request.method === "GET" && session) {
      if (marketActions.includes(action)) {
        const result = await marketplace(action, session.user.id, null, url);
        return json(result.data, result.status);
      }
      if (action === "requests")
        return json({
          requests: await db
            .select()
            .from(weddingRequests)
            .where(eq(weddingRequests.userId, session.user.id))
            .orderBy(desc(weddingRequests.createdAt))
            .limit(50),
        });
      return json({
        plans: await db
          .select()
          .from(weddingPlans)
          .where(eq(weddingPlans.userId, session.user.id))
          .orderBy(desc(weddingPlans.createdAt))
          .limit(50),
      });
    }
    const raw = await request.text();
    // Photos arrive as base64, which is a third larger than the image.
    if (raw.length > (action === "photo-add" ? 1400000 : 24000))
      throw new HttpError(413, "Request too large");
    const body: unknown = JSON.parse(raw);
    if (action === "ai") {
      const input = z
        .object({
          message: z.string().trim().min(1).max(4000),
          plan: planSchema
            .optional()
            .default(() => planSchema.parse(initialPlan)),
          model: z.string().max(120).default("auto"),
          history: z
            .array(
              z.object({
                role: z.enum(["user", "assistant"]),
                text: z.string().max(6000),
              }),
            )
            .max(12)
            .default([]),
        })
        .parse(body);
      const usage = await db.select().from(weddingAiUsage);
      const counts = new Map(usage.map((row) => [row.model, row.calls]));
      const usable = session ? models() : models().filter((m) => !m.keyEnv);
      const candidates = usable
        .filter((m) => input.model === "auto" || input.model === m.id)
        .sort(
          (a, b) =>
            a.inputCost + a.outputCost - (b.inputCost + b.outputCost) ||
            (counts.get(a.id) ?? 0) - (counts.get(b.id) ?? 0) ||
            a.id.localeCompare(b.id),
        );
      if (!candidates.length)
        throw new HttpError(
          503,
          "No configured AI model is available. Add provider keys and WEDDINGS_AI_MODELS on the gateway.",
        );
      let problem: HttpError | undefined;
      for (const model of candidates) {
        // Reserve usage atomically before dispatch, so attempts are counted across workers.
        await db
          .insert(weddingAiUsage)
          .values({ model: model.id, calls: 1 })
          .onConflictDoUpdate({
            target: weddingAiUsage.model,
            set: { calls: sql`${weddingAiUsage.calls} + 1` },
          });
        try {
          const advice = await adviseCouple(
            input,
            async (instructions, data, schema) => {
              const text = await askModel(
                model,
                instructions,
                JSON.stringify(data),
                schema,
              );
              // Some models wrap their JSON in other text.
              return JSON.parse(
                text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1),
              ) as unknown;
            },
            db,
          );
          return json({ ...advice, model: model.id });
        } catch (error) {
          // Automatic selection tries the next configured provider.
          console.error(`Assistant model ${model.id} failed:`, error);
          if (error instanceof HttpError) problem = error;
        }
      }
      throw (
        problem ??
        new HttpError(502, "The assistant could not answer. Please try again.")
      );
    }
    if (!session) throw new HttpError(401, "Sign in to continue.");
    if (marketActions.includes(action)) {
      if (["supplier", "bookings", "deals"].includes(action))
        throw new HttpError(405, "Method not allowed");
      const result = await marketplace(action, session.user.id, body, url);
      return json(result.data, result.status);
    }
    if (action === "plans") {
      const plan = planSchema.parse(body);
      const { id } = z.object({ id: z.uuid().optional() }).parse(body);
      if (id) {
        const [saved] = await db
          .update(weddingPlans)
          .set({ data: plan })
          .where(
            and(
              eq(weddingPlans.id, id),
              eq(weddingPlans.userId, session.user.id),
            ),
          )
          .returning();
        if (!saved)
          throw new HttpError(
            404,
            "This saved wedding was not found in your account.",
          );
        return json({ plan: saved });
      }
      const [saved] = await db
        .insert(weddingPlans)
        .values({ userId: session.user.id, data: plan })
        .returning();
      return json({ plan: saved }, 201);
    }
    if (action === "requests") {
      if (process.env.WEDDINGS_ENABLE_SAMPLE_REQUESTS !== "true")
        throw new HttpError(
          503,
          "Supplier onboarding is not connected. This sample catalog can be used for planning only.",
        );
      const input = z
        .object({ plan: planSchema, idempotencyKey: z.uuid() })
        .parse(body);
      if (!input.plan.rentalIds.length)
        throw new HttpError(400, "Add at least one rental");
      const selected = rentals.filter((r) =>
        input.plan.rentalIds.includes(r.id),
      );
      if (
        selected.some(
          (r) =>
            r.city !== input.plan.city || !suitsGuests(r, input.plan.guests),
        )
      )
        throw new HttpError(
          400,
          "Choose rentals in your city with enough guest capacity",
        );
      const total = totalFor(input.plan.rentalIds);
      if (total > input.plan.budget)
        throw new HttpError(400, "This bundle exceeds your budget");
      await db
        .insert(weddingRequests)
        .values({
          userId: session.user.id,
          idempotencyKey: input.idempotencyKey,
          plan: input.plan,
          total,
        })
        .onConflictDoNothing();
      const [saved] = await db
        .select()
        .from(weddingRequests)
        .where(
          and(
            eq(weddingRequests.userId, session.user.id),
            eq(weddingRequests.idempotencyKey, input.idempotencyKey),
          ),
        );
      return json({ request: saved, demo: true }, 201);
    }
    if (action === "places") {
      const input = z
        .object({ query: z.string().trim().min(2).max(200) })
        .parse(body);
      if (!process.env.GOOGLE_MAPS_API_KEY)
        throw new HttpError(503, "Google Maps is not configured yet");
      const response = await fetch(
        "https://places.googleapis.com/v1/places:searchText",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-Goog-Api-Key": process.env.GOOGLE_MAPS_API_KEY,
            "X-Goog-FieldMask":
              "places.id,places.displayName,places.formattedAddress,places.location,places.googleMapsUri,places.attributions",
          },
          body: JSON.stringify({ textQuery: input.query, pageSize: 10 }),
          signal: AbortSignal.timeout(10000),
        },
      );
      if (!response.ok)
        throw new HttpError(502, "Google Maps search is unavailable");
      return json(await response.json());
    }
    const input = z.object({ rentalId: z.string().max(80) }).parse(body);
    const rental = rentals.find((r) => r.id === input.rentalId);
    if (!rental) throw new HttpError(404, "Rental not found");
    return json({
      url: uberLink(rental, process.env.UBER_CLIENT_ID),
      mode: "handoff",
      message: "Review your fare and confirm the ride in Uber.",
    });
  } catch (error) {
    if (error instanceof MarketplaceError)
      return json({ error: error.message }, error.status);
    if (error instanceof HttpError)
      return json({ error: error.message }, error.status);
    if (error instanceof z.ZodError || error instanceof SyntaxError)
      return json(
        {
          error: "Invalid request",
          details:
            error instanceof z.ZodError
              ? error.issues.map((i) => i.message)
              : [],
        },
        400,
      );
    return json(
      {
        error:
          "Live services are unavailable. Check the gateway database and service configuration.",
      },
      503,
    );
  }
}
