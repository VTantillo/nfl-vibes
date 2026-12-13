import { db } from '../db/client'
import { clearDb } from './clear'
import { makePickRows } from './league'
import { prepareSeededInvites, seedBase } from './seed'
import { seedPicks } from './seedPicks'
import { seedResults } from './seedResults'

async function main() {
  console.log('Resetting the DB')
  try {
    const seededInvites = await prepareSeededInvites()
    const picks = makePickRows()

    await db.transaction(async (tx) => {
      await clearDb(tx)
      await seedBase(tx, seededInvites)
      await seedPicks(tx, picks)
      await seedResults(tx)
    })

    console.log('DB has been reset and seeded')
    for (const entry of seededInvites) {
      console.log(`  ${entry.displayName}: ${entry.path}`)
    }
    process.exit(0)
  } catch (e) {
    console.error('Resetting db failed', e)
    process.exit(1)
  }
}

if (import.meta.main) {
  main()
}
