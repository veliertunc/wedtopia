import { sql } from "@vercel/postgres";
import { drizzle as drizzleNode } from "drizzle-orm/node-postgres";
import { drizzle as drizzleVercel } from "drizzle-orm/vercel-postgres";
import pg from "pg";

import * as schema from "./schema";

const options = { schema, casing: "snake_case" } as const;
const createVercelClient = () => drizzleVercel({ client: sql, ...options });

/**
 * `@vercel/postgres` only reaches hosts that speak its WebSocket protocol.
 * Set POSTGRES_DRIVER=node-postgres for an ordinary server, such as the
 * `db` container. Both drivers share Drizzle's PostgreSQL query interface.
 */
function createNodeClient() {
  const pool = new pg.Pool({
    connectionString: process.env.POSTGRES_URL,
    connectionTimeoutMillis: 5000,
  });
  // Without a listener, a dropped idle connection would crash the process.
  pool.on("error", (error) =>
    console.error("Idle PostgreSQL connection failed:", error.message),
  );
  return drizzleNode({ client: pool, ...options });
}

export const db =
  process.env.POSTGRES_DRIVER === "node-postgres"
    ? (createNodeClient() as unknown as ReturnType<typeof createVercelClient>)
    : createVercelClient();
