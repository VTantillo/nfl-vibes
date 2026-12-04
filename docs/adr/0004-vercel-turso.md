---
status: accepted
---

# Hosting on Vercel with Turso Cloud

Revisiting [Settle hosting, identity, and runtime shape](https://github.com/VTantillo/nfl-vibes/issues/10) after hands-on Cloudflare/D1 friction, the app's home is **Vercel** paired with **Turso Cloud** (libSQL/SQLite), superseding [ADR 0003](./0003-cloudflare-workers-d1.md). TanStack Start deploys to Vercel through the official `nitro/vite` plugin (`nitro()`) on Vercel's default Node.js runtime (Fluid compute), while `@libsql/client` + `drizzle-orm/libsql` talk to Turso Cloud in production and a local SQLite file in development and tests. SQLite-the-dialect, the natural-keyed schema, and every domain decision stand: [ADR 0001](./0001-sqlite.md)'s *no-server-to-run* rationale remains superseded by hosted SQLite, now Turso Cloud instead of D1.

## Considered Options

- **Cloudflare Workers + D1 (ADR 0003, superseded)**: rejected after hands-on evaluation — workerd/Wrangler local emulation friction, Vite/plugin overhead, and D1's lack of interactive transactions (`db.batch()` workarounds across every write path).
- **Container host (Railway or Fly.io) + persistent volume (`bun:sqlite`)**: keeps synchronous local-file `bun:sqlite` with zero DB vendor (~$2.35–$5/mo), but adds a second hosting platform alongside an already-paid Vercel account and requires container/SSH workflows for remote schema pushes and scripts.
- **Vercel + managed Postgres**: would overturn ADR 0001 and rewrite the SQLite schema and Reylo SQLite setup for a tiny data volume (five Players, ~285 Games/Season).

## Consequences

- **Single driver everywhere (`@libsql/client` + `drizzle-orm/libsql`)**: retires `bun:sqlite` with no dual-driver fork. Local development uses `DATABASE_URL=file:../../nfl.db` (no auth token, offline, inspectable with any SQLite tool, retiring the disposable charting-era `nfl.db`); Reylo reads that local file directly and validates libSQL compatibility. Tests run against isolated local SQLite files or `:memory:` via `@libsql/client` behind the TanStack Start server-function/route-loader seam — no Wrangler or workerd emulation.
- **Production environment isolation**: Production uses `DATABASE_URL=libsql://...` and `DATABASE_AUTH_TOKEN` via Vercel's Turso Cloud Marketplace integration (or Vercel env vars), scoped to **Production only** so Preview deployments never write to the live League database.
- **Vercel runtime & Bun toolchain**: TanStack Start builds with `nitro/vite` (`nitro()`) on Vercel's default Node.js runtime (Fluid compute). Bun stays as the local package manager, dev/task runner, and script runtime (`bun run`); invite-token generation uses standard Web Crypto (`crypto.getRandomValues` / `crypto.subtle`) so local scripts and Vercel Functions share identical code.
- **Real interactive transactions return**: async `db.transaction()` via Drizzle over `@libsql/client` is the atomic write mechanism for Invite binding, League create/delete, bulk Pick saves, revision replacement, the Game Result choke point, Administrator commits, seed/Backfill, and sync — replacing ADR 0003's `db.batch()`-only workaround. External ESPN fetches are still completed and validated before opening any write transaction.
- **Schema workflow and operational scripts**: `drizzle-kit push` with `dialect: 'turso'` pushes directly from a dev machine to local `file:` or remote `libsql://` — `db:push`-only stands, no committed migrations, and one authoritative remote Turso DB avoids file drift. Seed, reset, and Backfill are plain `bun run` TypeScript scripts targeting `DATABASE_URL` / `DATABASE_AUTH_TOKEN`. Rare hand-run SQL escapes (initial `user.is_admin` grant, Owner lockout rescue) run via `turso db shell`.
- **Turso Free tier accepted knowingly**: 5 GB storage, 500M rows read/mo, and 10M rows written/mo cover five Players at $0 extra cost. Databases on the Free tier archive after 10 days of inactivity (`turso group unarchive` wakes them manually during the Feb–Aug offseason), with a straightforward upgrade to Turso Developer (~$5/mo) if zero-touch offseason access or Point-in-Time Recovery is ever wanted.
- **Unchanged #10 decisions**: Invite-link cookie identity (no accounts, no platform access gate), true UTC Lock instants from `America/New_York` via runtime IANA tz data (`Intl`/Temporal, never a fixed offset), and launch scope (no notifications, no 2027 season rollover) stand unchanged.
