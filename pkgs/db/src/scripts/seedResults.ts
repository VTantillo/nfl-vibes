import { db } from '../db/client'
import { dbGameResult } from '../db/schema'
import { dbGameResults } from './results'

type DbTx = Parameters<Parameters<typeof db.transaction>[0]>[0]

export async function seedResults(tx: DbTx) {
  await tx.delete(dbGameResult).run()
  await tx.insert(dbGameResult).values(dbGameResults).run()
}

async function main() {
  try {
    await db.transaction(async (tx) => {
      await seedResults(tx)
    })

    console.log('DB has added results')
    process.exit(0)
  } catch (e) {
    console.error('Seeding db failed', e)
    process.exit(1)
  }
}

if (import.meta.main) {
  main()
}
