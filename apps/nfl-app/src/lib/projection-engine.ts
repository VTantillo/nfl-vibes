export type ConferenceId = 'AFC' | 'NFC'

export type TiebreakerReason =
  | 'head_to_head'
  | 'division'
  | 'common_games'
  | 'conference'
  | 'sov'
  | 'sos'
  | 'player_pick_faith'
  | 'actual_point_diff'
  | 'unresolved_tie'

export type ProjectionTeamInput = {
  teamId: string
  shortName: string
  fullName: string
  divisionId: string
  divisionName: string
  conference: ConferenceId
}

export type ProjectionGameInput = {
  gameId: string
  week: number
  awayTeamId: string
  homeTeamId: string
  result: {
    status: 'final' | 'tie'
    winningTeamId: string | null
    homeScore: number
    awayScore: number
  } | null
}

export type ProjectionInput = {
  teams: ReadonlyArray<ProjectionTeamInput>
  games: ReadonlyArray<ProjectionGameInput>
  currentPicks: ReadonlyMap<string, string>
}

export type TeamRecord = {
  wins: number
  losses: number
  ties: number
  gamesPlayed: number
  winPct: number
}

export type PickAffinity = {
  pickedToWin: number
  gamesPickedInvolving: number
  ratio: number
}

export type ProjectedDivisionTeam = {
  teamId: string
  shortName: string
  fullName: string
  divisionId: string
  conference: ConferenceId
  divisionRank: number
  record: TeamRecord
  divisionRecord: TeamRecord
  conferenceRecord: TeamRecord
  sov: number
  sos: number
  pickAffinity: PickAffinity
  actualPointDiff: number
  tiebreakerReason: TiebreakerReason | null
  unresolvedTie: boolean
}

export type ProjectedDivisionStandings = {
  divisionId: string
  divisionName: string
  conference: ConferenceId
  teams: Array<ProjectedDivisionTeam>
  stickyOrder: Array<string>
}

export type ProjectedConferenceStandings = {
  conference: ConferenceId
  divisions: Array<ProjectedDivisionStandings>
}

export type ProjectionCoverage = {
  totalGames: number
  resultedGames: number
  pickedRemainingGames: number
  omittedGames: number
}

export type ProjectedStandingsComputation = {
  coverage: ProjectionCoverage
  conferences: Array<ProjectedConferenceStandings>
  stickyDivisionOrderByDivisionId: Map<string, Array<string>>
}

type Rational = {
  num: number
  den: number
}

type MutableRecord = {
  wins: number
  losses: number
  ties: number
}

type ResolvedGame = {
  awayTeamId: string
  homeTeamId: string
  winnerTeamId: string | null
  isTie: boolean
}

type TeamComputationContext = {
  teamsById: ReadonlyMap<string, ProjectionTeamInput>
  resolvedGames: ReadonlyArray<ResolvedGame>
  sovByTeam: ReadonlyMap<string, Rational>
  sosByTeam: ReadonlyMap<string, Rational>
  affinityByTeam: ReadonlyMap<string, { pickedToWin: number; gamesPickedInvolving: number }>
  actualPointDiffByTeam: ReadonlyMap<string, number>
}

const POST_SOS_REASONS: ReadonlySet<TiebreakerReason> = new Set<TiebreakerReason>([
  'player_pick_faith',
  'actual_point_diff',
  'unresolved_tie',
])

const OFFICIAL_DIVISION_STEPS: ReadonlyArray<TiebreakerReason> = [
  'head_to_head',
  'division',
  'common_games',
  'conference',
  'sov',
  'sos',
]

const POST_SOS_FALLBACK_STEPS: ReadonlyArray<TiebreakerReason> = [
  'player_pick_faith',
  'actual_point_diff',
  'unresolved_tie',
]

const CONFERENCE_ORDER: ReadonlyArray<ConferenceId> = ['AFC', 'NFC']

function isPostSosReason(reason: TiebreakerReason): boolean {
  return POST_SOS_REASONS.has(reason)
}

function emptyRecord(): MutableRecord {
  return { wins: 0, losses: 0, ties: 0 }
}

function toTeamRecord(rec: MutableRecord): TeamRecord {
  const gamesPlayed = rec.wins + rec.losses + rec.ties
  return {
    wins: rec.wins,
    losses: rec.losses,
    ties: rec.ties,
    gamesPlayed,
    winPct: gamesPlayed === 0 ? 0 : (rec.wins + rec.ties * 0.5) / gamesPlayed,
  }
}

