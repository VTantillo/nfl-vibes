import type {
  ConferenceId,
  ProjectedConferenceStandings,
  ProjectedPlayoffSeed,
} from './projection-engine'

export type BracketRound = 'WC' | 'DIV' | 'CONF' | 'SB'

export type BracketSlotKey = 'WC:2-7' | 'WC:3-6' | 'WC:4-5' | 'DIV:1' | 'DIV:2' | 'CONF' | 'SB'

export type BracketSlotDefinition = {
  gameId: string
  round: BracketRound
  conference: ConferenceId | null
  slotKey: BracketSlotKey
  label: string
  isNeutralSite: boolean
}

export type BracketTeamSlot = {
  teamId: string
  shortName: string
  fullName: string
  conference: ConferenceId
  seed: number
  isDivisionWinner: boolean
}

export type BracketCurrentPick = {
  pickId: string
  teamId: string
  createdAt: number
  isAdminReplaced?: boolean
}

export type BracketGameResult = {
  status: 'final' | 'tie'
  winningTeamId: string | null
  homeScore: number
  awayScore: number
}

export type BracketSideSource = 'actual' | 'projected'

export type BracketPickOutcomeKind = 'win' | 'loss' | 'absent' | 'pending' | 'unpicked'

export type BracketSlotGrade = 1 | 0 | null

export type BracketRecordTotals = {
  wins: number
  losses: number
  absent: number
  pending: number
  points: number
  attempted: number
  accuracy: number | null
}

export type BracketTeamCatalogEntry = {
  teamId: string
  shortName: string
  fullName: string
  conference: ConferenceId
}

export type PostseasonGameRowInput = {
  gameId: string
  kickoffAt: number | null
  actualAwayTeamId?: string | null
  actualHomeTeamId?: string | null
  result?: BracketGameResult | null
}

export type BracketSlot = BracketSlotDefinition & {
  kickoffAt: number | null
  awayTeam: BracketTeamSlot | null
  awayTeamSource: BracketSideSource | null
  homeTeam: BracketTeamSlot | null
  homeTeamSource: BracketSideSource | null
  currentPick: BracketCurrentPick | null
  eligibleTeamIds: Array<string>
  result: BracketGameResult | null
  outcomeKind: BracketPickOutcomeKind
  grade: BracketSlotGrade
}

export type DerivedProjectedBracket = {
  season: number
  slots: Array<BracketSlot>
}

export type BracketInvalidationItem = {
  pickId: string
  gameId: string
  previousTeamId: string
}

export type ResolveBracketLockInput = {
  wildCardKickoffs: ReadonlyArray<number | null | undefined>
  persistedBracketLockAt?: number | null
  now?: Date
}

export function resolveBracketLock(input: ResolveBracketLockInput): number | null {
  const nowSec = Math.floor((input.now ?? new Date()).getTime() / 1000)
  let unpassedPersistedSec: number | null = null

  if (input.persistedBracketLockAt !== null && input.persistedBracketLockAt !== undefined) {
    const persistedSec = Math.floor(input.persistedBracketLockAt)
    if (Number.isFinite(persistedSec)) {
      if (nowSec >= persistedSec) {
        return persistedSec
      }
      unpassedPersistedSec = persistedSec
    }
  }

  let earliestKickoffSec: number | null = null
  for (const raw of input.wildCardKickoffs) {
    if (raw === null || raw === undefined || !Number.isFinite(raw)) continue
    const sec = Math.floor(raw)
    if (earliestKickoffSec === null || sec < earliestKickoffSec) {
      earliestKickoffSec = sec
    }
  }

  if (earliestKickoffSec === null) return unpassedPersistedSec
  return earliestKickoffSec
}

export type BracketEditability = {
  isEditable: boolean
  isLocked: boolean
}

export function evaluateBracketEditability(input: {
  lockAt: number | null
  now?: Date
}): BracketEditability {
  if (input.lockAt !== null && Number.isFinite(input.lockAt)) {
    const nowSec = Math.floor((input.now ?? new Date()).getTime() / 1000)
    if (nowSec >= input.lockAt) {
      return { isEditable: false, isLocked: true }
    }
  }
  return { isEditable: true, isLocked: false }
}

export function isWildCardGameId(gameId: string): boolean {
  return /:POST:(AFC|NFC):WC:(2-7|3-6|4-5)$/.test(gameId)
}

export function getPostseasonSlotDefinitions(season: number): Array<BracketSlotDefinition> {
  return [
    {
      gameId: `${season}:POST:AFC:WC:2-7`,
      round: 'WC',
      conference: 'AFC',
      slotKey: 'WC:2-7',
      label: 'AFC Wild Card (2 vs 7)',
      isNeutralSite: false,
    },
    {
      gameId: `${season}:POST:AFC:WC:3-6`,
      round: 'WC',
      conference: 'AFC',
      slotKey: 'WC:3-6',
      label: 'AFC Wild Card (3 vs 6)',
      isNeutralSite: false,
    },
    {
      gameId: `${season}:POST:AFC:WC:4-5`,
      round: 'WC',
      conference: 'AFC',
      slotKey: 'WC:4-5',
      label: 'AFC Wild Card (4 vs 5)',
      isNeutralSite: false,
    },
    {
      gameId: `${season}:POST:NFC:WC:2-7`,
      round: 'WC',
      conference: 'NFC',
      slotKey: 'WC:2-7',
      label: 'NFC Wild Card (2 vs 7)',
      isNeutralSite: false,
    },
    {
      gameId: `${season}:POST:NFC:WC:3-6`,
      round: 'WC',
      conference: 'NFC',
      slotKey: 'WC:3-6',
      label: 'NFC Wild Card (3 vs 6)',
      isNeutralSite: false,
    },
    {
      gameId: `${season}:POST:NFC:WC:4-5`,
      round: 'WC',
      conference: 'NFC',
      slotKey: 'WC:4-5',
      label: 'NFC Wild Card (4 vs 5)',
      isNeutralSite: false,
    },
    {
      gameId: `${season}:POST:AFC:DIV:1`,
      round: 'DIV',
      conference: 'AFC',
      slotKey: 'DIV:1',
      label: 'AFC Divisional 1',
      isNeutralSite: false,
    },
    {
      gameId: `${season}:POST:AFC:DIV:2`,
      round: 'DIV',
      conference: 'AFC',
      slotKey: 'DIV:2',
      label: 'AFC Divisional 2',
      isNeutralSite: false,
    },
    {
      gameId: `${season}:POST:NFC:DIV:1`,
      round: 'DIV',
      conference: 'NFC',
      slotKey: 'DIV:1',
      label: 'NFC Divisional 1',
      isNeutralSite: false,
    },
    {
      gameId: `${season}:POST:NFC:DIV:2`,
      round: 'DIV',
      conference: 'NFC',
      slotKey: 'DIV:2',
      label: 'NFC Divisional 2',
      isNeutralSite: false,
    },
    {
      gameId: `${season}:POST:AFC:CONF`,
      round: 'CONF',
      conference: 'AFC',
      slotKey: 'CONF',
      label: 'AFC Championship',
      isNeutralSite: false,
    },
    {
      gameId: `${season}:POST:NFC:CONF`,
      round: 'CONF',
      conference: 'NFC',
      slotKey: 'CONF',
      label: 'NFC Championship',
      isNeutralSite: false,
    },
    {
      gameId: `${season}:POST:SB`,
      round: 'SB',
      conference: null,
      slotKey: 'SB',
      label: 'Super Bowl',
      isNeutralSite: true,
    },
  ]
}

