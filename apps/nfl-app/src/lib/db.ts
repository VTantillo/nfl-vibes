import { createClient } from '@libsql/client'

const url = process.env.DATABASE_URL
if (!url) throw new Error('DATABASE_URL is not set')

export const db = createClient({
  url,
  authToken: process.env.DATABASE_AUTH_TOKEN,
})
