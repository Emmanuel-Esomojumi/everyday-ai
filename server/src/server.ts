import { config as loadEnvironment } from "dotenv";
import { fileURLToPath } from "node:url";
import { buildApp } from "./app.js";
import { SupabaseAuthVerifier } from "./auth/supabase-auth.js";
import { PrismaUserIdentityStore } from "./auth/user-identity-store.js";
import { parseEnvironment } from "./config/env.js";
import { createPrismaClient } from "./db/client.js";

loadEnvironment({
  path: fileURLToPath(new URL("../../.env", import.meta.url)),
});

const config = parseEnvironment(process.env);
if (!config.DATABASE_URL) {
  throw new Error("DATABASE_URL must be configured before starting the API server.");
}

const prisma = createPrismaClient(config.DATABASE_URL);
const authVerifier =
  config.SUPABASE_URL && config.SUPABASE_PUBLISHABLE_KEY
    ? new SupabaseAuthVerifier(
        config.SUPABASE_URL,
        config.SUPABASE_PUBLISHABLE_KEY,
      )
    : undefined;
const userIdentityStore = new PrismaUserIdentityStore(prisma);
const app = await buildApp({
  config,
  prisma,
  userIdentityStore,
  ...(authVerifier ? { authVerifier } : {}),
});

try {
  await app.listen({ port: config.PORT, host: "127.0.0.1" });
} catch (error) {
  app.log.error({ err: error }, "API server failed to start");
  await prisma.$disconnect();
  process.exitCode = 1;
}

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.on(signal, () => {
    void app.close().finally(() => prisma.$disconnect());
  });
}
