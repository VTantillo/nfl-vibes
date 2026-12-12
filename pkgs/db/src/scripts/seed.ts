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
import { createInviteToken } from './invite-token'
import { dbLaunchUsers, dbOurLeague, dbPlayers, launchUserSlugs } from './league'
import { dbDivisions, dbDivisionTeams, dbTeams } from './ref-data'
// import { dbGameResults } from './results'
import { dbGames, dbPostSeasonGames } from './schedule'

async function main() {
  try {
    const seededInvites = await Promise.all(
      dbPlayers.map(async (player) => {
        const { token, secretHash } = await createInviteToken(player.id)
        const user = launchUserSlugs
          .map((slug) => dbLaunchUsers[slug])
          .find((candidate) => candidate.id === player.userId)
        return {
          displayName: user?.displayName ?? player.userId,
          path: `/join/${token}`,
          playerRow: { ...player, inviteTokenHash: secretHash },
        }
      }),
    )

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
      await tx
        .insert(dbPlayer)
        .values(seededInvites.map((entry) => entry.playerRow))
        .run()
    })

    console.log('DB has been seeded')
    for (const entry of seededInvites) {
      console.log(`  ${entry.displayName}: ${entry.path}`)
    }
    process.exit(0)
  } catch (e) {
    console.error('Seeding db failed', e)
    process.exit(1)
  }
}

main()
