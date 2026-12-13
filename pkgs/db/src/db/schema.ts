import { sql } from 'drizzle-orm'
import { index, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core'

// const timestamps = {
//   createdAt: integer('created_at', { mode: 'timestamp' })
//     .default(sql`(unixepoch())`)
//     .notNull(),
//   updatedAt: integer('updated_at', { mode: 'timestamp' }),
//   // deletedAt: integer('deleted_at', { mode: 'timestamp' }),
// }

export const dbRefTeam = sqliteTable('ref_team', {
  id: text('id').primaryKey().notNull(),
  name: text('short_name').notNull(),
  fullName: text('name').notNull(),
})
export type RefTeam = typeof dbRefTeam.$inferSelect
export type NewRefTeam = typeof dbRefTeam.$inferInsert

export const dbRefDivision = sqliteTable('ref_division', {
  id: text('id').primaryKey().notNull(),
  name: text('name').notNull(),
  conference: text('conference').notNull(),
})
export type RefDivision = typeof dbRefDivision.$inferSelect
export type NewRefDivision = typeof dbRefDivision.$inferInsert

export const dbRefDivisionTeam = sqliteTable('ref_division_team', {
  id: text('id').primaryKey().notNull(),
  divisionId: text('division_id')
    .references(() => dbRefDivision.id, {
      onDelete: 'cascade',
    })
    .notNull(),
  teamId: text('team_id')
    .references(() => dbRefTeam.id, {
      onDelete: 'cascade',
    })
    .notNull(),
})
export type RefDivisionTeam = typeof dbRefDivisionTeam.$inferSelect
export type NewRefDivisionTeam = typeof dbRefDivisionTeam.$inferInsert

export const dbRefGame = sqliteTable('ref_game', {
  id: text('id').primaryKey().notNull(),
  season: integer('season').notNull(),
  week: integer('week'),
  kickoffAt: integer('kickoff_at', { mode: 'timestamp' }),
  homeTeamId: text('home_team_id').references(() => dbRefTeam.id, {
    onDelete: 'cascade',
  }),
  awayTeamId: text('away_team_id').references(() => dbRefTeam.id, {
    onDelete: 'cascade',
  }),
})
export type RefGame = typeof dbRefGame.$inferSelect
export type NewRefGame = typeof dbRefGame.$inferInsert

export const dbGameResult = sqliteTable('game_result', {
  id: text('id')
    .primaryKey()
    .references(() => dbRefGame.id, {
      onDelete: 'cascade',
    })
    .notNull(),
  winningTeamId: text('winning_team_id').references(() => dbRefTeam.id, {
    onDelete: 'cascade',
  }),
  homeScore: integer('home_score').notNull(),
  awayScore: integer('away_score').notNull(),
  resultStatus: text('result_status').notNull(),
})
export type GameResult = typeof dbGameResult.$inferSelect
export type NewGameResult = typeof dbGameResult.$inferInsert

export const dbUser = sqliteTable('user', {
  id: text('id').primaryKey().notNull(),
  displayName: text('display_name').notNull(),
  isAdmin: integer('is_admin', { mode: 'boolean' }).notNull().default(false),
  createdAt: integer('created_at', { mode: 'timestamp' })
    .default(sql`(unixepoch())`)
    .notNull(),
  updatedAt: integer('updated_at', { mode: 'timestamp' })
    .$onUpdate(() => new Date())
    .default(sql`(unixepoch())`)
    .notNull(),
})
export type User = typeof dbUser.$inferSelect
export type NewUser = typeof dbUser.$inferInsert

export const dbUserSession = sqliteTable(
  'user_session',
  {
    id: text('id').primaryKey().notNull(),
    userId: text('user_id')
      .references(() => dbUser.id, {
        onDelete: 'cascade',
      })
      .notNull(),
    tokenHash: text('token_hash').notNull(),
    createdAt: integer('created_at', { mode: 'timestamp' })
      .default(sql`(unixepoch())`)
      .notNull(),
  },
  (table) => [
    uniqueIndex('user_session_token_hash_unique').on(table.tokenHash),
    index('user_session_user_id_idx').on(table.userId),
  ],
)
export type UserSession = typeof dbUserSession.$inferSelect
export type NewUserSession = typeof dbUserSession.$inferInsert

export const dbLeague = sqliteTable('league', {
  id: text('id').primaryKey().notNull(),
  name: text('name').notNull(),
  createdBy: text('created_by')
    .references(() => dbUser.id, {
      onDelete: 'restrict',
    })
    .notNull(),
  currentSeason: integer('current_season'),
  currentWeek: integer('current_week'),
  locksAt: integer('locks_at', { mode: 'timestamp' }),
  bracketLocksAt: integer('bracket_locks_at', { mode: 'timestamp' }),
})
export type League = typeof dbLeague.$inferSelect
export type NewLeague = typeof dbLeague.$inferInsert

export const dbPlayer = sqliteTable(
  'player',
  {
    id: text('id').primaryKey().notNull(),
    leagueId: text('league_id')
      .references(() => dbLeague.id, {
        onDelete: 'cascade',
      })
      .notNull(),
    userId: text('user_id')
      .references(() => dbUser.id, {
        onDelete: 'restrict',
      })
      .notNull(),
    joinedAt: integer('joined_at', { mode: 'timestamp' })
      .default(sql`(unixepoch())`)
      .notNull(),
    inviteTokenHash: text('invite_token_hash'),
  },
  (table) => [uniqueIndex('player_league_user_unique').on(table.leagueId, table.userId)],
)
export type Player = typeof dbPlayer.$inferSelect
export type NewPlayer = typeof dbPlayer.$inferInsert

export const dbPick = sqliteTable(
  'pick',
  {
    id: text('id').primaryKey().notNull(),
    playerId: text('player_id')
      .references(() => dbPlayer.id, {
        onDelete: 'cascade',
      })
      .notNull(),
    gameId: text('game_id')
      .references(() => dbRefGame.id, {
        onDelete: 'cascade',
      })
      .notNull(),
    teamId: text('team_id')
      .references(() => dbRefTeam.id, {
        onDelete: 'cascade',
      })
      .notNull(),
    createdAt: integer('created_at', { mode: 'timestamp' })
      .default(sql`(unixepoch())`)
      .notNull(),
    invalidatedAt: integer('invalidated_at', { mode: 'timestamp' }),
    invalidatedReason: text('invalidated_reason'),
  },
  (table) => [
    uniqueIndex('pick_current_player_game')
      .on(table.playerId, table.gameId)
      .where(sql`${table.invalidatedAt} is null`),
  ],
)
export type Pick = typeof dbPick.$inferSelect
export type NewPick = typeof dbPick.$inferInsert

export const invalidation_reasons = [
  'player_changed_pick',
  'projected_matchup_changed',
  'admin_changed_pick',
]