function toTeamSlot(seed: ProjectedPlayoffSeed): BracketTeamSlot {
  return {
    teamId: seed.teamId,
    shortName: seed.shortName,
    fullName: seed.fullName,
    conference: seed.conference,
    seed: seed.seed,
    isDivisionWinner: seed.isDivisionWinner,
  }
}

/**
 * NFL hosting priority: a division champion always hosts over a non-division champion,
 * and otherwise the higher seed (lower seed number) hosts.
 */
export function compareHostingPriority(a: BracketTeamSlot, b: BracketTeamSlot): number {
  if (a.isDivisionWinner !== b.isDivisionWinner) {
    return a.isDivisionWinner ? -1 : 1
  }
  return a.seed - b.seed
}

function intersectUniqueTeam(candidates: ReadonlyArray<BracketTeamSlot>): BracketTeamSlot | null {
  if (candidates.length === 0) return null
  const first = candidates[0]!
  for (let i = 1; i < candidates.length; i++) {
    if (candidates[i]!.teamId !== first.teamId) return null
  }
  return first
}

function uniqueTeamIds(teams: ReadonlyArray<BracketTeamSlot>): Array<string> {
  const seen = new Set<string>()
  const result: Array<string> = []
  for (const team of teams) {
    if (!seen.has(team.teamId)) {
      seen.add(team.teamId)
      result.push(team.teamId)
    }
  }
  return result
}

type ConferenceSeedLookup = {
  bySeed: Map<number, BracketTeamSlot>
  byTeamId: Map<string, BracketTeamSlot>
  ordered: Array<BracketTeamSlot>
}

function buildConferenceLookup(
  conferences: ReadonlyArray<ProjectedConferenceStandings>,
  conference: ConferenceId,
): ConferenceSeedLookup {
  const conf = conferences.find((c) => c.conference === conference)
  const bySeed = new Map<number, BracketTeamSlot>()
  const byTeamId = new Map<string, BracketTeamSlot>()
  const ordered: Array<BracketTeamSlot> = []

  if (conf) {
    for (const seed of conf.playoffSeeds) {
      const slot = toTeamSlot(seed)
      bySeed.set(seed.seed, slot)
      byTeamId.set(seed.teamId, slot)
      ordered.push(slot)
    }
  }

  return { bySeed, byTeamId, ordered }
}

export function deriveBracketSlotOutcome(input: {
  currentPick: BracketCurrentPick | null
  result: BracketGameResult | null
  isBracketLocked: boolean
}): { outcomeKind: BracketPickOutcomeKind; grade: BracketSlotGrade } {
  const { currentPick, result, isBracketLocked } = input

  if (result !== null) {
    if (currentPick === null) {
      return {
        outcomeKind: isBracketLocked ? 'absent' : 'unpicked',
        grade: null,
      }
    }
    if (result.status === 'tie' || result.winningTeamId === null) {
      return { outcomeKind: 'loss', grade: 0 }
    }
    const isWin = currentPick.teamId === result.winningTeamId
    return {
      outcomeKind: isWin ? 'win' : 'loss',
      grade: isWin ? 1 : 0,
    }
  }

  if (currentPick !== null) {
    return { outcomeKind: 'pending', grade: null }
  }

  return {
    outcomeKind: isBracketLocked ? 'absent' : 'unpicked',
    grade: null,
  }
}

export function summarizeBracketRecord(
  outcomes: ReadonlyArray<{ outcomeKind: BracketPickOutcomeKind }>,
): BracketRecordTotals {
  let wins = 0
  let losses = 0
  let absent = 0
  let pending = 0

  for (const item of outcomes) {
    switch (item.outcomeKind) {
      case 'win':
        wins++
        break
      case 'loss':
        losses++
        break
      case 'absent':
        absent++
        break
      case 'pending':
        pending++
        break
      case 'unpicked':
        break
    }
  }

  const attempted = wins + losses
  return {
    wins,
    losses,
    absent,
    pending,
    points: wins,
    attempted,
    accuracy: attempted === 0 ? null : wins / attempted,
  }
}

type SourcedTeam = {
  team: BracketTeamSlot
  source: BracketSideSource
}

type ResolvedSlotMatchup = {
  home: BracketTeamSlot | null
  homeSource: BracketSideSource | null
  away: BracketTeamSlot | null
  awaySource: BracketSideSource | null
  eligible: Array<string>
}

