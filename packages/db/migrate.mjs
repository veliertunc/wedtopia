// Applies the committed SQL migrations. Used by the `migrate` container and `pnpm db:migrate`.
import { fileURLToPath } from "node:url";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import pg from "pg";

if (!process.env.POSTGRES_URL)
  throw new Error("Set POSTGRES_URL before running migrations");
const client = new pg.Client({ connectionString: process.env.POSTGRES_URL });
await client.connect();
try {
  await migrate(drizzle({ client }), {
    migrationsFolder: fileURLToPath(
      new URL("./drizzle-weddings", import.meta.url),
    ),
  });
  console.log("Wedtopia database schema is up to date.");
} finally {
  await client.end();
}