function recordToRational(rec: MutableRecord): Rational {
  const gamesPlayed = rec.wins + rec.losses + rec.ties
  if (gamesPlayed === 0) return { num: 0, den: 1 }
  return { num: 2 * rec.wins + rec.ties, den: 2 * gamesPlayed }
}

function rationalToNumber(r: Rational): number {
  return r.den === 0 ? 0 : r.num / r.den
}

function compareRational(a: Rational, b: Rational): number {
  const aDen = a.den === 0 ? 1 : a.den
  const bDen = b.den === 0 ? 1 : b.den
  const aNum = a.den === 0 ? 0 : a.num
  const bNum = b.den === 0 ? 0 : b.num
  return aNum * bDen - bNum * aDen
}

function addOutcome(rec: MutableRecord, teamId: string, game: ResolvedGame) {
  if (game.isTie) {
    rec.ties += 1
  } else if (game.winnerTeamId === teamId) {
    rec.wins += 1
  } else {
    rec.losses += 1
  }
}

function computeSubsetRecord(
  teamId: string,
  games: ReadonlyArray<ResolvedGame>,
  opponentPredicate: (opponentId: string) => boolean,
): MutableRecord {
  const rec = emptyRecord()
  for (const game of games) {
    if (game.homeTeamId === teamId && opponentPredicate(game.awayTeamId)) {
      addOutcome(rec, teamId, game)
    } else if (game.awayTeamId === teamId && opponentPredicate(game.homeTeamId)) {
      addOutcome(rec, teamId, game)
    }
  }
  return rec
}

function computeCommonOpponents(
  candidates: ReadonlyArray<string>,
  resolvedGames: ReadonlyArray<ResolvedGame>,
): Set<string> {
  if (candidates.length === 0) return new Set()
  const opponentsPerTeam = candidates.map((teamId) => {
    const opponents = new Set<string>()
    for (const game of resolvedGames) {
      if (game.homeTeamId === teamId) opponents.add(game.awayTeamId)
      else if (game.awayTeamId === teamId) opponents.add(game.homeTeamId)
    }
    return opponents
  })

  const common = new Set<string>()
  const first = opponentsPerTeam[0]!
  for (const opp of first) {
    if (opponentsPerTeam.every((set) => set.has(opp))) {
      common.add(opp)
    }
  }
  return common
}

function selectMaxByRational(
  candidates: ReadonlyArray<string>,
  getValue: (teamId: string) => Rational,
): Array<string> {
  let best: Rational | null = null
  let leaders: Array<string> = []
  for (const teamId of candidates) {
    const value = getValue(teamId)
    if (best === null) {
      best = value
      leaders = [teamId]
      continue
    }
    const cmp = compareRational(value, best)
    if (cmp > 0) {
      best = value
      leaders = [teamId]
    } else if (cmp === 0) {
      leaders.push(teamId)
    }
  }
  return leaders
}

function selectMaxByInteger(
  candidates: ReadonlyArray<string>,
  getValue: (teamId: string) => number,
): Array<string> {
  let best = Number.NEGATIVE_INFINITY
  let leaders: Array<string> = []
  for (const teamId of candidates) {
    const value = getValue(teamId)
    if (value > best) {
      best = value
      leaders = [teamId]
    } else if (value === best) {
      leaders.push(teamId)
    }
  }
  return leaders
}

