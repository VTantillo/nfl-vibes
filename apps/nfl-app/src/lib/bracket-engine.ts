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
}

export type PostseasonGameRowInput = {
  gameId: string
  kickoffAt: number | null
}

export type BracketSlot = BracketSlotDefinition & {
  kickoffAt: number | null
  awayTeam: BracketTeamSlot | null
  homeTeam: BracketTeamSlot | null
  currentPick: BracketCurrentPick | null
  eligibleTeamIds: Array<string>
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

type ResolvedSlotMatchup = {
  home: BracketTeamSlot | null
  away: BracketTeamSlot | null
  eligible: Array<string>
}

type ConferenceBracketResolution = {
  wc27: ResolvedSlotMatchup
  wc36: ResolvedSlotMatchup
  wc45: ResolvedSlotMatchup
  div1: ResolvedSlotMatchup
  div2: ResolvedSlotMatchup
  conf: ResolvedSlotMatchup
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
  lookup: ConferenceSeedLookup,
  currentBracketPicks: ReadonlyMap<string, BracketCurrentPick>,
): ConferenceBracketResolution {
  const s1 = lookup.bySeed.get(1) ?? null
  const s2 = lookup.bySeed.get(2) ?? null
  const s3 = lookup.bySeed.get(3) ?? null
  const s4 = lookup.bySeed.get(4) ?? null
  const s5 = lookup.bySeed.get(5) ?? null
  const s6 = lookup.bySeed.get(6) ?? null
  const s7 = lookup.bySeed.get(7) ?? null

  const wc27Id = `${season}:POST:${conference}:WC:2-7`
  const wc36Id = `${season}:POST:${conference}:WC:3-6`
  const wc45Id = `${season}:POST:${conference}:WC:4-5`
  const div1Id = `${season}:POST:${conference}:DIV:1`
  const div2Id = `${season}:POST:${conference}:DIV:2`

  const wcEligible = (home: BracketTeamSlot | null, away: BracketTeamSlot | null) =>
    uniqueTeamIds([away, home].filter((t): t is BracketTeamSlot => t !== null))

  const wcCandidates = (
    gameId: string,
    home: BracketTeamSlot | null,
    away: BracketTeamSlot | null,
  ): Array<BracketTeamSlot> => {
    const pick = currentBracketPicks.get(gameId)
    if (pick) {
      const pickedTeam = lookup.byTeamId.get(pick.teamId)
      if (
        pickedTeam &&
        (pickedTeam.teamId === home?.teamId || pickedTeam.teamId === away?.teamId)
      ) {
        return [pickedTeam]
      }
    }
    return [home, away].filter((t): t is BracketTeamSlot => t !== null)
  }

  const c27 = wcCandidates(wc27Id, s2, s7)
  const c36 = wcCandidates(wc36Id, s3, s6)
  const c45 = wcCandidates(wc45Id, s4, s5)

  const div1AwayCandidates: Array<BracketTeamSlot> = []
  const div2HomeCandidates: Array<BracketTeamSlot> = []
  const div2AwayCandidates: Array<BracketTeamSlot> = []

  for (const w27 of c27) {
    for (const w36 of c36) {
      for (const w45 of c45) {
        const sorted = [w27, w36, w45].toSorted(compareHostingPriority)
        // Highest hosting priority (best seed) and middle seed play in DIV:2;
        // lowest hosting priority (worst seed) visits #1 in DIV:1.
        div2HomeCandidates.push(sorted[0]!)
        div2AwayCandidates.push(sorted[1]!)
        div1AwayCandidates.push(sorted[2]!)
      }
    }
  }

  const div1Home = s1
  const div1Away = intersectUniqueTeam(div1AwayCandidates)
  const div2Home = intersectUniqueTeam(div2HomeCandidates)
  const div2Away = intersectUniqueTeam(div2AwayCandidates)

  const div1Eligible =
    div1Home && div1Away
      ? [div1Away.teamId, div1Home.teamId]
      : uniqueTeamIds([
          ...(div1Home ? [div1Home] : []),
          ...(div1Away ? [div1Away] : div1AwayCandidates),
        ])

  const div2Eligible =
    div2Home && div2Away
      ? [div2Away.teamId, div2Home.teamId]
      : uniqueTeamIds([
          ...(div2Home ? [div2Home] : div2HomeCandidates),
          ...(div2Away ? [div2Away] : div2AwayCandidates),
        ])

  // Conference championship: only advance valid (eligible) Divisional winners
  const div1Pick = currentBracketPicks.get(div1Id)
  const div2Pick = currentBracketPicks.get(div2Id)
  const div1Winner =
    div1Pick && div1Eligible.includes(div1Pick.teamId)
      ? (lookup.byTeamId.get(div1Pick.teamId) ?? null)
      : null
  const div2Winner =
    div2Pick && div2Eligible.includes(div2Pick.teamId)
      ? (lookup.byTeamId.get(div2Pick.teamId) ?? null)
      : null

  const possibleDiv1Teams = div1Winner
    ? [div1Winner]
    : uniqueTeamIds([...(div1Home ? [div1Home] : []), ...div1AwayCandidates])
        .map((id) => lookup.byTeamId.get(id))
        .filter((t): t is BracketTeamSlot => t !== undefined)

  const possibleDiv2Teams = div2Winner
    ? [div2Winner]
    : uniqueTeamIds([...div2HomeCandidates, ...div2AwayCandidates])
        .map((id) => lookup.byTeamId.get(id))
        .filter((t): t is BracketTeamSlot => t !== undefined)

  let confHome: BracketTeamSlot | null = null
  let confAway: BracketTeamSlot | null = null

  if (div1Winner && div2Winner) {
    if (compareHostingPriority(div1Winner, div2Winner) <= 0) {
      confHome = div1Winner
      confAway = div2Winner
    } else {
      confHome = div2Winner
      confAway = div1Winner
    }
  } else if (div1Winner) {
    ;({ home: confHome, away: confAway } = resolveSingleSideHosting(
      div1Winner,
      possibleDiv2Teams,
      'home',
    ))
  } else if (div2Winner) {
    ;({ home: confHome, away: confAway } = resolveSingleSideHosting(
      div2Winner,
      possibleDiv1Teams,
      'away',
    ))
  }

  const confEligible =
    confHome && confAway
      ? [confAway.teamId, confHome.teamId]
      : uniqueTeamIds([...possibleDiv1Teams, ...possibleDiv2Teams].toSorted(compareHostingPriority))

  return {
    wc27: { home: s2, away: s7, eligible: wcEligible(s2, s7) },
    wc36: { home: s3, away: s6, eligible: wcEligible(s3, s6) },
    wc45: { home: s4, away: s5, eligible: wcEligible(s4, s5) },
    div1: { home: div1Home, away: div1Away, eligible: div1Eligible },
    div2: { home: div2Home, away: div2Away, eligible: div2Eligible },
    conf: { home: confHome, away: confAway, eligible: confEligible },
  }
}

export type DeriveProjectedBracketInput = {
  season: number
  conferences: ReadonlyArray<ProjectedConferenceStandings>
  postseasonGames: ReadonlyArray<PostseasonGameRowInput>
  currentBracketPicks: ReadonlyMap<string, BracketCurrentPick>
}

export function deriveProjectedBracket(
  input: DeriveProjectedBracketInput,
): DerivedProjectedBracket {
  const { season, conferences, postseasonGames, currentBracketPicks } = input
  const gameRowById = new Map(postseasonGames.map((g) => [g.gameId, g]))

  const afcLookup = buildConferenceLookup(conferences, 'AFC')
  const nfcLookup = buildConferenceLookup(conferences, 'NFC')

  const afc = resolveConferenceBracket(season, 'AFC', afcLookup, currentBracketPicks)
  const nfc = resolveConferenceBracket(season, 'NFC', nfcLookup, currentBracketPicks)

  const afcConfPick = currentBracketPicks.get(`${season}:POST:AFC:CONF`)
  const nfcConfPick = currentBracketPicks.get(`${season}:POST:NFC:CONF`)
  const sbAway =
    afcConfPick && afc.conf.eligible.includes(afcConfPick.teamId)
      ? (afcLookup.byTeamId.get(afcConfPick.teamId) ?? null)
      : null
  const sbHome =
    nfcConfPick && nfc.conf.eligible.includes(nfcConfPick.teamId)
      ? (nfcLookup.byTeamId.get(nfcConfPick.teamId) ?? null)
      : null

  const afcSbCandidates = sbAway
    ? [sbAway]
    : afc.conf.eligible
        .map((id) => afcLookup.byTeamId.get(id))
        .filter((t): t is BracketTeamSlot => t !== undefined)
  const nfcSbCandidates = sbHome
    ? [sbHome]
    : nfc.conf.eligible
        .map((id) => nfcLookup.byTeamId.get(id))
        .filter((t): t is BracketTeamSlot => t !== undefined)

  const sbEligible =
    sbAway && sbHome
      ? [sbAway.teamId, sbHome.teamId]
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
    [`${season}:POST:SB`]: { home: sbHome, away: sbAway, eligible: sbEligible },
  }

  const slots: Array<BracketSlot> = getPostseasonSlotDefinitions(season).map((def) => {
    const resolved = resolvedByKey[def.gameId]!
    const gameRow = gameRowById.get(def.gameId)
    return {
      ...def,
      kickoffAt: gameRow?.kickoffAt ?? null,
      awayTeam: resolved.away,
      homeTeam: resolved.home,
      currentPick: currentBracketPicks.get(def.gameId) ?? null,
      eligibleTeamIds: resolved.eligible,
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
  postseasonGames: ReadonlyArray<PostseasonGameRowInput>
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
    postseasonGames,
    beforeBracketPicks,
    changedBracketPick,
  } = input

  if (beforeBracketPicks.size === 0) return []

  const beforeBracket = deriveProjectedBracket({
    season,
    conferences: beforeConferences,
    postseasonGames,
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
      postseasonGames,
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
      const pickedTeamEliminated = !afterSlot.eligibleTeamIds.includes(existingPick.teamId)

      if (matchupChanged || pickedTeamEliminated) {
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
