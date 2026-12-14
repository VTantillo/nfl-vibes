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

export type PlayoffStatusDelta = 'in' | 'out' | 'unchanged_in' | 'unchanged_out'

export type TeamProjectionDelta = {
  wins: number
  losses: number
  ties: number
  divisionRank: number
  conferenceRank: number
  playoffSeed: number | null
  playoffStatus: PlayoffStatusDelta
  actualRecord: TeamRecord
  actualDivisionRank: number
  actualConferenceRank: number
  actualPlayoffSeed: number | null
}

export type ProjectedDivisionTeam = {
  teamId: string
  shortName: string
  fullName: string
  divisionId: string
  conference: ConferenceId
  divisionRank: number
  conferenceRank: number
  playoffSeed: number | null
  isDivisionWinner: boolean
  record: TeamRecord
  divisionRecord: TeamRecord
  conferenceRecord: TeamRecord
  sov: number
  sos: number
  pickAffinity: PickAffinity
  actualPointDiff: number
  tiebreakerReason: TiebreakerReason | null
  unresolvedTie: boolean
  delta: TeamProjectionDelta
}

export type ProjectedConferenceTeam = {
  conferenceRank: number
  teamId: string
  shortName: string
  fullName: string
  divisionId: string
  divisionName: string
  conference: ConferenceId
  divisionRank: number
  playoffSeed: number | null
  isDivisionWinner: boolean
  record: TeamRecord
  divisionRecord: TeamRecord
  conferenceRecord: TeamRecord
  sov: number
  sos: number
  tiebreakerReason: TiebreakerReason | null
  unresolvedTie: boolean
  delta: TeamProjectionDelta
}

