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

type DbTx = Parameters<Parameters<typeof db.transaction>[0]>[0]

export async function prepareSeededInvites() {
  const seedSecret = process.env.INVITE_SEED_SECRET?.trim()
  if (!seedSecret) {
    throw new Error(
      'INVITE_SEED_SECRET is not set. Add INVITE_SEED_SECRET=<secret> to .env (or .env.turso) so invite links stay stable across resets.',
    )
  }

  return Promise.all(
    dbPlayers.map(async (player) => {
      const { token, secretHash } = await createInviteToken(player.id, seedSecret)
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
}

export async function seedBase(
  tx: DbTx,
  seededInvites: Awaited<ReturnType<typeof prepareSeededInvites>>,
) {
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
}

async function main() {
  try {
    const seededInvites = await prepareSeededInvites()

    await db.transaction(async (tx) => {
      await seedBase(tx, seededInvites)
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

if (import.meta.main) {
  main()
}