type ConferenceBracketResolution = {
  wc27: ResolvedSlotMatchup
  wc36: ResolvedSlotMatchup
  wc45: ResolvedSlotMatchup
  div1: ResolvedSlotMatchup
  div2: ResolvedSlotMatchup
  conf: ResolvedSlotMatchup
  actualConfWinner: BracketTeamSlot | null
  resolveTeam: (teamId: string) => BracketTeamSlot | null
}

function dedupeMatchupSides(
  home: SourcedTeam | null,
  away: SourcedTeam | null,
): { home: SourcedTeam | null; away: SourcedTeam | null } {
  if (home && away && home.team.teamId === away.team.teamId) {
    if (home.source === 'actual' && away.source === 'projected') {
      return { home, away: null }
    }
    if (away.source === 'actual' && home.source === 'projected') {
      return { home: null, away }
    }
  }
  return { home, away }
}

function toResolvedMatchup(
  home: SourcedTeam | null,
  away: SourcedTeam | null,
  eligible: Array<string>,
): ResolvedSlotMatchup {
  const deduped = dedupeMatchupSides(home, away)
  return {
    home: deduped.home?.team ?? null,
    homeSource: deduped.home?.source ?? null,
    away: deduped.away?.team ?? null,
    awaySource: deduped.away?.source ?? null,
    eligible,
  }
}

function reseedWildCardWinners(
  c27: ReadonlyArray<BracketTeamSlot>,
  c36: ReadonlyArray<BracketTeamSlot>,
  c45: ReadonlyArray<BracketTeamSlot>,
): {
  div1AwayCandidates: Array<BracketTeamSlot>
  div2HomeCandidates: Array<BracketTeamSlot>
  div2AwayCandidates: Array<BracketTeamSlot>
} {
  const div1AwayCandidates: Array<BracketTeamSlot> = []
  const div2HomeCandidates: Array<BracketTeamSlot> = []
  const div2AwayCandidates: Array<BracketTeamSlot> = []

  for (const w27 of c27) {
    for (const w36 of c36) {
      for (const w45 of c45) {
        const sorted = [w27, w36, w45].toSorted(compareHostingPriority)
        // Highest hosting priority (best seed / division champ) and middle seed play in DIV:2;
        // lowest hosting priority (worst seed) visits #1 in DIV:1.
        div2HomeCandidates.push(sorted[0]!)
        div2AwayCandidates.push(sorted[1]!)
        div1AwayCandidates.push(sorted[2]!)
      }
    }
  }

  return { div1AwayCandidates, div2HomeCandidates, div2AwayCandidates }
}

function resolveSingleSideHosting(
  known: BracketTeamSlot,
  possibleOpponents: ReadonlyArray<BracketTeamSlot>,
  defaultSide: 'home' | 'away',
): { home: BracketTeamSlot | null; away: BracketTeamSlot | null } {
  const opponents = possibleOpponents.filter((opp) => opp.teamId !== known.teamId)
  const alwaysHosts =
    opponents.length > 0 && opponents.every((opp) => compareHostingPriority(known, opp) < 0)
  const alwaysVisits =
    opponents.length > 0 && opponents.every((opp) => compareHostingPriority(known, opp) > 0)

  if (alwaysHosts && !alwaysVisits) return { home: known, away: null }
  if (alwaysVisits && !alwaysHosts) return { home: null, away: known }
  return defaultSide === 'home' ? { home: known, away: null } : { home: null, away: known }
}

