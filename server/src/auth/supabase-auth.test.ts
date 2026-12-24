import { describe, expect, it, vi } from "vitest";
import {
  SupabaseAuthUnavailableError,
  SupabaseAuthVerifier,
} from "./supabase-auth.js";

const validUser = {
  id: "123e4567-e89b-42d3-a456-426614174000",
  email: "pilot@example.com",
  email_confirmed_at: "2026-12-23T01:00:00.000Z",
};

describe("SupabaseAuthVerifier", () => {
  it("uses the Auth user endpoint and returns its verified UUID", async () => {
    const fetcher = vi.fn<typeof fetch>(async () =>
      new Response(JSON.stringify(validUser), { status: 200 }),
    );
    const verifier = new SupabaseAuthVerifier(
      "https://project.supabase.co",
      "publishable-test-value",
      fetcher,
    );

    await expect(verifier.verifyAccessToken("signed-test-token")).resolves.toEqual({
      id: validUser.id,
      email: validUser.email,
      emailVerifiedAt: new Date(validUser.email_confirmed_at),
    });

    const [url, options] = fetcher.mock.calls[0]!;
    expect(new URL(String(url)).pathname).toBe("/auth/v1/user");
    const headers = new Headers(options?.headers);
    expect(headers.get("apikey")).toBe("publishable-test-value");
    expect(headers.get("authorization")).toBe("Bearer signed-test-token");
  });

  it("rejects invalid access tokens", async () => {
    const verifier = new SupabaseAuthVerifier(
      "https://project.supabase.co",
      "publishable-test-value",
      async () => new Response(null, { status: 401 }),
    );

    await expect(verifier.verifyAccessToken("invalid-token")).resolves.toBeNull();
  });

  it("does not accept malformed identities from a successful response", async () => {
    const verifier = new SupabaseAuthVerifier(
      "https://project.supabase.co",
      "publishable-test-value",
      async () =>
        new Response(JSON.stringify({ ...validUser, id: "user-controlled-id" }), {
          status: 200,
        }),
    );

    await expect(verifier.verifyAccessToken("signed-test-token")).rejects.toBeInstanceOf(
      SupabaseAuthUnavailableError,
    );
  });

  it("surfaces provider failures instead of treating them as valid identities", async () => {
    const verifier = new SupabaseAuthVerifier(
      "https://project.supabase.co",
      "publishable-test-value",
      async () => new Response(null, { status: 503 }),
    );

    await expect(verifier.verifyAccessToken("signed-test-token")).rejects.toBeInstanceOf(
      SupabaseAuthUnavailableError,
    );
  });
});
