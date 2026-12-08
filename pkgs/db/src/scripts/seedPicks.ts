import { db } from '../db/client'
import { dbPick } from '../db/schema'
import { makePickRows } from './league'

async function main() {
  try {
    const picks = makePickRows()

    await db.transaction(async (tx) => {
      await tx.delete(dbPick).run()
      await tx.insert(dbPick).values(picks).run()
    })

    console.log('DB has added picks')
    process.exit(0)
  } catch (e) {
    console.error('Seeding db failed', e)
    process.exit(1)
  }
}

main()