function resolveConferenceBracket(
  season: number,
  conference: ConferenceId,
  projectedLookup: ConferenceSeedLookup,
  actualStandingsLookup: ConferenceSeedLookup,
  catalogByTeamId: ReadonlyMap<string, BracketTeamCatalogEntry>,
  gameRowById: ReadonlyMap<string, PostseasonGameRowInput>,
  currentBracketPicks: ReadonlyMap<string, BracketCurrentPick>,
): ConferenceBracketResolution {
  const wc27Id = `${season}:POST:${conference}:WC:2-7`
  const wc36Id = `${season}:POST:${conference}:WC:3-6`
  const wc45Id = `${season}:POST:${conference}:WC:4-5`
  const div1Id = `${season}:POST:${conference}:DIV:1`
  const div2Id = `${season}:POST:${conference}:DIV:2`
  const confId = `${season}:POST:${conference}:CONF`

  const wc27Row = gameRowById.get(wc27Id)
  const wc36Row = gameRowById.get(wc36Id)
  const wc45Row = gameRowById.get(wc45Id)
  const div1Row = gameRowById.get(div1Id)
  const div2Row = gameRowById.get(div2Id)
  const confRow = gameRowById.get(confId)

  // Authoritative actual seeds inferred from populated structural postseason rows.
  const actualSeedFromSlot = new Map<string, { seed: number; isDivisionWinner: boolean }>()
  const registerActualSeed = (
    teamId: string | null | undefined,
    seed: number,
    isDivisionWinner: boolean,
  ) => {
    if (!teamId || actualSeedFromSlot.has(teamId)) return
    actualSeedFromSlot.set(teamId, { seed, isDivisionWinner })
  }

  registerActualSeed(div1Row?.actualHomeTeamId, 1, true)
  registerActualSeed(wc27Row?.actualHomeTeamId, 2, true)
  registerActualSeed(wc36Row?.actualHomeTeamId, 3, true)
  registerActualSeed(wc45Row?.actualHomeTeamId, 4, true)
  registerActualSeed(wc45Row?.actualAwayTeamId, 5, false)
  registerActualSeed(wc36Row?.actualAwayTeamId, 6, false)
  registerActualSeed(wc27Row?.actualAwayTeamId, 7, false)

  const resolveActualTeam = (
    teamId: string | null | undefined,
    fallbackSeed?: number,
    fallbackIsDivisionWinner?: boolean,
  ): BracketTeamSlot | null => {
    if (!teamId) return null
    const slotSeed = actualSeedFromSlot.get(teamId)
    const actualMeta = actualStandingsLookup.byTeamId.get(teamId)
    const projMeta = projectedLookup.byTeamId.get(teamId)
    const catalogMeta = catalogByTeamId.get(teamId)

    const seed = slotSeed?.seed ?? actualMeta?.seed ?? fallbackSeed ?? projMeta?.seed ?? 7
    const isDivisionWinner =
      slotSeed?.isDivisionWinner ??
      actualMeta?.isDivisionWinner ??
      fallbackIsDivisionWinner ??
      projMeta?.isDivisionWinner ??
      seed <= 4

    return {
      teamId,
      shortName: actualMeta?.shortName ?? projMeta?.shortName ?? catalogMeta?.shortName ?? teamId,
      fullName: actualMeta?.fullName ?? projMeta?.fullName ?? catalogMeta?.fullName ?? teamId,
      conference:
        actualMeta?.conference ?? projMeta?.conference ?? catalogMeta?.conference ?? conference,
      seed,
      isDivisionWinner,
    }
  }

  const resolveSide = (
    actualTeamId: string | null | undefined,
    projectedTeam: BracketTeamSlot | null,
    fallbackSeed: number,
    fallbackIsDivisionWinner: boolean,
  ): SourcedTeam | null => {
    const actualTeam = resolveActualTeam(actualTeamId, fallbackSeed, fallbackIsDivisionWinner)
    if (actualTeam) return { team: actualTeam, source: 'actual' }
    if (projectedTeam) return { team: projectedTeam, source: 'projected' }
    return null
  }

  const s1 = projectedLookup.bySeed.get(1) ?? null
  const s2 = projectedLookup.bySeed.get(2) ?? null
  const s3 = projectedLookup.bySeed.get(3) ?? null
  const s4 = projectedLookup.bySeed.get(4) ?? null
  const s5 = projectedLookup.bySeed.get(5) ?? null
  const s6 = projectedLookup.bySeed.get(6) ?? null
  const s7 = projectedLookup.bySeed.get(7) ?? null

  const wc27Pair = dedupeMatchupSides(
    resolveSide(wc27Row?.actualHomeTeamId, s2, 2, true),
    resolveSide(wc27Row?.actualAwayTeamId, s7, 7, false),
  )
  const wc36Pair = dedupeMatchupSides(
    resolveSide(wc36Row?.actualHomeTeamId, s3, 3, true),
    resolveSide(wc36Row?.actualAwayTeamId, s6, 6, false),
  )
  const wc45Pair = dedupeMatchupSides(
    resolveSide(wc45Row?.actualHomeTeamId, s4, 4, true),
    resolveSide(wc45Row?.actualAwayTeamId, s5, 5, false),
  )
  const wc27Home = wc27Pair.home
  const wc27Away = wc27Pair.away
  const wc36Home = wc36Pair.home
  const wc36Away = wc36Pair.away
  const wc45Home = wc45Pair.home
  const wc45Away = wc45Pair.away

  const wcEligible = (home: SourcedTeam | null, away: SourcedTeam | null) =>
    uniqueTeamIds(
      [away?.team ?? null, home?.team ?? null].filter((t): t is BracketTeamSlot => t !== null),
    )

  // Actual Wild Card candidates (only when actual winner or both actual participants are known)
  const actualWcCandidates = (
    row: PostseasonGameRowInput | undefined,
    home: SourcedTeam | null,
    away: SourcedTeam | null,
  ): Array<BracketTeamSlot> | null => {
    const winnerId = row?.result?.winningTeamId
    if (winnerId) {
      const winner = resolveActualTeam(winnerId)
      if (winner) return [winner]
    }
    if (home?.source === 'actual' && away?.source === 'actual') {
      return [home.team, away.team]
    }
    return null
  }

  const actualC27 = actualWcCandidates(wc27Row, wc27Home, wc27Away)
  const actualC36 = actualWcCandidates(wc36Row, wc36Home, wc36Away)
  const actualC45 = actualWcCandidates(wc45Row, wc45Home, wc45Away)

  let actualDiv1AwayDerived: BracketTeamSlot | null = null
  let actualDiv2HomeDerived: BracketTeamSlot | null = null
  let actualDiv2AwayDerived: BracketTeamSlot | null = null

  if (actualC27 && actualC36 && actualC45) {
    const actualReseeded = reseedWildCardWinners(actualC27, actualC36, actualC45)
    actualDiv1AwayDerived = intersectUniqueTeam(actualReseeded.div1AwayCandidates)
    actualDiv2HomeDerived = intersectUniqueTeam(actualReseeded.div2HomeCandidates)
    actualDiv2AwayDerived = intersectUniqueTeam(actualReseeded.div2AwayCandidates)
  }

  // Projected Wild Card candidates (actual result takes precedence, then Player Pick, then resolved sides)
  const wcCandidates = (
    gameId: string,
    row: PostseasonGameRowInput | undefined,
    home: SourcedTeam | null,
    away: SourcedTeam | null,
  ): Array<BracketTeamSlot> => {
    const winnerId = row?.result?.winningTeamId
    if (winnerId) {
      const winner = resolveActualTeam(winnerId)
      if (winner) return [winner]
    }
    const pick = currentBracketPicks.get(gameId)
    if (pick) {
      if (home && pick.teamId === home.team.teamId) return [home.team]
      if (away && pick.teamId === away.team.teamId) return [away.team]
    }
    return [home?.team ?? null, away?.team ?? null].filter((t): t is BracketTeamSlot => t !== null)
  }

  const c27 = wcCandidates(wc27Id, wc27Row, wc27Home, wc27Away)
  const c36 = wcCandidates(wc36Id, wc36Row, wc36Home, wc36Away)
  const c45 = wcCandidates(wc45Id, wc45Row, wc45Home, wc45Away)

  const { div1AwayCandidates, div2HomeCandidates, div2AwayCandidates } = reseedWildCardWinners(
    c27,
    c36,
    c45,
  )

  const pickActualOrProjected = (
    explicitActualId: string | null | undefined,
    derivedActual: BracketTeamSlot | null,
    projected: BracketTeamSlot | null,
    fallbackSeed?: number,
    fallbackIsDiv?: boolean,
  ): SourcedTeam | null => {
    const explicit = resolveActualTeam(explicitActualId, fallbackSeed, fallbackIsDiv)
    if (explicit) return { team: explicit, source: 'actual' }
    if (derivedActual) return { team: derivedActual, source: 'actual' }
    if (projected) return { team: projected, source: 'projected' }
    return null
  }

  const div1Pair = dedupeMatchupSides(
    pickActualOrProjected(div1Row?.actualHomeTeamId, null, s1, 1, true),
    pickActualOrProjected(
      div1Row?.actualAwayTeamId,
      actualDiv1AwayDerived,
      intersectUniqueTeam(div1AwayCandidates),
    ),
  )
  const div2Pair = dedupeMatchupSides(
    pickActualOrProjected(
      div2Row?.actualHomeTeamId,
      actualDiv2HomeDerived,
      intersectUniqueTeam(div2HomeCandidates),
    ),
    pickActualOrProjected(
      div2Row?.actualAwayTeamId,
      actualDiv2AwayDerived,
      intersectUniqueTeam(div2AwayCandidates),
    ),
  )
  const div1Home = div1Pair.home
  const div1Away = div1Pair.away
  const div2Home = div2Pair.home
  const div2Away = div2Pair.away

  const div1Eligible =
    div1Home && div1Away
      ? [div1Away.team.teamId, div1Home.team.teamId]
      : uniqueTeamIds([
          ...(div1Home ? [div1Home.team] : []),
          ...(div1Away ? [div1Away.team] : div1AwayCandidates),
        ])

  const div2Eligible =
    div2Home && div2Away
      ? [div2Away.team.teamId, div2Home.team.teamId]
      : uniqueTeamIds([
          ...(div2Home ? [div2Home.team] : div2HomeCandidates),
          ...(div2Away ? [div2Away.team] : div2AwayCandidates),
        ])

  const resolveTeam = (teamId: string): BracketTeamSlot | null =>
    resolveActualTeam(teamId) ?? projectedLookup.byTeamId.get(teamId) ?? null

  // Conference championship: actual Divisional winners take precedence; otherwise valid Divisional Picks
  const actualDiv1Winner = div1Row?.result?.winningTeamId
    ? resolveActualTeam(div1Row.result.winningTeamId)
    : null
  const actualDiv2Winner = div2Row?.result?.winningTeamId
    ? resolveActualTeam(div2Row.result.winningTeamId)
    : null

  const div1Pick = currentBracketPicks.get(div1Id)
  const div2Pick = currentBracketPicks.get(div2Id)

  const div1Winner: SourcedTeam | null = actualDiv1Winner
    ? { team: actualDiv1Winner, source: 'actual' }
    : div1Pick && div1Eligible.includes(div1Pick.teamId)
      ? (() => {
          const team = resolveTeam(div1Pick.teamId)
          return team ? { team, source: 'projected' } : null
        })()
      : null

  const div2Winner: SourcedTeam | null = actualDiv2Winner
    ? { team: actualDiv2Winner, source: 'actual' }
    : div2Pick && div2Eligible.includes(div2Pick.teamId)
      ? (() => {
          const team = resolveTeam(div2Pick.teamId)
          return team ? { team, source: 'projected' } : null
        })()
      : null

  const possibleDiv1Teams = div1Winner
    ? [div1Winner.team]
    : uniqueTeamIds([
        ...(div1Home ? [div1Home.team] : []),
        ...(div1Away ? [div1Away.team] : div1AwayCandidates),
      ])
        .map((id) => resolveTeam(id))
        .filter((t): t is BracketTeamSlot => t !== null)

  const possibleDiv2Teams = div2Winner
    ? [div2Winner.team]
    : uniqueTeamIds([
        ...(div2Home ? [div2Home.team] : div2HomeCandidates),
        ...(div2Away ? [div2Away.team] : div2AwayCandidates),
      ])
        .map((id) => resolveTeam(id))
        .filter((t): t is BracketTeamSlot => t !== null)

  let derivedConfHome: SourcedTeam | null = null
  let derivedConfAway: SourcedTeam | null = null

  if (div1Winner && div2Winner) {
    if (compareHostingPriority(div1Winner.team, div2Winner.team) <= 0) {
      derivedConfHome = div1Winner
      derivedConfAway = div2Winner
    } else {
      derivedConfHome = div2Winner
      derivedConfAway = div1Winner
    }
  } else if (div1Winner) {
    const placed = resolveSingleSideHosting(div1Winner.team, possibleDiv2Teams, 'home')
    derivedConfHome = placed.home ? { team: placed.home, source: div1Winner.source } : null
    derivedConfAway = placed.away ? { team: placed.away, source: div1Winner.source } : null
  } else if (div2Winner) {
    const placed = resolveSingleSideHosting(div2Winner.team, possibleDiv1Teams, 'away')
    derivedConfHome = placed.home ? { team: placed.home, source: div2Winner.source } : null
    derivedConfAway = placed.away ? { team: placed.away, source: div2Winner.source } : null
  }

  const explicitConfHome = resolveActualTeam(confRow?.actualHomeTeamId)
  const explicitConfAway = resolveActualTeam(confRow?.actualAwayTeamId)

  const confPair = dedupeMatchupSides(
    explicitConfHome ? { team: explicitConfHome, source: 'actual' } : derivedConfHome,
    explicitConfAway ? { team: explicitConfAway, source: 'actual' } : derivedConfAway,
  )
  const confHome = confPair.home
  const confAway = confPair.away

  const confEligible =
    confHome && confAway
      ? [confAway.team.teamId, confHome.team.teamId]
      : uniqueTeamIds(
          [
            ...(confHome ? [confHome.team] : []),
            ...(confAway ? [confAway.team] : []),
            ...possibleDiv1Teams,
            ...possibleDiv2Teams,
          ].toSorted(compareHostingPriority),
        )

  const actualConfWinner = confRow?.result?.winningTeamId
    ? resolveActualTeam(confRow.result.winningTeamId)
    : null

  return {
    wc27: toResolvedMatchup(wc27Home, wc27Away, wcEligible(wc27Home, wc27Away)),
    wc36: toResolvedMatchup(wc36Home, wc36Away, wcEligible(wc36Home, wc36Away)),
    wc45: toResolvedMatchup(wc45Home, wc45Away, wcEligible(wc45Home, wc45Away)),
    div1: toResolvedMatchup(div1Home, div1Away, div1Eligible),
    div2: toResolvedMatchup(div2Home, div2Away, div2Eligible),
    conf: toResolvedMatchup(confHome, confAway, confEligible),
    actualConfWinner,
    resolveTeam,
  }
}

