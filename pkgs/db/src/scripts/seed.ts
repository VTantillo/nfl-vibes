import { db } from '../db/client'
import {
  dbRefDivision,
  dbRefTeam,
  dbRefDivisionTeam,
  dbRefGame,
  // dbGameResult,
  dbLeague,
  dbPlayer,
  dbUser,
} from '../db/schema'
import { dbLaunchUsers, dbOurLeague, dbPlayers, launchUserSlugs } from './league'
import { dbDivisions, dbDivisionTeams, dbTeams } from './ref-data'
// import { dbGameResults } from './results'
import { dbGames, dbPostSeasonGames } from './schedule'

async function main() {
  try {
    await db.transaction(async (tx) => {
      await tx.insert(dbRefTeam).values(Object.values(dbTeams)).run()
      await tx.insert(dbRefDivision).values(Object.values(dbDivisions)).run()
      await tx.insert(dbRefDivisionTeam).values(Object.values(dbDivisionTeams)).run()

      await tx.insert(dbRefGame).values(dbGames).run()
      await tx.insert(dbRefGame).values(dbPostSeasonGames).run()

      // await tx.insert(dbGameResult).values(dbGameResults).run()

      await tx
        .insert(dbUser)
        .values(launchUserSlugs.map((slug) => dbLaunchUsers[slug]))
        .run()

      await tx.insert(dbLeague).values(dbOurLeague).run()
      await tx.insert(dbPlayer).values(dbPlayers).run()
    })

    console.log('DB has been seeded')
    process.exit(0)
  } catch (e) {
    console.error('Seeding db failed', e)
    process.exit(1)
  }
}

main()
