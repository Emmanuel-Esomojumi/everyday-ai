import { z } from "zod";

const supabaseUserResponseSchema = z.object({
  id: z.uuid(),
  email: z.email().nullable().optional(),
  email_confirmed_at: z.iso.datetime({ offset: true }).nullable().optional(),
});

export interface VerifiedSupabaseIdentity {
  id: string;
  email: string | null;
  emailVerifiedAt: Date | null;
}

export interface AuthTokenVerifier {
  verifyAccessToken(token: string): Promise<VerifiedSupabaseIdentity | null>;
}

export class SupabaseAuthUnavailableError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = "SupabaseAuthUnavailableError";
  }
}

export class SupabaseAuthVerifier implements AuthTokenVerifier {
  constructor(
    private readonly projectUrl: string,
    private readonly publishableKey: string,
    private readonly fetcher: typeof fetch = fetch,
  ) {}

  async verifyAccessToken(
    token: string,
  ): Promise<VerifiedSupabaseIdentity | null> {
    let response: Response;
    try {
      response = await this.fetcher(
        new URL("/auth/v1/user", this.projectUrl),
        {
          method: "GET",
          headers: {
            apikey: this.publishableKey,
            authorization: `Bearer ${token}`,
            accept: "application/json",
          },
          signal: AbortSignal.timeout(8_000),
        },
      );
    } catch (error) {
      throw new SupabaseAuthUnavailableError(
        "Supabase Auth could not be reached.",
        { cause: error },
      );
    }

    if (response.status === 401 || response.status === 403) return null;
    if (!response.ok) {
      throw new SupabaseAuthUnavailableError(
        `Supabase Auth returned HTTP ${response.status}.`,
      );
    }

    let body: unknown;
    try {
      body = await response.json();
    } catch (error) {
      throw new SupabaseAuthUnavailableError(
        "Supabase Auth returned an unreadable response.",
        { cause: error },
      );
    }

    const parsed = supabaseUserResponseSchema.safeParse(body);
    if (!parsed.success) {
      throw new SupabaseAuthUnavailableError(
        "Supabase Auth returned an invalid user identity.",
      );
    }

    return {
      id: parsed.data.id,
      email: parsed.data.email ?? null,
      emailVerifiedAt: parsed.data.email_confirmed_at
        ? new Date(parsed.data.email_confirmed_at)
        : null,
    };
  }
}
