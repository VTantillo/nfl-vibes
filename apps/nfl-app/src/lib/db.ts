import '../../.env'
import { Database } from 'bun:sqlite'

// Resolved relative to the app's package.json, matching Reylo's DATABASE_URL.
const databaseUrl = process.env.DATABASE_URL || 'file:../../nfl.db'
const path = databaseUrl.replace(/^file:(\/\/)?/, '')

export const db = new Database(path)