function selectLeadersForDivisionStep(
  candidates: ReadonlyArray<string>,
  step: TiebreakerReason,
  ctx: TeamComputationContext,
): Array<string> {
  switch (step) {
    case 'head_to_head': {
      const candidateSet = new Set(candidates)
      return selectMaxByRational(candidates, (teamId) =>
        recordToRational(
          computeSubsetRecord(
            teamId,
            ctx.resolvedGames,
            (opp) => opp !== teamId && candidateSet.has(opp),
          ),
        ),
      )
    }
    case 'division': {
      const divisionId = ctx.teamsById.get(candidates[0]!)?.divisionId
      return selectMaxByRational(candidates, (teamId) =>
        recordToRational(
          computeSubsetRecord(
            teamId,
            ctx.resolvedGames,
            (opp) => ctx.teamsById.get(opp)?.divisionId === divisionId,
          ),
        ),
      )
    }
    case 'common_games': {
      const commonOpponents = computeCommonOpponents(candidates, ctx.resolvedGames)
      if (commonOpponents.size === 0) return [...candidates]
      return selectMaxByRational(candidates, (teamId) =>
        recordToRational(
          computeSubsetRecord(teamId, ctx.resolvedGames, (opp) => commonOpponents.has(opp)),
        ),
      )
    }
    case 'conference': {
      const conference = ctx.teamsById.get(candidates[0]!)?.conference
      return selectMaxByRational(candidates, (teamId) =>
        recordToRational(
          computeSubsetRecord(
            teamId,
            ctx.resolvedGames,
            (opp) => ctx.teamsById.get(opp)?.conference === conference,
          ),
        ),
      )
    }
    case 'sov': {
      return selectMaxByRational(
        candidates,
        (teamId) => ctx.sovByTeam.get(teamId) ?? { num: 0, den: 1 },
      )
    }
    case 'sos': {
      return selectMaxByRational(
        candidates,
        (teamId) => ctx.sosByTeam.get(teamId) ?? { num: 0, den: 1 },
      )
    }
    case 'player_pick_faith': {
      return selectMaxByRational(candidates, (teamId) => {
        const aff = ctx.affinityByTeam.get(teamId)
        if (!aff || aff.gamesPickedInvolving === 0) return { num: 0, den: 1 }
        return { num: aff.pickedToWin, den: aff.gamesPickedInvolving }
      })
    }
    case 'actual_point_diff': {
      return selectMaxByInteger(candidates, (teamId) => ctx.actualPointDiffByTeam.get(teamId) ?? 0)
    }
    case 'unresolved_tie': {
      const sorted = candidates.toSorted((a, b) => (a < b ? -1 : a > b ? 1 : 0))
      return [sorted[0]!]
    }
  }
}

function pickDivisionWinner(
  initialCandidates: ReadonlyArray<string>,
  ctx: TeamComputationContext,
): { winner: string; reason: TiebreakerReason } {
  let candidates = [...initialCandidates]
  let stepIndex = 0

  while (stepIndex < OFFICIAL_DIVISION_STEPS.length) {
    const step = OFFICIAL_DIVISION_STEPS[stepIndex]!
    const leaders = selectLeadersForDivisionStep(candidates, step, ctx)
    if (leaders.length === 1) {
      return { winner: leaders[0]!, reason: step }
    }
    if (leaders.length < candidates.length) {
      candidates = leaders
      stepIndex = 0
      continue
    }
    stepIndex += 1
  }

  // Once tied through SOS, narrow the residual group through post-SOS fallbacks without restarting official steps.
  for (const step of POST_SOS_FALLBACK_STEPS) {
    const leaders = selectLeadersForDivisionStep(candidates, step, ctx)
    if (leaders.length === 1) {
      return { winner: leaders[0]!, reason: step }
    }
    candidates = leaders
  }

  const fallback = candidates.toSorted((a, b) => (a < b ? -1 : a > b ? 1 : 0))[0]!
  return { winner: fallback, reason: 'unresolved_tie' }
}

function rankDivisionTiedGroup(
  tiedTeamIds: ReadonlyArray<string>,
  ctx: TeamComputationContext,
): Array<{ teamId: string; tiebreakerReason: TiebreakerReason; unresolvedTie: boolean }> {
  const ordered: Array<{
    teamId: string
    tiebreakerReason: TiebreakerReason
    unresolvedTie: boolean
  }> = []
  let remaining = [...tiedTeamIds]
  let lastReason: TiebreakerReason = 'unresolved_tie'

  while (remaining.length > 1) {
    const { winner, reason } = pickDivisionWinner(remaining, ctx)
    ordered.push({
      teamId: winner,
      tiebreakerReason: reason,
      unresolvedTie: isPostSosReason(reason),
    })
    lastReason = reason
    remaining = remaining.filter((id) => id !== winner)
  }

  if (remaining.length === 1) {
    ordered.push({
      teamId: remaining[0]!,
      tiebreakerReason: lastReason,
      unresolvedTie: isPostSosReason(lastReason),
    })
  }

  return ordered
}

