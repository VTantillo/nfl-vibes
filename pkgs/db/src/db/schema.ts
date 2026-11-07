import { pgTable, text, timestamp, integer } from 'drizzle-orm/pg-core'

const timestamps = {
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at'),
  // deletedAt: timestamp('deleted_at'),
}

export const dbRefTeam = pgTable('ref_team', {
  id: text('id').primaryKey().notNull(),
  name: text('name').notNull(),
  fullName: text('short_name').notNull(),
  abreviation: text('abreviation').notNull(),
  ...timestamps,
})
export type RefTeam = typeof dbRefTeam.$inferSelect
export type NewRefTeam = typeof dbRefTeam.$inferInsert

export const dbRefDivision = pgTable('ref_division', {
  id: text('id').primaryKey().notNull(),
  name: text('name').notNull(),
  ...timestamps,
})
export type RefDivision = typeof dbRefDivision.$inferSelect
export type NewRefDivision = typeof dbRefDivision.$inferInsert

export const dbRefDivisionTeam = pgTable('ref_division_team', {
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

export const dbRefGame = pgTable('ref_game', {
  id: text('id').primaryKey().notNull(),
  season: integer('seasson').notNull(),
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

export const dbGameResult = pgTable('game_result', {
  id: text('id').primaryKey().notNull(),
  gameId: text('game_id')
    .references(() => dbRefGame.id, {
      onDelete: 'cascade',
    })
    .notNull(),
  winningTeamId: text('winnging_team_id').references(() => dbRefTeam.id, {
    onDelete: 'cascade',
  }),
  homeScore: integer('home_score').notNull(),
  awayScore: integer('away_score').notNull(),
})
export type GameResult = typeof dbGameResult.$inferSelect
export type NewGameResult = typeof dbGameResult.$inferInsert
