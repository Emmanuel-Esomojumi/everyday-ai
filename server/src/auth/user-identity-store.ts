import type { PrismaClient } from "../generated/prisma/client.js";
import type { VerifiedSupabaseIdentity } from "./supabase-auth.js";

export interface MappedUserIdentity {
  id: string;
  email: string | null;
  emailVerifiedAt: Date | null;
}

export interface UserIdentityStore {
  mapVerifiedIdentity(
    identity: VerifiedSupabaseIdentity,
  ): Promise<MappedUserIdentity>;
}

export class PrismaUserIdentityStore implements UserIdentityStore {
  constructor(private readonly prisma: Pick<PrismaClient, "user">) {}

  async mapVerifiedIdentity(
    identity: VerifiedSupabaseIdentity,
  ): Promise<MappedUserIdentity> {
    const user = await this.prisma.user.upsert({
      where: { id: identity.id },
      create: {
        id: identity.id,
        email: identity.email,
        emailVerifiedAt: identity.emailVerifiedAt,
      },
      update: {
        email: identity.email,
        emailVerifiedAt: identity.emailVerifiedAt,
      },
      select: {
        id: true,
        email: true,
        emailVerifiedAt: true,
      },
    });

    return {
      id: user.id,
      email: user.email,
      emailVerifiedAt: user.emailVerifiedAt,
    };
  }
}
