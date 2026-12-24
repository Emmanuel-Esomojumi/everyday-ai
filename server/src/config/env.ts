import { z } from "zod";

const environmentSchema = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    PORT: z.coerce.number().int().min(1).max(65535).default(3001),
    DATABASE_URL: z.url().optional(),
    WEB_ORIGIN: z.url().default("http://127.0.0.1:5173"),
    SESSION_SECRET: z.string().min(32).optional(),
    SUPABASE_URL: z.url().optional(),
    SUPABASE_PUBLISHABLE_KEY: z.string().min(1).optional(),
    FLW_PUBLIC_KEY: z.string().min(1).optional(),
    FLW_SECRET_KEY: z.string().min(1).optional(),
    FLW_ENCRYPTION_KEY: z.string().min(1).optional(),
    FLW_WEBHOOK_SECRET_HASH: z.string().min(1).optional(),
  })
  .superRefine((environment, context) => {
    if (Boolean(environment.SUPABASE_URL) !== Boolean(environment.SUPABASE_PUBLISHABLE_KEY)) {
      context.addIssue({
        code: "custom",
        message: "SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY must be configured together.",
        path: ["SUPABASE_PUBLISHABLE_KEY"],
      });
    }
    if (environment.NODE_ENV === "production") {
      if (!environment.SUPABASE_URL) {
        context.addIssue({
          code: "custom",
          message: "SUPABASE_URL is required in production.",
          path: ["SUPABASE_URL"],
        });
      }
      if (!environment.SUPABASE_PUBLISHABLE_KEY) {
        context.addIssue({
          code: "custom",
          message: "SUPABASE_PUBLISHABLE_KEY is required in production.",
          path: ["SUPABASE_PUBLISHABLE_KEY"],
        });
      }
      if (
        environment.SUPABASE_URL &&
        new URL(environment.SUPABASE_URL).protocol !== "https:"
      ) {
        context.addIssue({
          code: "custom",
          message: "SUPABASE_URL must use HTTPS in production.",
          path: ["SUPABASE_URL"],
        });
      }
    }
    const paymentKeys = [
      environment.FLW_PUBLIC_KEY,
      environment.FLW_SECRET_KEY,
    ];
    if (paymentKeys.some(Boolean) && paymentKeys.some((value) => !value)) {
      context.addIssue({
        code: "custom",
        message: "FLW_PUBLIC_KEY and FLW_SECRET_KEY must be configured together.",
        path: ["FLW_SECRET_KEY"],
      });
    }
    if (environment.NODE_ENV === "production" && !environment.SESSION_SECRET) {
      context.addIssue({
        code: "custom",
        message: "SESSION_SECRET is required in production.",
        path: ["SESSION_SECRET"],
      });
    }
  });

export type AppConfig = z.infer<typeof environmentSchema>;

export function parseEnvironment(source: NodeJS.ProcessEnv): AppConfig {
  return environmentSchema.parse(source);
}
