# SQLite as the database

The app started with a Postgres target, but we migrated to SQLite (Drizzle `sqlite-core`) and are keeping it: a single-file database with no server to run fits a small private League app, and Drizzle + reylo already speak SQLite. Postgres-era artifacts (docker-compose, README) were removed. The hosting tension this created is resolved by [ADR 0004 (Vercel + Turso Cloud)](./0004-vercel-turso.md), which supersedes [ADR 0003](./0003-cloudflare-workers-d1.md): SQLite the dialect stands; the no-server-to-run rationale is superseded by hosted libSQL/SQLite.

## Considered Options

- Postgres: rejected — extra moving part (container/host) for a data volume (a few thousand rows/season) SQLite trivially handles.
- Embedded replica of Postgres (PGLite/Turso): revisit only if the hosting ticket forces it.

## Consequences

- Server-hosted platforms that cannot mount a writable filesystem (e.g. Vercel Functions, Cloudflare Workers) require switching to Turso/D1-style storage or a container host — decided by ADR 0004: Turso Cloud (`@libsql/client`), superseding ADR 0003 (D1).
