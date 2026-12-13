import { db } from '../db/client'
import {
  dbGameResult,
  dbLeague,
  dbPick,
  dbPlayer,
  dbRefDivision,
  dbRefDivisionTeam,
  dbRefGame,
  dbRefTeam,
  dbUser,
  dbUserSession,
} from '../db/schema'

type DbTx = Parameters<Parameters<typeof db.transaction>[0]>[0]

export async function clearDb(tx: DbTx) {
  await tx.delete(dbPick).run()
  await tx.delete(dbGameResult).run()
  await tx.delete(dbRefDivisionTeam).run()
  await tx.delete(dbRefDivision).run()
  await tx.delete(dbRefGame).run()
  await tx.delete(dbRefTeam).run()
  await tx.delete(dbPlayer).run()
  await tx.delete(dbLeague).run()
  await tx.delete(dbUserSession).run()
  await tx.delete(dbUser).run()
}

async function main() {
  console.log('Clearing the DB')
  try {
    await db.transaction(async (tx) => {
      await clearDb(tx)
    })

    console.log('DB has been cleared')
    process.exit(0)
  } catch (e) {
    console.error('Clearing db failed', e)
    process.exit(1)
  }
}

if (import.meta.main) {
  main()
}
