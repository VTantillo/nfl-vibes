import 'dotenv/config'
import { drizzle } from 'drizzle-orm/libsql'

export const db = drizzle({
  connection: {
    // url: process.env.DATABASE_URL!,
    url: 'file:../../apps/nfl-app/nfl.db',
    // url: process.env.TURSO_DATABASE_URL!,
    authToken: process.env.TURSO_AUTH_TOKEN!,
  },
})
