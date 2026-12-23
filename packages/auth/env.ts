import { createEnv } from "@t3-oss/env-core";
import { z } from "zod/v4";

export function authEnv() {
  return createEnv({
    server: {
      // Discord sign-in is offered only when both values are set.
      AUTH_DISCORD_ID: z.string().min(1).optional(),
      AUTH_DISCORD_SECRET: z.string().min(1).optional(),
      /** This app's public origin when it is not hosted on Vercel. */
      AUTH_BASE_URL: z.url().optional(),
      AUTH_SECRET:
        process.env.NODE_ENV === "production"
          ? z.string().min(1)
          : z.string().min(1).optional(),
      NODE_ENV: z.enum(["development", "production"]).optional(),
    },
    runtimeEnv: process.env,
    emptyStringAsUndefined: true,
    skipValidation:
      !!process.env.CI || process.env.npm_lifecycle_event === "lint",
  });
}
