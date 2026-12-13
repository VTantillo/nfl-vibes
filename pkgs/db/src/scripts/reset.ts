import { db } from '../db/client'
import {
  dbLeague,
  dbPlayer,
  dbRefDivision,
  dbRefGame,
  dbRefTeam,
  dbUser,
  dbUserSession,
} from '../db/schema'

async function main() {
  console.log('Resetting the DB')
  try {
    await db.transaction(async (tx) => {
      await tx.delete(dbRefDivision).run()
      await tx.delete(dbRefTeam).run()
      await tx.delete(dbRefGame).run()
      await tx.delete(dbLeague).run()
      await tx.delete(dbPlayer).run()
      await tx.delete(dbUserSession).run()
      await tx.delete(dbUser).run()
    })

    console.log('DB has been reset')
    process.exit(0)
  } catch (e) {
    console.error('Resetting db failed', e)
    process.exit(1)
  }
}

main()