export type DeriveProjectedBracketInput = {
  season: number
  conferences: ReadonlyArray<ProjectedConferenceStandings>
  actualConferences?: ReadonlyArray<ProjectedConferenceStandings>
  allTeams?: ReadonlyArray<BracketTeamCatalogEntry>
  postseasonGames: ReadonlyArray<PostseasonGameRowInput>
  currentBracketPicks: ReadonlyMap<string, BracketCurrentPick>
  isBracketLocked?: boolean
}

export function deriveProjectedBracket(
  input: DeriveProjectedBracketInput,
): DerivedProjectedBracket {
  const {
    season,
    conferences,
    actualConferences = [],
    allTeams = [],
    postseasonGames,
    currentBracketPicks,
    isBracketLocked = false,
  } = input
  const gameRowById = new Map(postseasonGames.map((g) => [g.gameId, g]))
  const catalogByTeamId = new Map(allTeams.map((t) => [t.teamId, t]))

  const afcLookup = buildConferenceLookup(conferences, 'AFC')
  const nfcLookup = buildConferenceLookup(conferences, 'NFC')
  const afcActualLookup = buildConferenceLookup(actualConferences, 'AFC')
  const nfcActualLookup = buildConferenceLookup(actualConferences, 'NFC')

  const afc = resolveConferenceBracket(
    season,
    'AFC',
    afcLookup,
    afcActualLookup,
    catalogByTeamId,
    gameRowById,
    currentBracketPicks,
  )
  const nfc = resolveConferenceBracket(
    season,
    'NFC',
    nfcLookup,
    nfcActualLookup,
    catalogByTeamId,
    gameRowById,
    currentBracketPicks,
  )

  const sbId = `${season}:POST:SB`
  const sbRow = gameRowById.get(sbId)

  const afcConfPick = currentBracketPicks.get(`${season}:POST:AFC:CONF`)
  const nfcConfPick = currentBracketPicks.get(`${season}:POST:NFC:CONF`)

  const resolveSbSide = (
    explicitActualId: string | null | undefined,
    actualConfWinner: BracketTeamSlot | null,
    confPick: BracketCurrentPick | undefined,
    confEligible: ReadonlyArray<string>,
    resolveConfTeam: (teamId: string) => BracketTeamSlot | null,
  ): SourcedTeam | null => {
    if (explicitActualId) {
      const team = resolveConfTeam(explicitActualId)
      if (team) return { team, source: 'actual' }
    }
    if (actualConfWinner) {
      return { team: actualConfWinner, source: 'actual' }
    }
    if (confPick && confEligible.includes(confPick.teamId)) {
      const team = resolveConfTeam(confPick.teamId)
      if (team) return { team, source: 'projected' }
    }
    return null
  }

  const sbAway = resolveSbSide(
    sbRow?.actualAwayTeamId,
    afc.actualConfWinner,
    afcConfPick,
    afc.conf.eligible,
    afc.resolveTeam,
  )
  const sbHome = resolveSbSide(
    sbRow?.actualHomeTeamId,
    nfc.actualConfWinner,
    nfcConfPick,
    nfc.conf.eligible,
    nfc.resolveTeam,
  )

  const afcSbCandidates = sbAway
    ? [sbAway.team]
    : afc.conf.eligible
        .map((id) => afc.resolveTeam(id))
        .filter((t): t is BracketTeamSlot => t !== null)
  const nfcSbCandidates = sbHome
    ? [sbHome.team]
    : nfc.conf.eligible
        .map((id) => nfc.resolveTeam(id))
        .filter((t): t is BracketTeamSlot => t !== null)

  const sbEligible =
    sbAway && sbHome
      ? [sbAway.team.teamId, sbHome.team.teamId]
      : uniqueTeamIds([...afcSbCandidates, ...nfcSbCandidates])

  const resolvedByKey: Record<string, ResolvedSlotMatchup> = {
    [`${season}:POST:AFC:WC:2-7`]: afc.wc27,
    [`${season}:POST:AFC:WC:3-6`]: afc.wc36,
    [`${season}:POST:AFC:WC:4-5`]: afc.wc45,
    [`${season}:POST:NFC:WC:2-7`]: nfc.wc27,
    [`${season}:POST:NFC:WC:3-6`]: nfc.wc36,
    [`${season}:POST:NFC:WC:4-5`]: nfc.wc45,
    [`${season}:POST:AFC:DIV:1`]: afc.div1,
    [`${season}:POST:AFC:DIV:2`]: afc.div2,
    [`${season}:POST:NFC:DIV:1`]: nfc.div1,
    [`${season}:POST:NFC:DIV:2`]: nfc.div2,
    [`${season}:POST:AFC:CONF`]: afc.conf,
    [`${season}:POST:NFC:CONF`]: nfc.conf,
    [sbId]: {
      home: sbHome?.team ?? null,
      homeSource: sbHome?.source ?? null,
      away: sbAway?.team ?? null,
      awaySource: sbAway?.source ?? null,
      eligible: sbEligible,
    },
  }

  const slots: Array<BracketSlot> = getPostseasonSlotDefinitions(season).map((def) => {
    const resolved = resolvedByKey[def.gameId]!
    const gameRow = gameRowById.get(def.gameId)
    const currentPick = currentBracketPicks.get(def.gameId) ?? null
    const result = gameRow?.result ?? null
    const { outcomeKind, grade } = deriveBracketSlotOutcome({
      currentPick,
      result,
      isBracketLocked,
    })

    return {
      ...def,
      kickoffAt: gameRow?.kickoffAt ?? null,
      awayTeam: resolved.away,
      awayTeamSource: resolved.awaySource,
      homeTeam: resolved.home,
      homeTeamSource: resolved.homeSource,
      currentPick,
      eligibleTeamIds: resolved.eligible,
      result,
      outcomeKind,
      grade,
    }
  })

  return { season, slots }
}

