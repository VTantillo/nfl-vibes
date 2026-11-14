import { sql } from 'drizzle-orm'
import { sqliteTable, text, integer } from 'drizzle-orm/sqlite-core'

const timestamps = {
  createdAt: integer('created_at', { mode: 'timestamp' })
    .default(sql`(unixepoch())`)
    .notNull(),
  updatedAt: integer('updated_at', { mode: 'timestamp' }),
  // deletedAt: integer('deleted_at', { mode: 'timestamp' }),
}

export const dbRefTeam = sqliteTable('ref_team', {
  id: text('id').primaryKey().notNull(),
  name: text('name').notNull(),
  fullName: text('short_name').notNull(),
  abreviation: text('abreviation').notNull(),
  ...timestamps,
})
export type RefTeam = typeof dbRefTeam.$inferSelect
export type NewRefTeam = typeof dbRefTeam.$inferInsert

export const dbRefDivision = sqliteTable('ref_division', {
  id: text('id').primaryKey().notNull(),
  name: text('name').notNull(),
  ...timestamps,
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
  week: integer('week').notNull(),
  homeTeamId: text('home_team_id')
    .references(() => dbRefTeam.id, {
      onDelete: 'cascade',
    })
    .notNull(),
  awayTeamId: text('away_team_id')
    .references(() => dbRefTeam.id, {
      onDelete: 'cascade',
    })
    .notNull(),
})
export type RefGame = typeof dbRefGame.$inferSelect
export type NewRefGame = typeof dbRefGame.$inferInsert

export const dbGameResult = sqliteTable('game_result', {
  id: text('id').primaryKey().notNull(),
  gameId: text('game_id')
    .references(() => dbRefGame.id, {
      onDelete: 'cascade',
    })
    .notNull(),
  winningTeamId: text('winning_team_id').references(() => dbRefTeam.id, {
    onDelete: 'cascade',
  }),
  homeScore: integer('home_score').notNull(),
  awayScore: integer('away_score').notNull(),
})
export type GameResult = typeof dbGameResult.$inferSelect
export type NewGameResult = typeof dbGameResult.$inferInsert
