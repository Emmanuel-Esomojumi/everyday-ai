import { describe, expect, it } from "vitest";
import { parseEnvironment } from "./env.js";

describe("parseEnvironment", () => {
  it("accepts development config without payment credentials", () => {
    expect(parseEnvironment({}).FLW_SECRET_KEY).toBeUndefined();
  });

  it("rejects a partially configured Flutterwave checkout", () => {
    expect(() => parseEnvironment({ FLW_SECRET_KEY: "test-secret" })).toThrow();
  });

  it("requires Supabase URL and publishable key as a pair", () => {
    expect(() =>
      parseEnvironment({ SUPABASE_URL: "https://project.supabase.co" }),
    ).toThrow();
  });

  it("requires a session secret for production", () => {
    expect(() =>
      parseEnvironment({
        NODE_ENV: "production",
        SUPABASE_URL: "https://project.supabase.co",
        SUPABASE_PUBLISHABLE_KEY: "publishable-test-value",
      }),
    ).toThrow(/SESSION_SECRET/);
  });
});
