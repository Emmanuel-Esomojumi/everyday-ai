# Everyday AI

Everyday AI is a mobile-first, voice-friendly demonstration of everyday digital and small-business tasks for users in Nigeria. It supports English and Nigerian Pidgin and demonstrates simulated airtime recharge, guided bank transfers, and local sales recording.

**This is a prototype.** It does not buy airtime, connect to a bank, move money, provide account verification, or use an AI service. Use fictional details only. Sales and demo receipts are stored in this browser on this device.

## Features

- Simulated airtime flow for MTN, Airtel, Glo, and 9mobile, including Nigerian phone validation, amount presets, review, explicit confirmation, decline simulation, and a demo receipt.
- Guided transfer form with recipient, bank, 10-digit account number, amount, description, review, explicit confirmation, and a demo receipt. Account numbers are masked in saved receipts.
- Small-business sales recording with product/service, quantity, unit price, calculated total, daily sales summary, and saved history.
- Browser `localStorage` persistence, with visible feedback if saved records cannot be read or written.
- English and Nigerian Pidgin interface copy.
- Voice command routing with browser speech recognition and speech synthesis where supported; keyboard/text input remains available.
- Installable PWA manifest and an offline-cached application shell on supported browsers.
- Responsive layouts, accessible labels and status messages, and no external AI/API credentials.

## Run locally

Requirements: Node.js 20.19+ (Node.js 22+ recommended) and npm.

```powershell
npm install
npm run dev
```

Open the local address printed by Vite. To verify the production bundle:

```powershell
npm run typecheck
npm run build
npm run preview
```

The static production files are written to `dist/`.

## Database architecture

The backend uses Supabase PostgreSQL with Prisma 7.10.1. Runtime queries and
Prisma migrations deliberately use separate connections:

- `DATABASE_URL` is read by the Fastify runtime through
  `@prisma/adapter-pg`. On Vercel, configure this as Supabase's transaction
  pooler URL (port `6543`) with `pgbouncer=true`.
- `DIRECT_URL` is read only by `prisma.config.ts`. Configure it as a Supabase
  direct connection or session-pooler URL (port `5432`) for migrations.
- `prisma.config.ts` loads the project-root `.env` and uses `DIRECT_URL`, so
  Prisma CLI migration commands cannot accidentally use the runtime
  transaction-pooler URL.
- The runtime server loads the same project-root `.env` for local development
  and reads process environment variables when deployed.

The backend starts only when `DATABASE_URL` is present. `SESSION_SECRET`
remains required when `NODE_ENV=production`. Never add a `VITE_` prefix to
server-only secrets.

### Configure Supabase locally

Copy the blank placeholders from the project root:

```powershell
Copy-Item .env.example .env
```

Populate `.env` only through a local editor. The project owner must provide
the approved Supabase project values:

- `DATABASE_URL`: transaction-pooler connection for runtime queries.
- `DIRECT_URL`: direct/session-pooler connection for Prisma migrations.
- `SUPABASE_URL`: the approved Supabase project URL.
- `SUPABASE_PUBLISHABLE_KEY`: the approved publishable key.
- `SESSION_SECRET`: a random value of at least 32 characters for production.

Do not paste credentials into chat, source files, logs, or browser code.

### Validate without a database

Run these commands from `server/`. They validate schema/configuration and
produce a read-only migration diff without connecting to a database:

```powershell
npx prisma validate --config prisma.config.ts --schema prisma/schema.prisma
npx prisma migrate diff --config prisma.config.ts --from-empty --to-schema prisma/schema.prisma --script
```

### Apply migrations after approval

No migration has been run. After the owner explicitly approves the Supabase
destination and credentials, run migration commands from `server/` and always
select the migration configuration:

```powershell
npx prisma migrate --config prisma.config.ts deploy
```

Use `prisma migrate dev --create-only` only for controlled development migration
generation. Never use `prisma migrate reset` on an approved Supabase project.

## Deployment

The application is a static site and can be deployed to GitHub Pages, Cloudflare Pages, or another static host:

1. Build with `npm run build`.
2. Publish the contents of `dist/`.
3. Configure the host to serve `index.html` for the site root.

Vite uses a relative base path so the bundle can be published at a domain root or a repository subpath. The PWA service worker requires HTTPS in production; localhost is supported for development.

## Data and privacy

- Activity records live in this browser's `localStorage` under `everyday-ai.records.v1`.
- The history can be cleared from the app. Clearing browser site data also removes it.
- Do not enter real bank account or personal information. A transfer is only a visual simulation.
- When enabled, browser speech recognition may use the browser/device speech service. Everyday AI itself sends no requests to an AI provider.

## Flutterwave test-mode preparation

The current frontend is a static Vite application. A backend foundation now
exists for configuration, Supabase identity verification, and database
modeling, but it does not yet initialize checkout, verify payments, process
webhooks, or deliver airtime/data. `.env.example` contains server-side
placeholders; the frontend does not read these values.

When a backend is added and you have Flutterwave **test-mode** credentials:

1. From the project directory, copy `.env.example` to `.env`:

   ```powershell
   Copy-Item .env.example .env
   ```

2. Enter the test-mode values in `.env` using a local editor. Do not paste credentials into chat, source files, or browser code.
3. Keep the variable names exactly as shown. In particular, do not add a `VITE_` prefix; only server-side code should read the secret and encryption keys.
4. Confirm `.env` remains ignored by Git before staging files:

   ```powershell
   git check-ignore .env
   ```

Do not use live credentials or attempt a real transaction during test integration.

## Known limitations

- Speech recognition and voice availability vary by browser, language, operating system, and microphone permission. Text input is always available.
- Speech recognition is configured for Nigerian English; Pidgin command recognition depends on browser speech support.
- There is no backend, shared account, remote backup, actual transfer, actual airtime/data purchase, payment checkout, or AI-generated intent parsing.
- The displayed financial flows and receipts are demonstrations only and must not be used to represent completed real transactions.

## Existing prototype

The original single-file implementation is preserved as `prototype-original.html` for reference. Its visual direction, task choices, language toggle, keyword routing, and browser speech-recognition concept informed this MVP.
