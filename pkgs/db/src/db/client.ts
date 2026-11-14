import 'dotenv/config'
import { Database } from 'bun:sqlite'
import { drizzle } from 'drizzle-orm/bun-sqlite'

// Relative to the db package, so the database lives at the repo root.
// DATABASE_URL may be a plain path (../../nfl.db) or a file URL (file:../../nfl.db).
const databaseUrl = process.env.DATABASE_URL || '../../nfl.db'
const path = databaseUrl.replace(/^file:(\/\/)?/, '')

const sqlite = new Database(path, { create: true })

// SQLite disables foreign key enforcement per connection by default.
sqlite.exec('PRAGMA foreign_keys = ON;')
sqlite.exec('PRAGMA journal_mode = WAL;')

export const db = drizzle({ client: sqlite })
export { sqlite }
