---
status: superseded by ADR-0004
---

# Hosting on Cloudflare Workers with D1

> **Superseded by [ADR 0004 (Hosting on Vercel with Turso Cloud)](./0004-vercel-turso.md)** following the Dec 3, 2026 revisit of [Settle hosting, identity, and runtime shape](https://github.com/VTantillo/nfl-vibes/issues/10). Retained for historical context.

The wayfinder ticket *Settle hosting, identity, and runtime shape* chose the app's home: **Cloudflare Workers with D1**, via the official TanStack-Start-on-Cloudflare path (`@cloudflare/vite-plugin` + `wrangler.jsonc`, compat date ≥ 2026-12-01). workerd becomes the app runtime in dev and prod alike — dev keeps a local sqlite file through wrangler's local D1 — while SQLite-the-dialect, the natural-keyed schema, and every domain decision stand: ADR 0001's *no-server-to-run* rationale is superseded, not the technology. The rewrite the platform demands is paid once, at launch: the domain app is greenfield, so `schema.ts`, `seed.ts`, `reset.ts` and the queries are written D1-shaped instead of file-shaped-then-ported.

## Considered Options

- **Container host (Fly/Railway) + volume-mounted SQLite**: zero code rewrite — but the argument dissolved: the domain schema/seed/queries rewrite happens at launch regardless, so a Dockerfile, restart-per-deploy, and a second platform for the app bought nothing the existing Cloudflare DNS lean didn't already give.
- **Turso (libSQL) + container host**: hosted SQLite over the network — but an async-only driver swap, a second vendor mid-acquisition, a per-query network hop, and a free tier that archives the DB after 10 idle days: fatal to a seasonal app's Feb–Aug hiatus.
- **Dual-driver fork (bun:sqlite dev, D1 prod)**: minimal change now — but dev would permit `db.transaction` while prod has none (the exact landmine under the Game-Result choke point and the admin editor), the Workers runtime would first run at deploy time, and an environment fork in the DB layer is a permanent maintenance tax.
- **Home Mac + cloudflared tunnel**: rejected first — fails always-on and zero-ops.

## Consequences

- **Bun stays as the toolchain** (lockfile, `bun run`, scripts) and stops being the app runtime; `bun:sqlite`, `DATABASE_URL`, `pkgs/db/.env`, `apps/nfl-app/.env` and root `local.env` retire. Configuration is committed `wrangler.jsonc` (D1 binding, compat date 2026-12-01); `.dev.vars` appears only if a real secret ever exists (none foreseen — invite tokens use built-in hashing, the ESPN sync needs no auth).
- **Schema reaches prod by `drizzle-kit push` over the `d1-http` driver from a dev machine**; `db:push`-only stands, no committed migrations ever, and the single authoritative remote DB dissolves the old `nfl.db` file-drift problem. Local dev pushes to its local D1 file; the repo-root `nfl.db` is disposable charting-era data.
- **No transactions anywhere — `db.batch()` is the atomic mechanism** for the Game-Result choke point, the admin editor's writes, and the results sync; a batch counts as one query against the Free plan's 50-per-invocation cap, so even the 272-game schedule walk fits a single batch. Per-statement limits still apply: 100 bound parameters, 100 KB statements, 30 s per batch call.
- **The Thursday 1:00 PM ET Lock is a true UTC instant** computed from America/New_York wall-clock via the runtime's tz data (Temporal at compat date 2026-12-01, or IANA `Intl`), never a fixed offset — the season spans the November DST flip.
- **Identity is unchanged**: invite-link cookie minting, no platform accounts, no Cloudflare Access gate (available later as an optional add-on; nothing requires it).
- **Free-tier limits are accepted knowingly**: caps fail closed account-wide until 00:00 UTC (5M rows read, 100K rows written per day, 500 MB per DB) — trivial at five Players; Time Travel gives 7-day point-in-time recovery; deploys are atomic with no restart downtime; reylo's typecheck runs against Cloudflare's real SQLite with wrangler configured, surfacing D1-only blocks (e.g. `power()`) at type time.
- **Seed/reset become wrangler-driven D1 scripts**: the static data via D1 executes; the invite-token minting runs in a Workers context because it needs randomness — the launch seed/backfill division of labor recorded in the wayfinder map is unchanged.