function matchupSignature(slot: BracketSlot): string {
  return `${slot.awayTeam?.teamId ?? 'TBD'}@${slot.homeTeam?.teamId ?? 'TBD'}`
}

const ROUND_ORDER: ReadonlyArray<BracketRound> = ['WC', 'DIV', 'CONF', 'SB']

export type ComputeBracketInvalidationCascadeInput = {
  season: number
  beforeConferences: ReadonlyArray<ProjectedConferenceStandings>
  afterConferences: ReadonlyArray<ProjectedConferenceStandings>
  actualConferences?: ReadonlyArray<ProjectedConferenceStandings>
  beforeActualConferences?: ReadonlyArray<ProjectedConferenceStandings>
  afterActualConferences?: ReadonlyArray<ProjectedConferenceStandings>
  allTeams?: ReadonlyArray<BracketTeamCatalogEntry>
  postseasonGames: ReadonlyArray<PostseasonGameRowInput>
  beforePostseasonGames?: ReadonlyArray<PostseasonGameRowInput>
  afterPostseasonGames?: ReadonlyArray<PostseasonGameRowInput>
  beforeBracketPicks: ReadonlyMap<string, BracketCurrentPick>
  changedBracketPick?: {
    gameId: string
    pick: BracketCurrentPick
  }
}