export type ProjectedPlayoffSeed = {
  seed: number
  teamId: string
  shortName: string
  fullName: string
  divisionId: string
  divisionName: string
  conference: ConferenceId
  isDivisionWinner: boolean
  hasBye: boolean
  record: TeamRecord
  conferenceRecord: TeamRecord
  sov: number
  sos: number
  tiebreakerReason: TiebreakerReason | null
  unresolvedTie: boolean
  delta: TeamProjectionDelta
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
  playoffSeeds: Array<ProjectedPlayoffSeed>
  teams: Array<ProjectedConferenceTeam>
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

const OFFICIAL_WILDCARD_STEPS: ReadonlyArray<TiebreakerReason> = [
  'head_to_head',
  'conference',
  'common_games',
  'sov',
  'sos',
]

const POST_SOS_FALLBACK_STEPS: ReadonlyArray<TiebreakerReason> = [
  'player_pick_faith',
  'actual_point_diff',
  'unresolved_tie',
]

const PLAYOFF_SEEDS_PER_CONFERENCE = 7
const WILDCARD_COMMON_GAMES_MIN = 4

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

function runTiebreakerLadder(
  initialCandidates: ReadonlyArray<string>,
  officialSteps: ReadonlyArray<TiebreakerReason>,
  selectLeaders: (candidates: ReadonlyArray<string>, step: TiebreakerReason) => Array<string>,
): { winner: string; reason: TiebreakerReason } {
  let candidates = [...initialCandidates]
  let stepIndex = 0

  while (stepIndex < officialSteps.length) {
    const step = officialSteps[stepIndex]!
    const leaders = selectLeaders(candidates, step)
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
    const leaders = selectLeaders(candidates, step)
    if (leaders.length === 1) {
      return { winner: leaders[0]!, reason: step }
    }
    candidates = leaders
  }

  const fallback = candidates.toSorted((a, b) => (a < b ? -1 : a > b ? 1 : 0))[0]!
  return { winner: fallback, reason: 'unresolved_tie' }
}

function rankTiedGroup(
  tiedTeamIds: ReadonlyArray<string>,
  pickWinner: (candidates: ReadonlyArray<string>) => { winner: string; reason: TiebreakerReason },
): Array<{ teamId: string; tiebreakerReason: TiebreakerReason; unresolvedTie: boolean }> {
  const ordered: Array<{
    teamId: string
    tiebreakerReason: TiebreakerReason
    unresolvedTie: boolean
  }> = []
  let remaining = [...tiedTeamIds]
  let lastReason: TiebreakerReason = 'unresolved_tie'

  while (remaining.length > 1) {
    const { winner, reason } = pickWinner(remaining)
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

function pickDivisionWinner(
  initialCandidates: ReadonlyArray<string>,
  ctx: TeamComputationContext,
): { winner: string; reason: TiebreakerReason } {
  return runTiebreakerLadder(initialCandidates, OFFICIAL_DIVISION_STEPS, (candidates, step) =>
    selectLeadersForDivisionStep(candidates, step, ctx),
  )
}

function rankDivisionTiedGroup(
  tiedTeamIds: ReadonlyArray<string>,
  ctx: TeamComputationContext,
): Array<{ teamId: string; tiebreakerReason: TiebreakerReason; unresolvedTie: boolean }> {
  return rankTiedGroup(tiedTeamIds, (remaining) => pickDivisionWinner(remaining, ctx))
}

function selectLeadersForWildCardStep(
  candidates: ReadonlyArray<string>,
  step: TiebreakerReason,
  ctx: TeamComputationContext,
): Array<string> {
  switch (step) {
    case 'head_to_head': {
      if (candidates.length === 2) {
        const [a, b] = [candidates[0]!, candidates[1]!]
        const recA = computeSubsetRecord(a, ctx.resolvedGames, (opp) => opp === b)
        if (recA.wins + recA.losses + recA.ties === 0) {
          return [...candidates]
        }
        return selectLeadersForDivisionStep(candidates, 'head_to_head', ctx)
      }

      // 3+ clubs: head-to-head sweep (one club defeated every other club, or one club lost to every other club)
      for (const teamId of candidates) {
        const defeatedAll = candidates.every((other) => {
          if (other === teamId) return true
          const rec = computeSubsetRecord(teamId, ctx.resolvedGames, (opp) => opp === other)
          return rec.wins > 0 && rec.losses === 0 && rec.ties === 0
        })
        if (defeatedAll) {
          return [teamId]
        }
      }

      for (const teamId of candidates) {
        const lostToAll = candidates.every((other) => {
          if (other === teamId) return true
          const rec = computeSubsetRecord(teamId, ctx.resolvedGames, (opp) => opp === other)
          return rec.losses > 0 && rec.wins === 0 && rec.ties === 0
        })
        if (lostToAll) {
          return candidates.filter((id) => id !== teamId)
        }
      }

      return [...candidates]
    }
    case 'common_games': {
      const commonOpponents = computeCommonOpponents(candidates, ctx.resolvedGames)
      if (commonOpponents.size === 0) return [...candidates]
      const recordsByTeam = new Map<string, MutableRecord>()
      for (const teamId of candidates) {
        const rec = computeSubsetRecord(teamId, ctx.resolvedGames, (opp) =>
          commonOpponents.has(opp),
        )
        if (rec.wins + rec.losses + rec.ties < WILDCARD_COMMON_GAMES_MIN) {
          return [...candidates]
        }
        recordsByTeam.set(teamId, rec)
      }
      return selectMaxByRational(candidates, (teamId) =>
        recordToRational(recordsByTeam.get(teamId) ?? emptyRecord()),
      )
    }
    default:
      return selectLeadersForDivisionStep(candidates, step, ctx)
  }
}

function preTrimWildCardByDivision(
  candidates: ReadonlyArray<string>,
  ctx: TeamComputationContext,
  stickyDivisionOrderByDivisionId: ReadonlyMap<string, Array<string>>,
): Array<string> {
  const bestByDivision = new Map<string, { teamId: string; orderIndex: number }>()
  for (const teamId of candidates) {
    const divisionId = ctx.teamsById.get(teamId)?.divisionId ?? ''
    const stickyOrder = stickyDivisionOrderByDivisionId.get(divisionId) ?? []
    const orderIndex = stickyOrder.indexOf(teamId)
    const normalizedIndex = orderIndex === -1 ? Number.MAX_SAFE_INTEGER : orderIndex
    const existing = bestByDivision.get(divisionId)
    if (!existing || normalizedIndex < existing.orderIndex) {
      bestByDivision.set(divisionId, { teamId, orderIndex: normalizedIndex })
    }
  }
  return Array.from(bestByDivision.values(), (entry) => entry.teamId)
}

function pickWildCardWinner(
  initialCandidates: ReadonlyArray<string>,
  ctx: TeamComputationContext,
  stickyDivisionOrderByDivisionId: ReadonlyMap<string, Array<string>>,
  divisionTeamsById: ReadonlyMap<string, ProjectedDivisionTeam>,
): { winner: string; reason: TiebreakerReason } {
  const divisionIds = new Set(
    initialCandidates.map((teamId) => ctx.teamsById.get(teamId)?.divisionId ?? ''),
  )

  if (divisionIds.size === 1) {
    const divisionId = ctx.teamsById.get(initialCandidates[0]!)?.divisionId ?? ''
    const stickyOrder = stickyDivisionOrderByDivisionId.get(divisionId) ?? []
    const winner = initialCandidates.toSorted((a, b) => {
      const ia = stickyOrder.indexOf(a)
      const ib = stickyOrder.indexOf(b)
      return (ia === -1 ? Number.MAX_SAFE_INTEGER : ia) - (ib === -1 ? Number.MAX_SAFE_INTEGER : ib)
    })[0]!
    const reason = divisionTeamsById.get(winner)?.tiebreakerReason ?? 'unresolved_tie'
    return { winner, reason }
  }

  const candidates = preTrimWildCardByDivision(
    initialCandidates,
    ctx,
    stickyDivisionOrderByDivisionId,
  )
  if (candidates.length === 1) {
    const winner = candidates[0]!
    const reason = divisionTeamsById.get(winner)?.tiebreakerReason ?? 'unresolved_tie'
    return { winner, reason }
  }

  // Residual 2-club restarts at Step 1 (2-club H2H); residual 3+ restarts at Step 2 (3+ H2H sweep).
  return runTiebreakerLadder(candidates, OFFICIAL_WILDCARD_STEPS, (group, step) =>
    selectLeadersForWildCardStep(group, step, ctx),
  )
}

function makeZeroDelta(
  record: TeamRecord,
  divisionRank: number,
  conferenceRank: number,
  playoffSeed: number | null,
): TeamProjectionDelta {
  return {
    wins: 0,
    losses: 0,
    ties: 0,
    divisionRank: 0,
    conferenceRank: 0,
    playoffSeed: playoffSeed !== null ? 0 : null,
    playoffStatus: playoffSeed !== null ? 'unchanged_in' : 'unchanged_out',
    actualRecord: record,
    actualDivisionRank: divisionRank,
    actualConferenceRank: conferenceRank,
    actualPlayoffSeed: playoffSeed,
  }
}

function diffAgainstActual(
  projected: ProjectedDivisionTeam,
  actual: ProjectedDivisionTeam,
): TeamProjectionDelta {
  const projectedIn = projected.playoffSeed !== null
  const actualIn = actual.playoffSeed !== null

  let playoffStatus: PlayoffStatusDelta
  if (projectedIn && !actualIn) playoffStatus = 'in'
  else if (!projectedIn && actualIn) playoffStatus = 'out'
  else if (projectedIn && actualIn) playoffStatus = 'unchanged_in'
  else playoffStatus = 'unchanged_out'

  return {
    wins: projected.record.wins - actual.record.wins,
    losses: projected.record.losses - actual.record.losses,
    ties: projected.record.ties - actual.record.ties,
    divisionRank: actual.divisionRank - projected.divisionRank,
    conferenceRank: actual.conferenceRank - projected.conferenceRank,
    playoffSeed:
      projected.playoffSeed !== null && actual.playoffSeed !== null
        ? actual.playoffSeed - projected.playoffSeed
        : null,
    playoffStatus,
    actualRecord: actual.record,
    actualDivisionRank: actual.divisionRank,
    actualConferenceRank: actual.conferenceRank,
    actualPlayoffSeed: actual.playoffSeed,
  }
}

function seedConferencePlayoffs(
  divisions: ReadonlyArray<ProjectedDivisionStandings>,
  overallRecords: ReadonlyMap<string, MutableRecord>,
  ctx: TeamComputationContext,
  stickyDivisionOrderByDivisionId: ReadonlyMap<string, Array<string>>,
): Array<ProjectedPlayoffSeed> {
  const divisionTeamsById = new Map<string, ProjectedDivisionTeam>()
  const divisionNameById = new Map<string, string>()
  const divisionWinnerIds: Array<string> = []
  const wildCardPool: Array<string> = []

  for (const division of divisions) {
    divisionNameById.set(division.divisionId, division.divisionName)
    for (const team of division.teams) {
      divisionTeamsById.set(team.teamId, team)
      if (team.divisionRank === 1) {
        divisionWinnerIds.push(team.teamId)
      } else {
        wildCardPool.push(team.teamId)
      }
    }
  }

  const orderedEntries: Array<{
    teamId: string
    isDivisionWinner: boolean
    tiebreakerReason: TiebreakerReason | null
    unresolvedTie: boolean
  }> = []

  // 1. Seed division winners (1..N, typically 1..4) using the Wild Card ladder
  const sortedDivWinners = divisionWinnerIds.toSorted((a, b) => {
    const ra = recordToRational(overallRecords.get(a) ?? emptyRecord())
    const rb = recordToRational(overallRecords.get(b) ?? emptyRecord())
    return compareRational(rb, ra) || (a < b ? -1 : a > b ? 1 : 0)
  })

  let i = 0
  while (i < sortedDivWinners.length) {
    const groupRational = recordToRational(
      overallRecords.get(sortedDivWinners[i]!) ?? emptyRecord(),
    )
    let j = i + 1
    while (
      j < sortedDivWinners.length &&
      compareRational(
        recordToRational(overallRecords.get(sortedDivWinners[j]!) ?? emptyRecord()),
        groupRational,
      ) === 0
    ) {
      j += 1
    }

    const tiedGroup = sortedDivWinners.slice(i, j)
    if (tiedGroup.length === 1) {
      orderedEntries.push({
        teamId: tiedGroup[0]!,
        isDivisionWinner: true,
        tiebreakerReason: null,
        unresolvedTie: false,
      })
    } else {
      const ranked = rankTiedGroup(tiedGroup, (remaining) =>
        pickWildCardWinner(remaining, ctx, stickyDivisionOrderByDivisionId, divisionTeamsById),
      )
      for (const entry of ranked) {
        orderedEntries.push({ ...entry, isDivisionWinner: true })
      }
    }
    i = j
  }

  // 2. Iteratively select Wild Card seats (typically 5..7), repeating per seat
  const maxSeeds = Math.min(PLAYOFF_SEEDS_PER_CONFERENCE, divisionTeamsById.size)
  let remainingPool = [...wildCardPool]
  let prevTiedBucketRational: Rational | null = null
  let prevTiedBucketReason: TiebreakerReason | null = null

  while (orderedEntries.length < maxSeeds && remainingPool.length > 0) {
    let bestRational: Rational | null = null
    for (const teamId of remainingPool) {
      const r = recordToRational(overallRecords.get(teamId) ?? emptyRecord())
      if (bestRational === null || compareRational(r, bestRational) > 0) {
        bestRational = r
      }
    }

    const tiedGroup = remainingPool.filter(
      (teamId) =>
        compareRational(
          recordToRational(overallRecords.get(teamId) ?? emptyRecord()),
          bestRational!,
        ) === 0,
    )

    if (tiedGroup.length === 1) {
      const teamId = tiedGroup[0]!
      const inheritedReason =
        prevTiedBucketRational !== null &&
        compareRational(prevTiedBucketRational, bestRational!) === 0
          ? prevTiedBucketReason
          : null
      orderedEntries.push({
        teamId,
        isDivisionWinner: false,
        tiebreakerReason: inheritedReason,
        unresolvedTie: inheritedReason !== null && isPostSosReason(inheritedReason),
      })
      remainingPool = remainingPool.filter((id) => id !== teamId)
      prevTiedBucketRational = null
      prevTiedBucketReason = null
    } else {
      const { winner, reason } = pickWildCardWinner(
        tiedGroup,
        ctx,
        stickyDivisionOrderByDivisionId,
        divisionTeamsById,
      )
      orderedEntries.push({
        teamId: winner,
        isDivisionWinner: false,
        tiebreakerReason: reason,
        unresolvedTie: isPostSosReason(reason),
      })
      remainingPool = remainingPool.filter((id) => id !== winner)
      prevTiedBucketRational = bestRational
      prevTiedBucketReason = reason
    }
  }

  return orderedEntries.map((entry, idx) => {
    const team = divisionTeamsById.get(entry.teamId)!
    const seed = idx + 1
    team.playoffSeed = seed
    team.isDivisionWinner = entry.isDivisionWinner
    team.delta = makeZeroDelta(team.record, team.divisionRank, team.conferenceRank, seed)

    return {
      seed,
      teamId: team.teamId,
      shortName: team.shortName,
      fullName: team.fullName,
      divisionId: team.divisionId,
      divisionName: divisionNameById.get(team.divisionId) ?? team.divisionId,
      conference: team.conference,
      isDivisionWinner: entry.isDivisionWinner,
      hasBye: seed === 1,
      record: team.record,
      conferenceRecord: team.conferenceRecord,
      sov: team.sov,
      sos: team.sos,
      tiebreakerReason: entry.tiebreakerReason,
      unresolvedTie: entry.unresolvedTie,
      delta: team.delta,
    }
  })
}

function rankConferenceStandings(
  divisions: ReadonlyArray<ProjectedDivisionStandings>,
  overallRecords: ReadonlyMap<string, MutableRecord>,
  ctx: TeamComputationContext,
  stickyDivisionOrderByDivisionId: ReadonlyMap<string, Array<string>>,
): Array<ProjectedConferenceTeam> {
  const divisionTeamsById = new Map<string, ProjectedDivisionTeam>()
  const divisionNameById = new Map<string, string>()
  const teamIds: Array<string> = []

  for (const division of divisions) {
    divisionNameById.set(division.divisionId, division.divisionName)
    for (const team of division.teams) {
      divisionTeamsById.set(team.teamId, team)
      teamIds.push(team.teamId)
    }
  }

  const sortedByOverall = teamIds.toSorted((a, b) => {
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
      rankedEntries.push(
        ...rankTiedGroup(tiedGroup, (remaining) =>
          pickWildCardWinner(remaining, ctx, stickyDivisionOrderByDivisionId, divisionTeamsById),
        ),
      )
    }
    i = j
  }

  return rankedEntries.map((entry, idx) => {
    const team = divisionTeamsById.get(entry.teamId)!
    const conferenceRank = idx + 1
    team.conferenceRank = conferenceRank
    team.delta = makeZeroDelta(team.record, team.divisionRank, conferenceRank, team.playoffSeed)

    return {
      conferenceRank,
      teamId: team.teamId,
      shortName: team.shortName,
      fullName: team.fullName,
      divisionId: team.divisionId,
      divisionName: divisionNameById.get(team.divisionId) ?? team.divisionId,
      conference: team.conference,
      divisionRank: team.divisionRank,
      playoffSeed: team.playoffSeed,
      isDivisionWinner: team.isDivisionWinner,
      record: team.record,
      divisionRecord: team.divisionRecord,
      conferenceRecord: team.conferenceRecord,
      sov: team.sov,
      sos: team.sos,
      tiebreakerReason: entry.tiebreakerReason,
      unresolvedTie: entry.unresolvedTie,
      delta: team.delta,
    }
  })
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
        conferenceRank: 0,
        playoffSeed: null,
        isDivisionWinner: index === 0,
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
        delta: makeZeroDelta(overall, index + 1, 0, null),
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
  ).map((conference) => {
    const divisions = (divisionsByConference.get(conference) ?? []).toSorted((a, b) =>
      a.divisionName.localeCompare(b.divisionName),
    )
    const playoffSeeds = seedConferencePlayoffs(
      divisions,
      overallRecords,
      ctx,
      stickyDivisionOrderByDivisionId,
    )
    const teams = rankConferenceStandings(
      divisions,
      overallRecords,
      ctx,
      stickyDivisionOrderByDivisionId,
    )
    const deltaByTeamId = new Map(
      divisions.flatMap((div) => div.teams.map((team) => [team.teamId, team.delta] as const)),
    )
    const syncedPlayoffSeeds = playoffSeeds.map((seed) => ({
      ...seed,
      delta: deltaByTeamId.get(seed.teamId) ?? seed.delta,
    }))
    return {
      conference,
      divisions,
      playoffSeeds: syncedPlayoffSeeds,
      teams,
    }
  })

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

export function attachActualDeltas(
  projected: ProjectedStandingsComputation,
  actual: ProjectedStandingsComputation,
): ProjectedStandingsComputation {
  const actualByTeamId = new Map<string, ProjectedDivisionTeam>()
  for (const conf of actual.conferences) {
    for (const div of conf.divisions) {
      for (const team of div.teams) {
        actualByTeamId.set(team.teamId, team)
      }
    }
  }

  const conferences = projected.conferences.map((conf) => {
    const deltaByTeamId = new Map<string, TeamProjectionDelta>()
    const divisions = conf.divisions.map((div) => ({
      ...div,
      teams: div.teams.map((team) => {
        const actualTeam = actualByTeamId.get(team.teamId)
        const delta = actualTeam ? diffAgainstActual(team, actualTeam) : team.delta
        deltaByTeamId.set(team.teamId, delta)
        return { ...team, delta }
      }),
    }))

    const playoffSeeds = conf.playoffSeeds.map((seed) => ({
      ...seed,
      delta: deltaByTeamId.get(seed.teamId) ?? seed.delta,
    }))

    const teams = conf.teams.map((team) => ({
      ...team,
      delta: deltaByTeamId.get(team.teamId) ?? team.delta,
    }))

    return {
      ...conf,
      divisions,
      playoffSeeds,
      teams,
    }
  })

  return {
    ...projected,
    conferences,
  }
}