export function computeProjectedStandings(input: ProjectionInput): ProjectedStandingsComputation {
  const teamsById = new Map<string, ProjectionTeamInput>()
  const overallRecords = new Map<string, MutableRecord>()
  const scheduledOpponentsByTeam = new Map<string, Array<string>>()
  const affinityByTeam = new Map<string, { pickedToWin: number; gamesPickedInvolving: number }>()
  const actualPointDiffByTeam = new Map<string, number>()

  for (const team of input.teams) {
    teamsById.set(team.teamId, team)
    overallRecords.set(team.teamId, emptyRecord())
    scheduledOpponentsByTeam.set(team.teamId, [])
    affinityByTeam.set(team.teamId, { pickedToWin: 0, gamesPickedInvolving: 0 })
    actualPointDiffByTeam.set(team.teamId, 0)
  }

  const resolvedGames: Array<ResolvedGame> = []
  let resultedGames = 0
  let pickedRemainingGames = 0
  let omittedGames = 0

  const recordResolvedGame = (resolved: ResolvedGame) => {
    resolvedGames.push(resolved)
    const homeRec = overallRecords.get(resolved.homeTeamId)
    const awayRec = overallRecords.get(resolved.awayTeamId)
    if (homeRec) addOutcome(homeRec, resolved.homeTeamId, resolved)
    if (awayRec) addOutcome(awayRec, resolved.awayTeamId, resolved)
  }

  for (const game of input.games) {
    const { awayTeamId, homeTeamId } = game
    scheduledOpponentsByTeam.get(homeTeamId)?.push(awayTeamId)
    scheduledOpponentsByTeam.get(awayTeamId)?.push(homeTeamId)

    const pickedTeamId = input.currentPicks.get(game.gameId)
    if (pickedTeamId === homeTeamId || pickedTeamId === awayTeamId) {
      const homeAff = affinityByTeam.get(homeTeamId)
      const awayAff = affinityByTeam.get(awayTeamId)
      if (homeAff) {
        homeAff.gamesPickedInvolving += 1
        if (pickedTeamId === homeTeamId) homeAff.pickedToWin += 1
      }
      if (awayAff) {
        awayAff.gamesPickedInvolving += 1
        if (pickedTeamId === awayTeamId) awayAff.pickedToWin += 1
      }
    }

    if (game.result !== null) {
      resultedGames += 1
      actualPointDiffByTeam.set(
        homeTeamId,
        (actualPointDiffByTeam.get(homeTeamId) ?? 0) +
          (game.result.homeScore - game.result.awayScore),
      )
      actualPointDiffByTeam.set(
        awayTeamId,
        (actualPointDiffByTeam.get(awayTeamId) ?? 0) +
          (game.result.awayScore - game.result.homeScore),
      )

      const isTie = game.result.status === 'tie' || game.result.winningTeamId === null
      recordResolvedGame({
        awayTeamId,
        homeTeamId,
        winnerTeamId: isTie ? null : game.result.winningTeamId,
        isTie,
      })
      continue
    }

    if (pickedTeamId === homeTeamId || pickedTeamId === awayTeamId) {
      pickedRemainingGames += 1
      recordResolvedGame({
        awayTeamId,
        homeTeamId,
        winnerTeamId: pickedTeamId,
        isTie: false,
      })
      continue
    }

    omittedGames += 1
  }

  const sovByTeam = new Map<string, Rational>()
  const sosByTeam = new Map<string, Rational>()

  for (const team of input.teams) {
    const teamId = team.teamId

    let sovWins = 0
    let sovLosses = 0
    let sovTies = 0
    for (const game of resolvedGames) {
      if (game.isTie || game.winnerTeamId !== teamId) continue
      const beatenOpponentId = game.homeTeamId === teamId ? game.awayTeamId : game.homeTeamId
      const oppRec = overallRecords.get(beatenOpponentId)
      if (!oppRec) continue
      sovWins += oppRec.wins
      sovLosses += oppRec.losses
      sovTies += oppRec.ties
    }
    sovByTeam.set(teamId, recordToRational({ wins: sovWins, losses: sovLosses, ties: sovTies }))

    let sosWins = 0
    let sosLosses = 0
    let sosTies = 0
    for (const oppId of scheduledOpponentsByTeam.get(teamId) ?? []) {
      const oppRec = overallRecords.get(oppId)
      if (!oppRec) continue
      sosWins += oppRec.wins
      sosLosses += oppRec.losses
      sosTies += oppRec.ties
    }
    sosByTeam.set(teamId, recordToRational({ wins: sosWins, losses: sosLosses, ties: sosTies }))
  }

  const ctx: TeamComputationContext = {
    teamsById,
    resolvedGames,
    sovByTeam,
    sosByTeam,
    affinityByTeam,
    actualPointDiffByTeam,
  }

  const divisionsById = new Map<
    string,
    { divisionId: string; divisionName: string; conference: ConferenceId; teamIds: Array<string> }
  >()
  for (const team of input.teams) {
    let div = divisionsById.get(team.divisionId)
    if (!div) {
      div = {
        divisionId: team.divisionId,
        divisionName: team.divisionName,
        conference: team.conference,
        teamIds: [],
      }
      divisionsById.set(team.divisionId, div)
    }
    div.teamIds.push(team.teamId)
  }

  const stickyDivisionOrderByDivisionId = new Map<string, Array<string>>()
  const divisionsByConference = new Map<ConferenceId, Array<ProjectedDivisionStandings>>()

  for (const div of divisionsById.values()) {
    const sortedByOverall = div.teamIds.toSorted((a, b) => {
      const ra = recordToRational(overallRecords.get(a) ?? emptyRecord())
      const rb = recordToRational(overallRecords.get(b) ?? emptyRecord())
      return compareRational(rb, ra) || (a < b ? -1 : a > b ? 1 : 0)
    })

    const rankedEntries: Array<{
      teamId: string
      tiebreakerReason: TiebreakerReason | null
      unresolvedTie: boolean
    }> = []

    let i = 0
    while (i < sortedByOverall.length) {
      const groupStartRational = recordToRational(
        overallRecords.get(sortedByOverall[i]!) ?? emptyRecord(),
      )
      let j = i + 1
      while (
        j < sortedByOverall.length &&
        compareRational(
          recordToRational(overallRecords.get(sortedByOverall[j]!) ?? emptyRecord()),
          groupStartRational,
        ) === 0
      ) {
        j += 1
      }

      const tiedGroup = sortedByOverall.slice(i, j)
      if (tiedGroup.length === 1) {
        rankedEntries.push({
          teamId: tiedGroup[0]!,
          tiebreakerReason: null,
          unresolvedTie: false,
        })
      } else {
        rankedEntries.push(...rankDivisionTiedGroup(tiedGroup, ctx))
      }
      i = j
    }

    const teams: Array<ProjectedDivisionTeam> = rankedEntries.map((entry, index) => {
      const meta = teamsById.get(entry.teamId)!
      const overall = toTeamRecord(overallRecords.get(entry.teamId) ?? emptyRecord())
      const divisionRecord = toTeamRecord(
        computeSubsetRecord(
          entry.teamId,
          resolvedGames,
          (opp) => teamsById.get(opp)?.divisionId === div.divisionId,
        ),
      )
      const conferenceRecord = toTeamRecord(
        computeSubsetRecord(
          entry.teamId,
          resolvedGames,
          (opp) => teamsById.get(opp)?.conference === div.conference,
        ),
      )
      const aff = affinityByTeam.get(entry.teamId) ?? { pickedToWin: 0, gamesPickedInvolving: 0 }

      return {
        teamId: meta.teamId,
        shortName: meta.shortName,
        fullName: meta.fullName,
        divisionId: meta.divisionId,
        conference: meta.conference,
        divisionRank: index + 1,
        record: overall,
        divisionRecord,
        conferenceRecord,
        sov: rationalToNumber(sovByTeam.get(entry.teamId) ?? { num: 0, den: 1 }),
        sos: rationalToNumber(sosByTeam.get(entry.teamId) ?? { num: 0, den: 1 }),
        pickAffinity: {
          pickedToWin: aff.pickedToWin,
          gamesPickedInvolving: aff.gamesPickedInvolving,
          ratio: aff.gamesPickedInvolving === 0 ? 0 : aff.pickedToWin / aff.gamesPickedInvolving,
        },
        actualPointDiff: actualPointDiffByTeam.get(entry.teamId) ?? 0,
        tiebreakerReason: entry.tiebreakerReason,
        unresolvedTie: entry.unresolvedTie,
      }
    })

    const stickyOrder = teams.map((t) => t.teamId)
    stickyDivisionOrderByDivisionId.set(div.divisionId, stickyOrder)

    const standing: ProjectedDivisionStandings = {
      divisionId: div.divisionId,
      divisionName: div.divisionName,
      conference: div.conference,
      teams,
      stickyOrder,
    }

    const list = divisionsByConference.get(div.conference)
    if (list) list.push(standing)
    else divisionsByConference.set(div.conference, [standing])
  }

  const conferences: Array<ProjectedConferenceStandings> = CONFERENCE_ORDER.filter((c) =>
    divisionsByConference.has(c),
  ).map((conference) => ({
    conference,
    divisions: (divisionsByConference.get(conference) ?? []).toSorted((a, b) =>
      a.divisionName.localeCompare(b.divisionName),
    ),
  }))

  return {
    coverage: {
      totalGames: input.games.length,
      resultedGames,
      pickedRemainingGames,
      omittedGames,
    },
    conferences,
    stickyDivisionOrderByDivisionId,
  }
}
