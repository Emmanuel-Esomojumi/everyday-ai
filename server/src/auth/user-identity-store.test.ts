import { describe, expect, it, vi } from "vitest";
import type { PrismaClient } from "../generated/prisma/client.js";
import { PrismaUserIdentityStore } from "./user-identity-store.js";

describe("PrismaUserIdentityStore", () => {
  it("uses the verified Supabase UUID as the trusted database identity", async () => {
    const verifiedIdentity = {
      id: "123e4567-e89b-42d3-a456-426614174000",
      email: "pilot@example.com",
      emailVerifiedAt: new Date("2026-12-23T01:00:00.000Z"),
    };
    const upsert = vi.fn(async () => ({
      id: verifiedIdentity.id,
      email: verifiedIdentity.email,
      emailVerifiedAt: verifiedIdentity.emailVerifiedAt,
    }));
    const prisma = {
      user: { upsert },
    } as unknown as Pick<PrismaClient, "user">;

    const store = new PrismaUserIdentityStore(prisma);
    await expect(store.mapVerifiedIdentity(verifiedIdentity)).resolves.toEqual(
      verifiedIdentity,
    );

    expect(upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: verifiedIdentity.id },
        create: expect.objectContaining({ id: verifiedIdentity.id }),
      }),
    );
  });
});