/**
 * Walks postseason rounds in topological order (WC -> DIV -> CONF -> SB),
 * invalidating only Current postseason Picks whose own derived Matchup changed.
 * Invalidated Games become Absent (removed from workingPicks) so downstream
 * rounds re-derive against TBD without inventing winners.
 */
export function computeBracketInvalidationCascade(
  input: ComputeBracketInvalidationCascadeInput,
): Array<BracketInvalidationItem> {
  const {
    season,
    beforeConferences,
    afterConferences,
    actualConferences,
    beforeActualConferences = actualConferences,
    afterActualConferences = actualConferences,
    allTeams,
    postseasonGames,
    beforePostseasonGames = postseasonGames,
    afterPostseasonGames = postseasonGames,
    beforeBracketPicks,
    changedBracketPick,
  } = input

  if (beforeBracketPicks.size === 0) return []

  const beforeBracket = deriveProjectedBracket({
    season,
    conferences: beforeConferences,
    actualConferences: beforeActualConferences,
    allTeams,
    postseasonGames: beforePostseasonGames,
    currentBracketPicks: beforeBracketPicks,
  })
  const beforeByGameId = new Map(beforeBracket.slots.map((slot) => [slot.gameId, slot]))

  const workingPicks = new Map(beforeBracketPicks)
  if (changedBracketPick) {
    workingPicks.set(changedBracketPick.gameId, changedBracketPick.pick)
  }

  const invalidations: Array<BracketInvalidationItem> = []

  for (const round of ROUND_ORDER) {
    const currentDerived = deriveProjectedBracket({
      season,
      conferences: afterConferences,
      actualConferences: afterActualConferences,
      allTeams,
      postseasonGames: afterPostseasonGames,
      currentBracketPicks: workingPicks,
    })

    for (const afterSlot of currentDerived.slots) {
      if (afterSlot.round !== round) continue
      if (changedBracketPick && afterSlot.gameId === changedBracketPick.gameId) continue

      const existingPick = workingPicks.get(afterSlot.gameId)
      if (!existingPick) continue

      const beforeSlot = beforeByGameId.get(afterSlot.gameId)
      if (!beforeSlot) continue

      const matchupChanged = matchupSignature(beforeSlot) !== matchupSignature(afterSlot)
      const newlyEliminated =
        beforeSlot.eligibleTeamIds.includes(existingPick.teamId) &&
        !afterSlot.eligibleTeamIds.includes(existingPick.teamId)

      if (matchupChanged || newlyEliminated) {
        invalidations.push({
          pickId: existingPick.pickId,
          gameId: afterSlot.gameId,
          previousTeamId: existingPick.teamId,
        })
        workingPicks.delete(afterSlot.gameId)
      }
    }
  }

  return invalidations
}

export type ActualPostseasonSlotTeams = {
  gameId: string
  homeTeamId: string | null
  awayTeamId: string | null
}

/**
 * Derives actual downstream postseason participants (DIV:1 away, DIV:2, CONF, SB)
 * from the 13 fixed postseason rows and their actual Results using NFL reseeding
 * and division-champion hosting constraints. Preserves WC rows and DIV:1 home (#1 seed).
 */
