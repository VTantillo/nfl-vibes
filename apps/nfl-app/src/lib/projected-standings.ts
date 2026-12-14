import type { Client } from '@libsql/client'

import { loadLeagueSession } from './league-session'
import {
  attachActualDeltas,
  computeProjectedStandings,
  type ConferenceId,
  type PickAffinity,
  type PlayoffStatusDelta,
  type ProjectedConferenceStandings,
  type ProjectedConferenceTeam,
  type ProjectedDivisionStandings,
  type ProjectedDivisionTeam,
  type ProjectedPlayoffSeed,
  type ProjectionCoverage,
  type ProjectionGameInput,
  type ProjectionTeamInput,
  type TeamProjectionDelta,
  type TeamRecord,
  type TiebreakerReason,
} from './projection-engine'
import getLeaguePlayers from './queries/get-league-players.sql'
import getPlayerSeasonCurrentPicks from './queries/get-player-season-current-picks.sql'
import getSeasonGamesWithResults from './queries/get-season-games-with-results.sql'
import getTeamsWithDivisions from './queries/get-teams-with-divisions.sql'

export type {
  ConferenceId,
  PickAffinity,
  PlayoffStatusDelta,
  ProjectedConferenceStandings,
  ProjectedConferenceTeam,
  ProjectedDivisionStandings,
  ProjectedDivisionTeam,
  ProjectedPlayoffSeed,
  ProjectionCoverage,
  TeamProjectionDelta,
  TeamRecord,
  TiebreakerReason,
}

export const ACTUAL_STANDINGS_VIEW = 'actual' as const

export type ProjectedStandingsPlayer = {
  id: string
  userId: string
  displayName: string
  initials: string
  isOwner: boolean
  isCurrentUser: boolean
}

export type ProjectedStandingsResult =
  | { status: 'unauthorized' }
  | {
      status: 'ready'
      mode: 'actual' | 'player'
      leagueId: string
      leagueName: string
      season: number | null
      currentUser: {
        id: string
        displayName: string
        isOwner: boolean
      }
      players: Array<ProjectedStandingsPlayer>
      targetPlayer: ProjectedStandingsPlayer | null
      coverage: ProjectionCoverage
      conferences: Array<ProjectedConferenceStandings>
    }

export type LoadProjectedStandingsInput = {
  leagueId?: string
  authCookie: string | undefined
  playerId?: string
}

function makeInitials(displayName: string): string {
  const parts = displayName.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return '?'
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase()
  return `${parts[0]![0] ?? ''}${parts[1]![0] ?? ''}`.toUpperCase()
}

function toConferenceId(raw: string): ConferenceId {
  return raw.toUpperCase() === 'NFC' ? 'NFC' : 'AFC'
}

export async function loadProjectedStandings(
  db: Client,
  input: LoadProjectedStandingsInput,
): Promise<ProjectedStandingsResult> {
  const session = await loadLeagueSession(db, input.leagueId, input.authCookie)
  if (session.status === 'unauthorized') {
    return { status: 'unauthorized' }
  }

  const [playerRows, teamRows, gameRows] = await Promise.all([
    getLeaguePlayers.run(db, { league_id: session.leagueId }),
    getTeamsWithDivisions.run(db),
    getSeasonGamesWithResults.run(db),
  ])

  const players: Array<ProjectedStandingsPlayer> = playerRows.map((row) => ({
    id: row.player_id,
    userId: row.user_id,
    displayName: row.display_name,
    initials: makeInitials(row.display_name),
    isOwner: Boolean(row.is_owner),
    isCurrentUser: row.user_id === session.currentUser.id,
  }))

  const currentUserPlayer = players.find((p) => p.isCurrentUser) ?? players[0]
  if (!currentUserPlayer) {
    return { status: 'unauthorized' }
  }

  const isActualMode = input.playerId === ACTUAL_STANDINGS_VIEW
  const targetPlayer = isActualMode
    ? null
    : ((input.playerId ? players.find((p) => p.id === input.playerId) : undefined) ??
      currentUserPlayer)

  const regularSeasonGames: Array<ProjectionGameInput> = []
  let season: number | null = null

  for (const row of gameRows) {
    if (season === null) season = row.season
    if (
      row.week === null ||
      row.week < 1 ||
      row.week > 18 ||
      row.away_team_id === null ||
      row.home_team_id === null
    ) {
      continue
    }
    regularSeasonGames.push({
      gameId: row.game_id,
      week: row.week,
      awayTeamId: row.away_team_id,
      homeTeamId: row.home_team_id,
      result:
        row.result_status === null
          ? null
          : {
              status: row.result_status === 'tie' ? 'tie' : 'final',
              winningTeamId: row.winning_team_id,
              homeScore: row.home_score ?? 0,
              awayScore: row.away_score ?? 0,
            },
    })
  }

  const pickRows =
    season === null || targetPlayer === null
      ? []
      : await getPlayerSeasonCurrentPicks.run(db, {
          player_id: targetPlayer.id,
          season,
        })

  const currentPicks = new Map<string, string>()
  for (const row of pickRows) {
    currentPicks.set(row.game_id, row.team_id)
  }

  const teams: Array<ProjectionTeamInput> = teamRows.map((row) => ({
    teamId: row.team_id,
    shortName: row.short_name,
    fullName: row.full_name,
    divisionId: row.division_id,
    divisionName: row.division_name,
    conference: toConferenceId(row.conference),
  }))

  const actual = computeProjectedStandings({
    teams,
    games: regularSeasonGames,
    currentPicks: new Map(),
  })

  const computed = isActualMode
    ? actual
    : attachActualDeltas(
        computeProjectedStandings({
          teams,
          games: regularSeasonGames,
          currentPicks,
        }),
        actual,
      )

  return {
    status: 'ready',
    mode: isActualMode ? 'actual' : 'player',
    leagueId: session.leagueId,
    leagueName: session.leagueName,
    season,
    currentUser: session.currentUser,
    players,
    targetPlayer,
    coverage: computed.coverage,
    conferences: computed.conferences,
  }
}
