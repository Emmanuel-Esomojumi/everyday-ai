import type { FastifyInstance } from "fastify";
import type { AuthTokenVerifier } from "./supabase-auth.js";
import { SupabaseAuthUnavailableError } from "./supabase-auth.js";
import type { UserIdentityStore } from "./user-identity-store.js";

export async function registerAuthRoutes(
  app: FastifyInstance,
  verifier?: AuthTokenVerifier,
  identityStore?: UserIdentityStore,
): Promise<void> {
  app.get("/api/v1/auth/me", async (request, reply) => {
    if (!verifier || !identityStore) {
      return reply.code(503).send({ error: "auth_not_configured" });
    }

    const authorization = request.headers.authorization;
    const token = authorization?.match(/^Bearer\s+(\S+)$/i)?.[1];
    if (!token) {
      return reply.code(401).send({ error: "unauthenticated" });
    }

    let identity;
    try {
      identity = await verifier.verifyAccessToken(token);
    } catch (error) {
      if (error instanceof SupabaseAuthUnavailableError) {
        request.log.warn(
          { errorName: error.name },
          "Supabase Auth identity verification is unavailable",
        );
        return reply.code(503).send({ error: "auth_provider_unavailable" });
      }
      throw error;
    }

    if (!identity) {
      return reply.code(401).send({ error: "unauthenticated" });
    }

    const user = await identityStore.mapVerifiedIdentity(identity);
    return {
      user: {
        id: user.id,
        email: user.email,
        emailVerified: user.emailVerifiedAt !== null,
      },
    };
  });
}
