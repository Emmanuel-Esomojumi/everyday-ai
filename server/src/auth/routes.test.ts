import { afterEach, describe, expect, it, vi } from "vitest";
import { buildApp } from "../app.js";
import { parseEnvironment } from "../config/env.js";
import type { AuthTokenVerifier, VerifiedSupabaseIdentity } from "./supabase-auth.js";
import { SupabaseAuthUnavailableError } from "./supabase-auth.js";
import type { UserIdentityStore } from "./user-identity-store.js";

const verifiedIdentity: VerifiedSupabaseIdentity = {
  id: "123e4567-e89b-42d3-a456-426614174000",
  email: "pilot@example.com",
  emailVerifiedAt: new Date("2026-12-23T01:00:00.000Z"),
};

describe("GET /api/v1/auth/me", () => {
  const apps: Awaited<ReturnType<typeof buildApp>>[] = [];

  afterEach(async () => {
    await Promise.all(apps.splice(0).map((app) => app.close()));
  });

  it("maps only the identity returned by Supabase, not caller-supplied IDs", async () => {
    const verifier: AuthTokenVerifier = {
      verifyAccessToken: vi.fn(async () => verifiedIdentity),
    };
    const mapVerifiedIdentity = vi.fn(async (identity) => identity);
    const identityStore: UserIdentityStore = { mapVerifiedIdentity };
    const app = await buildApp({
      config: parseEnvironment({ NODE_ENV: "test" }),
      authVerifier: verifier,
      userIdentityStore: identityStore,
    });
    apps.push(app);

    const response = await app.inject({
      method: "GET",
      url: "/api/v1/auth/me?userId=aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
      headers: {
        authorization: "Bearer signed-test-token",
        "x-user-id": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
      },
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({
      user: {
        id: verifiedIdentity.id,
        email: verifiedIdentity.email,
        emailVerified: true,
      },
    });
    expect(mapVerifiedIdentity).toHaveBeenCalledWith(verifiedIdentity);
  });

  it("rejects missing credentials before accessing the user store", async () => {
    const mapVerifiedIdentity = vi.fn(async (identity) => identity);
    const app = await buildApp({
      config: parseEnvironment({ NODE_ENV: "test" }),
      authVerifier: { verifyAccessToken: vi.fn(async () => verifiedIdentity) },
      userIdentityStore: { mapVerifiedIdentity },
    });
    apps.push(app);

    const response = await app.inject({
      method: "GET",
      url: "/api/v1/auth/me",
    });

    expect(response.statusCode).toBe(401);
    expect(mapVerifiedIdentity).not.toHaveBeenCalled();
  });

  it("returns unavailable when Supabase cannot verify the token", async () => {
    const app = await buildApp({
      config: parseEnvironment({ NODE_ENV: "test" }),
      authVerifier: {
        verifyAccessToken: async () => {
          throw new SupabaseAuthUnavailableError("unavailable");
        },
      },
      userIdentityStore: {
        mapVerifiedIdentity: vi.fn(async (identity) => identity),
      },
    });
    apps.push(app);

    const response = await app.inject({
      method: "GET",
      url: "/api/v1/auth/me",
      headers: { authorization: "Bearer signed-test-token" },
    });

    expect(response.statusCode).toBe(503);
    expect(response.json()).toEqual({ error: "auth_provider_unavailable" });
  });
});
