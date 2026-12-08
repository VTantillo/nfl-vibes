import { db } from '../db/client'
import { dbGameResult } from '../db/schema'
import { dbGameResults } from './results'

async function main() {
  try {
    await db.transaction(async (tx) => {
      await tx.delete(dbGameResult).run()
      await tx.insert(dbGameResult).values(dbGameResults).run()
    })

    console.log('DB has added picks')
    process.exit(0)
  } catch (e) {
    console.error('Seeding db failed', e)
    process.exit(1)
  }
}

main()
