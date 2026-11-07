import 'dotenv/config'
import { drizzle } from 'drizzle-orm/node-postgres'

import { dbRefDivision, dbRefTeam } from '../db/schema'

async function main() {
  console.log('Resetting the DB')
  try {
    const db = drizzle(process.env.DATABASE_URL!)

    await db.delete(dbRefDivision)
    await db.delete(dbRefTeam)

    console.log('DB has been seeded')
    process.exit(0)
  } catch (e) {
    console.error('Seeding db failed', e)
    process.exit(1)
  }
}

main()
