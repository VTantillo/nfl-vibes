import { db } from '../db/client'
import { dbPick } from '../db/schema'
import { makePickRows } from './league'

type DbTx = Parameters<Parameters<typeof db.transaction>[0]>[0]

export async function seedPicks(tx: DbTx, picks = makePickRows()) {
  await tx.delete(dbPick).run()
  await tx.insert(dbPick).values(picks).run()
}

async function main() {
  try {
    const picks = makePickRows()

    await db.transaction(async (tx) => {
      await seedPicks(tx, picks)
    })

    console.log('DB has added picks')
    process.exit(0)
  } catch (e) {
    console.error('Seeding db failed', e)
    process.exit(1)
  }
}

if (import.meta.main) {
  main()
}