export function deriveActualPostseasonParticipants(
  season: number,
  postseasonGames: ReadonlyArray<PostseasonGameRowInput>,
): Array<ActualPostseasonSlotTeams> {
  const rowById = new Map(postseasonGames.map((g) => [g.gameId, g]))
  const updates: Array<ActualPostseasonSlotTeams> = []

  const makeSlot = (
    teamId: string,
    seed: number,
    isDivisionWinner: boolean,
    conf: ConferenceId,
  ): BracketTeamSlot => ({
    teamId,
    shortName: teamId,
    fullName: teamId,
    conference: conf,
    seed,
    isDivisionWinner,
  })

  const confParticipants = new Map<
    ConferenceId,
    { homeTeamId: string | null; awayTeamId: string | null }
  >()

  for (const conference of ['AFC', 'NFC'] as const) {
    const wc27Id = `${season}:POST:${conference}:WC:2-7`
    const wc36Id = `${season}:POST:${conference}:WC:3-6`
    const wc45Id = `${season}:POST:${conference}:WC:4-5`
    const div1Id = `${season}:POST:${conference}:DIV:1`
    const div2Id = `${season}:POST:${conference}:DIV:2`
    const confId = `${season}:POST:${conference}:CONF`

    const wc27 = rowById.get(wc27Id)
    const wc36 = rowById.get(wc36Id)
    const wc45 = rowById.get(wc45Id)
    const div1 = rowById.get(div1Id)
    const div2 = rowById.get(div2Id)

    const seedMap = new Map<string, BracketTeamSlot>()
    const reg = (teamId: string | null | undefined, seed: number, isDiv: boolean) => {
      if (teamId && !seedMap.has(teamId)) {
        seedMap.set(teamId, makeSlot(teamId, seed, isDiv, conference))
      }
    }

    reg(div1?.actualHomeTeamId, 1, true)
    reg(wc27?.actualHomeTeamId, 2, true)
    reg(wc36?.actualHomeTeamId, 3, true)
    reg(wc45?.actualHomeTeamId, 4, true)
    reg(wc45?.actualAwayTeamId, 5, false)
    reg(wc36?.actualAwayTeamId, 6, false)
    reg(wc27?.actualAwayTeamId, 7, false)

    const lookup = (teamId: string | null | undefined): BracketTeamSlot | null => {
      if (!teamId) return null
      return seedMap.get(teamId) ?? makeSlot(teamId, 7, false, conference)
    }

    const wcCandidates = (
      row: PostseasonGameRowInput | undefined,
    ): Array<BracketTeamSlot> | null => {
      const winner = lookup(row?.result?.winningTeamId)
      if (winner) return [winner]
      const home = lookup(row?.actualHomeTeamId)
      const away = lookup(row?.actualAwayTeamId)
      if (home && away) return [home, away]
      return null
    }

    const c27 = wcCandidates(wc27)
    const c36 = wcCandidates(wc36)
    const c45 = wcCandidates(wc45)

    let div1Away: string | null = null
    let div2Home: string | null = null
    let div2Away: string | null = null

    if (c27 && c36 && c45) {
      const reseeded = reseedWildCardWinners(c27, c36, c45)
      div1Away = intersectUniqueTeam(reseeded.div1AwayCandidates)?.teamId ?? null
      div2Home = intersectUniqueTeam(reseeded.div2HomeCandidates)?.teamId ?? null
      div2Away = intersectUniqueTeam(reseeded.div2AwayCandidates)?.teamId ?? null
    }

    const div1Home = div1?.actualHomeTeamId ?? null
    if (div1) {
      updates.push({ gameId: div1Id, homeTeamId: div1Home, awayTeamId: div1Away })
    }
    if (div2) {
      updates.push({ gameId: div2Id, homeTeamId: div2Home, awayTeamId: div2Away })
    }

    const rawDiv1WinnerId = div1?.result?.winningTeamId ?? null
    const div1Winner =
      rawDiv1WinnerId && (rawDiv1WinnerId === div1Home || rawDiv1WinnerId === div1Away)
        ? lookup(rawDiv1WinnerId)
        : null
    const rawDiv2WinnerId = div2?.result?.winningTeamId ?? null
    const div2Winner =
      rawDiv2WinnerId && (rawDiv2WinnerId === div2Home || rawDiv2WinnerId === div2Away)
        ? lookup(rawDiv2WinnerId)
        : null

    let confHome: string | null = null
    let confAway: string | null = null

    if (div1Winner && div2Winner) {
      if (compareHostingPriority(div1Winner, div2Winner) <= 0) {
        confHome = div1Winner.teamId
        confAway = div2Winner.teamId
      } else {
        confHome = div2Winner.teamId
        confAway = div1Winner.teamId
      }
    } else if (div1Winner) {
      const div2Possible = [lookup(div2Home), lookup(div2Away)].filter(
        (t): t is BracketTeamSlot => t !== null,
      )
      const placed = resolveSingleSideHosting(div1Winner, div2Possible, 'home')
      confHome = placed.home?.teamId ?? null
      confAway = placed.away?.teamId ?? null
    } else if (div2Winner) {
      const div1Possible = [lookup(div1Home), lookup(div1Away)].filter(
        (t): t is BracketTeamSlot => t !== null,
      )
      const placed = resolveSingleSideHosting(div2Winner, div1Possible, 'away')
      confHome = placed.home?.teamId ?? null
      confAway = placed.away?.teamId ?? null
    }

    confParticipants.set(conference, { homeTeamId: confHome, awayTeamId: confAway })

    if (rowById.has(confId)) {
      updates.push({ gameId: confId, homeTeamId: confHome, awayTeamId: confAway })
    }
  }

  const sbId = `${season}:POST:SB`
  if (rowById.has(sbId)) {
    const afcConf = rowById.get(`${season}:POST:AFC:CONF`)
    const nfcConf = rowById.get(`${season}:POST:NFC:CONF`)
    const afcSides = confParticipants.get('AFC')
    const nfcSides = confParticipants.get('NFC')
    const rawAfcWinner = afcConf?.result?.winningTeamId ?? null
    const rawNfcWinner = nfcConf?.result?.winningTeamId ?? null
    const afcWinner =
      rawAfcWinner &&
      (rawAfcWinner === afcSides?.homeTeamId || rawAfcWinner === afcSides?.awayTeamId)
        ? rawAfcWinner
        : null
    const nfcWinner =
      rawNfcWinner &&
      (rawNfcWinner === nfcSides?.homeTeamId || rawNfcWinner === nfcSides?.awayTeamId)
        ? rawNfcWinner
        : null
    updates.push({
      gameId: sbId,
      homeTeamId: nfcWinner,
      awayTeamId: afcWinner,
    })
  }

  return updates
}
