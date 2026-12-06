import '../../.env'
import { createClient } from '@libsql/client'

// export const db = createClient({ url: process.env.DATABASE_URL! })
export const db = createClient({
  url: process.env.TURSO_DATABASE_URL,
  authToken: process.env.TURSO_AUTH_TOKEN
})
