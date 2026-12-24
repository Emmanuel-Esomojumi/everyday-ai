import cookie from "@fastify/cookie";
import cors from "@fastify/cors";
import helmet from "@fastify/helmet";
import rateLimit from "@fastify/rate-limit";
import Fastify, { type FastifyInstance } from "fastify";
import { registerAuthRoutes } from "./auth/routes.js";
import type { AuthTokenVerifier } from "./auth/supabase-auth.js";
import type { UserIdentityStore } from "./auth/user-identity-store.js";
import type { AppConfig } from "./config/env.js";
import type { PrismaClient } from "./generated/prisma/client.js";

interface AppDependencies {
  config: AppConfig;
  prisma?: Pick<PrismaClient, "$queryRaw">;
  authVerifier?: AuthTokenVerifier;
  userIdentityStore?: UserIdentityStore;
}

export async function buildApp({
  config,
  prisma,
  authVerifier,
  userIdentityStore,
}: AppDependencies): Promise<FastifyInstance> {
  const app = Fastify({
    bodyLimit: 32 * 1024,
    logger: {
      level: config.NODE_ENV === "production" ? "info" : "debug",
      redact: {
        paths: [
          "req.headers.authorization",
          "req.headers.cookie",
          "req.headers['verif-hash']",
          "req.body.password",
          "req.body.token",
          "req.body.card",
        ],
        censor: "[REDACTED]",
      },
    },
    requestIdHeader: "x-request-id",
    genReqId: () => crypto.randomUUID(),
  });

  await app.register(helmet);
  await app.register(cookie);
  await app.register(cors, {
    origin: config.WEB_ORIGIN,
    credentials: true,
    methods: ["GET", "POST", "PATCH", "DELETE"],
  });
  await app.register(rateLimit, {
    max: 100,
    timeWindow: "15 minutes",
  });

  app.get("/api/v1/health", async () => ({
    status: "ok",
    service: "everyday-ai-api",
  }));

  app.get("/api/v1/health/ready", async (request, reply) => {
    if (!prisma) {
      return reply.code(503).send({ status: "not_ready" });
    }
    try {
      await prisma.$queryRaw`SELECT 1`;
      return { status: "ready" };
    } catch (error) {
      request.log.error(
        { errorName: error instanceof Error ? error.name : "UnknownError" },
        "Database readiness check failed",
      );
      return reply.code(503).send({ status: "not_ready" });
    }
  });

  app.setErrorHandler((error, request, reply) => {
    const statusCode =
      typeof error === "object" &&
      error !== null &&
      "statusCode" in error &&
      typeof error.statusCode === "number"
        ? error.statusCode
        : undefined;
    if (statusCode === 429) {
      return reply.code(429).send({ error: "rate_limited" });
    }
    if (statusCode && statusCode < 500) {
      return reply.code(statusCode).send({ error: "request_rejected" });
    }
    request.log.error(
      { errorName: error instanceof Error ? error.name : "UnknownError" },
      "Unhandled API error",
    );
    return reply.code(500).send({ error: "internal_server_error" });
  });

  await registerAuthRoutes(app, authVerifier, userIdentityStore);

  return app;
}
