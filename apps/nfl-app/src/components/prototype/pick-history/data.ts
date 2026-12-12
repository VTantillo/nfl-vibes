// PROTOTYPE (throwaway) — in-memory fixtures and pure timestamp-grouping engine
// for the Pick History timeline surface (issue #23, state model from #6 & #18).
// No persistence, no result markers, no past Projections, no change-set table.

export type VariantKey = 'A' | 'B' | 'C'
export type Viewport = 'phone' | 'desk'

export type PlayerId = 'vic' | 'jesse' | 'hector' | 'kane' | 'ale'

export type Player = {
  id: PlayerId
  name: string
  initials: string
  tagline: string
}

export const PLAYERS: Player[] = [
  { id: 'vic', name: 'Vic', initials: 'V', tagline: 'Owner · active re-picker + NFC cascade' },
  { id: 'jesse', name: 'Jesse', initials: 'J', tagline: 'Steady regular season · Super Bowl flip' },
  { id: 'hector', name: 'Hector', initials: 'H', tagline: '4-step chain + Admin straggler' },
  { id: 'kane', name: 'Kane', initials: 'K', tagline: 'Un-repicked 4-game postseason cascade' },
  { id: 'ale', name: 'Ale', initials: 'A', tagline: 'Clean chalk · minimal edits' },
]

export type InvalidatedReason =
  | 'player_changed_pick'
  | 'projected_matchup_changed'
  | 'administrator_changed_pick'

export type RevisionGroupLabel =
  | 'Initial Picks'
  | 'Pick changed'
  | 'Administrator replaced'
  | 'Matchup changed'

export type PostseasonRound = 'WC' | 'DIV' | 'CONF' | 'SB'

export type SectionKey = 'W8' | 'W9' | 'W10' | 'W11' | 'W12' | PostseasonRound

export type SectionMeta = {
  key: SectionKey
  phase: 'regular' | 'postseason'
  label: string
  shortLabel: string
  order: number
}

export const SECTIONS: SectionMeta[] = [
  { key: 'W8', phase: 'regular', label: 'Week 8', shortLabel: 'Wk 8', order: 8 },
  { key: 'W9', phase: 'regular', label: 'Week 9', shortLabel: 'Wk 9', order: 9 },
  { key: 'W10', phase: 'regular', label: 'Week 10', shortLabel: 'Wk 10', order: 10 },
  { key: 'W11', phase: 'regular', label: 'Week 11', shortLabel: 'Wk 11', order: 11 },
  { key: 'W12', phase: 'regular', label: 'Week 12', shortLabel: 'Wk 12', order: 12 },
  { key: 'WC', phase: 'postseason', label: 'Wild Card', shortLabel: 'WC', order: 101 },
  { key: 'DIV', phase: 'postseason', label: 'Divisional', shortLabel: 'DIV', order: 102 },
  { key: 'CONF', phase: 'postseason', label: 'Conference', shortLabel: 'CONF', order: 103 },
  { key: 'SB', phase: 'postseason', label: 'Super Bowl', shortLabel: 'SB', order: 104 },
]

export const SECTION_MAP: Record<SectionKey, SectionMeta> = Object.fromEntries(
  SECTIONS.map((s) => [s.key, s]),
) as Record<SectionKey, SectionMeta>

export type GameMeta = {
  id: string
  phase: 'regular' | 'postseason'
  section: SectionKey
  week?: number
  round?: PostseasonRound
  slotLabel: string // e.g. "KC @ BUF" or "NFC Wild Card · #3 vs #6"
  awayTeam?: string
  homeTeam?: string
  projectedMatchup?: string // shown for postseason slots (current or contextual)
}

export const GAMES: Record<string, GameMeta> = {
  // Week 8 (real 2026 matchups, WSH canonical)
  '2026:BUF:BAL': {
    id: '2026:BUF:BAL',
    phase: 'regular',
    section: 'W8',
    week: 8,
    slotLabel: 'BAL @ BUF',
    awayTeam: 'BAL',
    homeTeam: 'BUF',
  },
  '2026:DET:MIN': {
    id: '2026:DET:MIN',
    phase: 'regular',
    section: 'W8',
    week: 8,
    slotLabel: 'MIN @ DET',
    awayTeam: 'MIN',
    homeTeam: 'DET',
  },
  '2026:WSH:PHI': {
    id: '2026:WSH:PHI',
    phase: 'regular',
    section: 'W8',
    week: 8,
    slotLabel: 'PHI @ WSH',
    awayTeam: 'PHI',
    homeTeam: 'WSH',
  },
  '2026:DEN:KC': {
    id: '2026:DEN:KC',
    phase: 'regular',
    section: 'W8',
    week: 8,
    slotLabel: 'KC @ DEN',
    awayTeam: 'KC',
    homeTeam: 'DEN',
  },
  '2026:GB:CAR': {
    id: '2026:GB:CAR',
    phase: 'regular',
    section: 'W8',
    week: 8,
    slotLabel: 'CAR @ GB',
    awayTeam: 'CAR',
    homeTeam: 'GB',
  },

  // Week 9
  '2026:MIN:BUF': {
    id: '2026:MIN:BUF',
    phase: 'regular',
    section: 'W9',
    week: 9,
    slotLabel: 'BUF @ MIN',
    awayTeam: 'BUF',
    homeTeam: 'MIN',
  },
  '2026:PHI:NYG': {
    id: '2026:PHI:NYG',
    phase: 'regular',
    section: 'W9',
    week: 9,
    slotLabel: 'NYG @ PHI',
    awayTeam: 'NYG',
    homeTeam: 'PHI',
  },
  '2026:WSH:LAR': {
    id: '2026:WSH:LAR',
    phase: 'regular',
    section: 'W9',
    week: 9,
    slotLabel: 'LAR @ WSH',
    awayTeam: 'LAR',
    homeTeam: 'WSH',
  },
  '2026:BAL:JAX': {
    id: '2026:BAL:JAX',
    phase: 'regular',
    section: 'W9',
    week: 9,
    slotLabel: 'JAX @ BAL',
    awayTeam: 'JAX',
    homeTeam: 'BAL',
  },
  '2026:MIA:DET': {
    id: '2026:MIA:DET',
    phase: 'regular',
    section: 'W9',
    week: 9,
    slotLabel: 'DET @ MIA',
    awayTeam: 'DET',
    homeTeam: 'MIA',
  },

  // Week 10
  '2026:NYG:WSH': {
    id: '2026:NYG:WSH',
    phase: 'regular',
    section: 'W10',
    week: 10,
    slotLabel: 'WSH @ NYG',
    awayTeam: 'WSH',
    homeTeam: 'NYG',
  },
  '2026:GB:MIN': {
    id: '2026:GB:MIN',
    phase: 'regular',
    section: 'W10',
    week: 10,
    slotLabel: 'MIN @ GB',
    awayTeam: 'MIN',
    homeTeam: 'GB',
  },
  '2026:DAL:SF': {
    id: '2026:DAL:SF',
    phase: 'regular',
    section: 'W10',
    week: 10,
    slotLabel: 'SF @ DAL',
    awayTeam: 'SF',
    homeTeam: 'DAL',
  },
  '2026:CIN:PIT': {
    id: '2026:CIN:PIT',
    phase: 'regular',
    section: 'W10',
    week: 10,
    slotLabel: 'PIT @ CIN',
    awayTeam: 'PIT',
    homeTeam: 'CIN',
  },
  '2026:BAL:LAC': {
    id: '2026:BAL:LAC',
    phase: 'regular',
    section: 'W10',
    week: 10,
    slotLabel: 'LAC @ BAL',
    awayTeam: 'LAC',
    homeTeam: 'BAL',
  },

  // Week 11
  '2026:PHI:PIT': {
    id: '2026:PHI:PIT',
    phase: 'regular',
    section: 'W11',
    week: 11,
    slotLabel: 'PIT @ PHI',
    awayTeam: 'PIT',
    homeTeam: 'PHI',
  },
  '2026:DET:TB': {
    id: '2026:DET:TB',
    phase: 'regular',
    section: 'W11',
    week: 11,
    slotLabel: 'TB @ DET',
    awayTeam: 'TB',
    homeTeam: 'DET',
  },
  '2026:WSH:CIN': {
    id: '2026:WSH:CIN',
    phase: 'regular',
    section: 'W11',
    week: 11,
    slotLabel: 'CIN @ WSH',
    awayTeam: 'CIN',
    homeTeam: 'WSH',
  },
  '2026:SF:MIN': {
    id: '2026:SF:MIN',
    phase: 'regular',
    section: 'W11',
    week: 11,
    slotLabel: 'MIN @ SF',
    awayTeam: 'MIN',
    homeTeam: 'SF',
  },
  '2026:BUF:MIA': {
    id: '2026:BUF:MIA',
    phase: 'regular',
    section: 'W11',
    week: 11,
    slotLabel: 'MIA @ BUF',
    awayTeam: 'MIA',
    homeTeam: 'BUF',
  },

  // Week 12 (current open Week)
  '2026:BUF:KC': {
    id: '2026:BUF:KC',
    phase: 'regular',
    section: 'W12',
    week: 12,
    slotLabel: 'KC @ BUF',
    awayTeam: 'KC',
    homeTeam: 'BUF',
  },
  '2026:DAL:PHI': {
    id: '2026:DAL:PHI',
    phase: 'regular',
    section: 'W12',
    week: 12,
    slotLabel: 'PHI @ DAL',
    awayTeam: 'PHI',
    homeTeam: 'DAL',
  },
  '2026:DET:CHI': {
    id: '2026:DET:CHI',
    phase: 'regular',
    section: 'W12',
    week: 12,
    slotLabel: 'CHI @ DET',
    awayTeam: 'CHI',
    homeTeam: 'DET',
  },
  '2026:LAR:GB': {
    id: '2026:LAR:GB',
    phase: 'regular',
    section: 'W12',
    week: 12,
    slotLabel: 'GB @ LAR',
    awayTeam: 'GB',
    homeTeam: 'LAR',
  },
  '2026:PIT:DEN': {
    id: '2026:PIT:DEN',
    phase: 'regular',
    section: 'W12',
    week: 12,
    slotLabel: 'DEN @ PIT',
    awayTeam: 'DEN',
    homeTeam: 'PIT',
  },
  '2026:MIN:ATL': {
    id: '2026:MIN:ATL',
    phase: 'regular',
    section: 'W12',
    week: 12,
    slotLabel: 'ATL @ MIN',
    awayTeam: 'ATL',
    homeTeam: 'MIN',
  },

  // Postseason fixed structural slots (from #6)
  '2026:POST:AFC:WC:2-7': {
    id: '2026:POST:AFC:WC:2-7',
    phase: 'postseason',
    section: 'WC',
    round: 'WC',
    slotLabel: 'AFC Wild Card · #2 vs #7',
    projectedMatchup: 'BUF vs DEN',
  },
  '2026:POST:AFC:WC:3-6': {
    id: '2026:POST:AFC:WC:3-6',
    phase: 'postseason',
    section: 'WC',
    round: 'WC',
    slotLabel: 'AFC Wild Card · #3 vs #6',
    projectedMatchup: 'BAL vs LAC',
  },
  '2026:POST:AFC:WC:4-5': {
    id: '2026:POST:AFC:WC:4-5',
    phase: 'postseason',
    section: 'WC',
    round: 'WC',
    slotLabel: 'AFC Wild Card · #4 vs #5',
    projectedMatchup: 'HOU vs PIT',
  },
  '2026:POST:NFC:WC:2-7': {
    id: '2026:POST:NFC:WC:2-7',
    phase: 'postseason',
    section: 'WC',
    round: 'WC',
    slotLabel: 'NFC Wild Card · #2 vs #7',
    projectedMatchup: 'PHI vs WSH',
  },
  '2026:POST:NFC:WC:3-6': {
    id: '2026:POST:NFC:WC:3-6',
    phase: 'postseason',
    section: 'WC',
    round: 'WC',
    slotLabel: 'NFC Wild Card · #3 vs #6',
    projectedMatchup: 'GB vs LAR',
  },
  '2026:POST:NFC:WC:4-5': {
    id: '2026:POST:NFC:WC:4-5',
    phase: 'postseason',
    section: 'WC',
    round: 'WC',
    slotLabel: 'NFC Wild Card · #4 vs #5',
    projectedMatchup: 'TB vs MIN',
  },

  '2026:POST:AFC:DIV:1': {
    id: '2026:POST:AFC:DIV:1',
    phase: 'postseason',
    section: 'DIV',
    round: 'DIV',
    slotLabel: 'AFC Divisional · #1 Seed',
    projectedMatchup: 'KC vs HOU',
  },
  '2026:POST:AFC:DIV:2': {
    id: '2026:POST:AFC:DIV:2',
    phase: 'postseason',
    section: 'DIV',
    round: 'DIV',
    slotLabel: 'AFC Divisional · Other',
    projectedMatchup: 'BUF vs BAL',
  },
  '2026:POST:NFC:DIV:1': {
    id: '2026:POST:NFC:DIV:1',
    phase: 'postseason',
    section: 'DIV',
    round: 'DIV',
    slotLabel: 'NFC Divisional · #1 Seed',
    projectedMatchup: 'DET vs MIN',
  },
  '2026:POST:NFC:DIV:2': {
    id: '2026:POST:NFC:DIV:2',
    phase: 'postseason',
    section: 'DIV',
    round: 'DIV',
    slotLabel: 'NFC Divisional · Other',
    projectedMatchup: 'PHI vs GB',
  },

  '2026:POST:AFC:CONF': {
    id: '2026:POST:AFC:CONF',
    phase: 'postseason',
    section: 'CONF',
    round: 'CONF',
    slotLabel: 'AFC Championship',
    projectedMatchup: 'KC vs BUF',
  },
  '2026:POST:NFC:CONF': {
    id: '2026:POST:NFC:CONF',
    phase: 'postseason',
    section: 'CONF',
    round: 'CONF',
    slotLabel: 'NFC Championship',
    projectedMatchup: 'DET vs PHI',
  },

  '2026:POST:SB': {
    id: '2026:POST:SB',
    phase: 'postseason',
    section: 'SB',
    round: 'SB',
    slotLabel: 'Super Bowl LXI',
    projectedMatchup: 'BUF vs DET',
  },
}

export const TEAM_NAMES: Record<string, string> = {
  ARI: 'Cardinals',
  ATL: 'Falcons',
  BAL: 'Ravens',
  BUF: 'Bills',
  CAR: 'Panthers',
  CHI: 'Bears',
  CIN: 'Bengals',
  CLE: 'Browns',
  DAL: 'Cowboys',
  DEN: 'Broncos',
  DET: 'Lions',
  GB: 'Packers',
  HOU: 'Texans',
  IND: 'Colts',
  JAX: 'Jaguars',
  KC: 'Chiefs',
  LAC: 'Chargers',
  LAR: 'Rams',
  LV: 'Raiders',
  MIA: 'Dolphins',
  MIN: 'Vikings',
  NE: 'Patriots',
  NO: 'Saints',
  NYG: 'Giants',
  NYJ: 'Jets',
  PHI: 'Eagles',
  PIT: 'Steelers',
  SEA: 'Seahawks',
  SF: '49ers',
  TB: 'Buccaneers',
  TEN: 'Titans',
  WSH: 'Commanders',
}

export const REASON_COPY: Record<InvalidatedReason, string> = {
  player_changed_pick: 'Player changed pick',
  projected_matchup_changed: 'Playoff Projection changed this matchup',
  administrator_changed_pick: 'Administrator replaced pick',
}

/**
 * Raw `pick` table row shape from #6 (append-only, no change-set id).
 */
export type PickRevision = {
  id: string
  playerId: PlayerId
  gameId: string
  teamId: string
  createdAt: string
  invalidatedAt: string | null
  invalidatedReason: InvalidatedReason | null
}

// ---------------------------------------------------------------------------
// Fixture raw Pick rows — grouped purely at render time from timestamps!
// ---------------------------------------------------------------------------

export const RAW_PICKS: PickRevision[] = [
  // ======================= VIC =======================
  // Week 8 — Initial Picks (Backfill — looks like ordinary Initial Picks)
  {
    id: 'v01',
    playerId: 'vic',
    gameId: '2026:BUF:BAL',
    teamId: 'BUF',
    createdAt: '2026-10-22T15:10:00Z',
    invalidatedAt: null,
    invalidatedReason: null,
  },
  {
    id: 'v02',
    playerId: 'vic',
    gameId: '2026:DET:MIN',
    teamId: 'DET',
    createdAt: '2026-10-22T15:10:00Z',
    invalidatedAt: null,
    invalidatedReason: null,
  },
  {
    id: 'v03',
    playerId: 'vic',
    gameId: '2026:WSH:PHI',
    teamId: 'PHI',
    createdAt: '2026-10-22T15:10:00Z',
    invalidatedAt: null,
    invalidatedReason: null,
  },
  {
    id: 'v04',
    playerId: 'vic',
    gameId: '2026:DEN:KC',
    teamId: 'KC',
    createdAt: '2026-10-22T15:10:00Z',
    invalidatedAt: null,
    invalidatedReason: null,
  },
  {
    id: 'v05',
    playerId: 'vic',
    gameId: '2026:GB:CAR',
    teamId: 'GB',
    createdAt: '2026-10-22T15:10:00Z',
    invalidatedAt: null,
    invalidatedReason: null,
  },

  // Week 9 — Initial Picks
  {
    id: 'v06',
    playerId: 'vic',
    gameId: '2026:MIN:BUF',
    teamId: 'BUF',
    createdAt: '2026-10-29T14:22:00Z',
    invalidatedAt: null,
    invalidatedReason: null,
  },
  {
    id: 'v07',
    playerId: 'vic',
    gameId: '2026:PHI:NYG',
    teamId: 'PHI',
    createdAt: '2026-10-29T14:22:00Z',
    invalidatedAt: null,
    invalidatedReason: null,
  },
  {
    id: 'v08',
    playerId: 'vic',
    gameId: '2026:WSH:LAR',
    teamId: 'WSH',
    createdAt: '2026-10-29T14:22:00Z',
    invalidatedAt: null,
    invalidatedReason: null,
  },
  {
    id: 'v09',
    playerId: 'vic',
    gameId: '2026:BAL:JAX',
    teamId: 'BAL',
    createdAt: '2026-10-29T14:22:00Z',
    invalidatedAt: null,
    invalidatedReason: null,
  },

  // Week 10 — Initial Picks + Administrator replacement after Lock
  {
    id: 'v10',
    playerId: 'vic',
    gameId: '2026:NYG:WSH',
    teamId: 'NYG',
    createdAt: '2026-11-05T16:05:00Z',
    invalidatedAt: '2026-11-06T19:40:00Z',
    invalidatedReason: 'administrator_changed_pick',
  },
  {
    id: 'v11',
    playerId: 'vic',
    gameId: '2026:GB:MIN',
    teamId: 'GB',
    createdAt: '2026-11-05T16:05:00Z',
    invalidatedAt: null,
    invalidatedReason: null,
  },
  {
    id: 'v12',
    playerId: 'vic',
    gameId: '2026:DAL:SF',
    teamId: 'SF',
    createdAt: '2026-11-05T16:05:00Z',
    invalidatedAt: null,
    invalidatedReason: null,
  },
  {
    id: 'v13',
    playerId: 'vic',
    gameId: '2026:CIN:PIT',
    teamId: 'PIT',
    createdAt: '2026-11-05T16:05:00Z',
    invalidatedAt: null,
    invalidatedReason: null,
  },
  {
    id: 'v14',
    playerId: 'vic',
    gameId: '2026:NYG:WSH',
    teamId: 'WSH',
    createdAt: '2026-11-06T19:40:00Z',
    invalidatedAt: null,
    invalidatedReason: null,
  },

  // Week 11 — Initial Picks + 1 Player change before Lock
  {
    id: 'v15',
    playerId: 'vic',
    gameId: '2026:PHI:PIT',
    teamId: 'PIT',
    createdAt: '2026-11-11T17:15:00Z',
    invalidatedAt: '2026-11-12T16:45:00Z',
    invalidatedReason: 'player_changed_pick',
  },
  {
    id: 'v16',
    playerId: 'vic',
    gameId: '2026:DET:TB',
    teamId: 'DET',
    createdAt: '2026-11-11T17:15:00Z',
    invalidatedAt: null,
    invalidatedReason: null,
  },
  {
    id: 'v17',
    playerId: 'vic',
    gameId: '2026:WSH:CIN',
    teamId: 'WSH',
    createdAt: '2026-11-11T17:15:00Z',
    invalidatedAt: null,
    invalidatedReason: null,
  },
  {
    id: 'v18',
    playerId: 'vic',
    gameId: '2026:SF:MIN',
    teamId: 'MIN',
    createdAt: '2026-11-11T17:15:00Z',
    invalidatedAt: null,
    invalidatedReason: null,
  },
  {
    id: 'v19',
    playerId: 'vic',
    gameId: '2026:PHI:PIT',
    teamId: 'PHI',
    createdAt: '2026-11-12T16:45:00Z',
    invalidatedAt: null,
    invalidatedReason: null,
  },

  // Week 12 — Initial Picks + 3-revision replacement chain on 2026:BUF:KC (KC -> BUF -> KC)
  {
    id: 'v20',
    playerId: 'vic',
    gameId: '2026:BUF:KC',
    teamId: 'KC',
    createdAt: '2026-11-17T18:00:00Z',
    invalidatedAt: '2026-11-18T14:12:00Z',
    invalidatedReason: 'player_changed_pick',
  },
  {
    id: 'v21',
    playerId: 'vic',
    gameId: '2026:DAL:PHI',
    teamId: 'PHI',
    createdAt: '2026-11-17T18:00:00Z',
    invalidatedAt: null,
    invalidatedReason: null,
  },
  {
    id: 'v22',
    playerId: 'vic',
    gameId: '2026:DET:CHI',
    teamId: 'DET',
    createdAt: '2026-11-17T18:00:00Z',
    invalidatedAt: null,
    invalidatedReason: null,
  },
  {
    id: 'v23',
    playerId: 'vic',
    gameId: '2026:LAR:GB',
    teamId: 'GB',
    createdAt: '2026-11-17T18:00:00Z',
    invalidatedAt: '2026-11-19T02:30:00Z',
    invalidatedReason: 'player_changed_pick',
  },
  {
    id: 'v24',
    playerId: 'vic',
    gameId: '2026:PIT:DEN',
    teamId: 'PIT',
    createdAt: '2026-11-17T18:00:00Z',
    invalidatedAt: null,
    invalidatedReason: null,
  },
  {
    id: 'v25',
    playerId: 'vic',
    gameId: '2026:MIN:ATL',
    teamId: 'MIN',
    createdAt: '2026-11-17T18:00:00Z',
    invalidatedAt: null,
    invalidatedReason: null,
  },
  // Second revision on 2026:BUF:KC (KC -> BUF)
  {
    id: 'v26',
    playerId: 'vic',
    gameId: '2026:BUF:KC',
    teamId: 'BUF',
    createdAt: '2026-11-18T14:12:00Z',
    invalidatedAt: '2026-11-19T15:50:00Z',
    invalidatedReason: 'player_changed_pick',
  },
  // Change on 2026:LAR:GB (GB -> LAR)
  {
    id: 'v27',
    playerId: 'vic',
    gameId: '2026:LAR:GB',
    teamId: 'LAR',
    createdAt: '2026-11-19T02:30:00Z',
    invalidatedAt: null,
    invalidatedReason: null,
  },
  // Third revision on 2026:BUF:KC (BUF -> KC, back to KC!)
  {
    id: 'v28',
    playerId: 'vic',
    gameId: '2026:BUF:KC',
    teamId: 'KC',
    createdAt: '2026-11-19T15:50:00Z',
    invalidatedAt: null,
    invalidatedReason: null,
  },

  // Postseason — Initial Bracket Picks across all 4 rounds
  {
    id: 'v30',
    playerId: 'vic',
    gameId: '2026:POST:AFC:WC:2-7',
    teamId: 'BUF',
    createdAt: '2026-11-17T20:15:00Z',
    invalidatedAt: null,
    invalidatedReason: null,
  },
  {
    id: 'v31',
    playerId: 'vic',
    gameId: '2026:POST:AFC:WC:3-6',
    teamId: 'BAL',
    createdAt: '2026-11-17T20:15:00Z',
    invalidatedAt: null,
    invalidatedReason: null,
  },
  {
    id: 'v32',
    playerId: 'vic',
    gameId: '2026:POST:AFC:WC:4-5',
    teamId: 'HOU',
    createdAt: '2026-11-17T20:15:00Z',
    invalidatedAt: null,
    invalidatedReason: null,
  },
  {
    id: 'v33',
    playerId: 'vic',
    gameId: '2026:POST:NFC:WC:2-7',
    teamId: 'PHI',
    createdAt: '2026-11-17T20:15:00Z',
    invalidatedAt: null,
    invalidatedReason: null,
  },
  {
    id: 'v34',
    playerId: 'vic',
    gameId: '2026:POST:NFC:WC:3-6',
    teamId: 'GB',
    createdAt: '2026-11-17T20:15:00Z',
    invalidatedAt: '2026-11-19T02:30:05Z',
    invalidatedReason: 'projected_matchup_changed',
  },
  {
    id: 'v35',
    playerId: 'vic',
    gameId: '2026:POST:NFC:WC:4-5',
    teamId: 'MIN',
    createdAt: '2026-11-17T20:15:00Z',
    invalidatedAt: null,
    invalidatedReason: null,
  },

  {
    id: 'v36',
    playerId: 'vic',
    gameId: '2026:POST:AFC:DIV:1',
    teamId: 'KC',
    createdAt: '2026-11-17T20:15:00Z',
    invalidatedAt: null,
    invalidatedReason: null,
  },
  {
    id: 'v37',
    playerId: 'vic',
    gameId: '2026:POST:AFC:DIV:2',
    teamId: 'BUF',
    createdAt: '2026-11-17T20:15:00Z',
    invalidatedAt: null,
    invalidatedReason: null,
  },
  {
    id: 'v38',
    playerId: 'vic',
    gameId: '2026:POST:NFC:DIV:1',
    teamId: 'DET',
    createdAt: '2026-11-17T20:15:00Z',
    invalidatedAt: null,
    invalidatedReason: null,
  },
  {
    id: 'v39',
    playerId: 'vic',
    gameId: '2026:POST:NFC:DIV:2',
    teamId: 'GB',
    createdAt: '2026-11-17T20:15:00Z',
    invalidatedAt: '2026-11-19T02:30:05Z',
    invalidatedReason: 'projected_matchup_changed',
  },

  {
    id: 'v40',
    playerId: 'vic',
    gameId: '2026:POST:AFC:CONF',
    teamId: 'BUF',
    createdAt: '2026-11-17T20:15:00Z',
    invalidatedAt: null,
    invalidatedReason: null,
  },
  {
    id: 'v41',
    playerId: 'vic',
    gameId: '2026:POST:NFC:CONF',
    teamId: 'GB',
    createdAt: '2026-11-17T20:15:00Z',
    invalidatedAt: '2026-11-19T02:30:05Z',
    invalidatedReason: 'projected_matchup_changed',
  },

  {
    id: 'v42',
    playerId: 'vic',
    gameId: '2026:POST:SB',
    teamId: 'GB',
    createdAt: '2026-11-17T20:15:00Z',
    invalidatedAt: '2026-11-19T02:30:05Z',
    invalidatedReason: 'projected_matchup_changed',
  },

  // Note: 2026-11-19T02:30:05Z is a 4-game cascading postseason invalidation
  // (NFC WC 3-6, NFC DIV 2, NFC CONF, SB) sharing ONE invalidatedAt timestamp
  // with NO replacement rows -> collapsed into one "Matchup changed" group!
  // Later that evening Vic re-picked 3 of the 4 (leaving SB temporarily re-picked too):
  {
    id: 'v43',
    playerId: 'vic',
    gameId: '2026:POST:NFC:WC:3-6',
    teamId: 'LAR',
    createdAt: '2026-11-19T21:05:00Z',
    invalidatedAt: null,
    invalidatedReason: null,
  },
  {
    id: 'v44',
    playerId: 'vic',
    gameId: '2026:POST:NFC:DIV:2',
    teamId: 'PHI',
    createdAt: '2026-11-19T21:05:00Z',
    invalidatedAt: null,
    invalidatedReason: null,
  },
  {
    id: 'v45',
    playerId: 'vic',
    gameId: '2026:POST:NFC:CONF',
    teamId: 'DET',
    createdAt: '2026-11-19T21:05:00Z',
    invalidatedAt: null,
    invalidatedReason: null,
  },
  {
    id: 'v46',
    playerId: 'vic',
    gameId: '2026:POST:SB',
    teamId: 'BUF',
    createdAt: '2026-11-19T21:05:00Z',
    invalidatedAt: null,
    invalidatedReason: null,
  },

  // ======================= JESSE =======================
  {
    id: 'j01',
    playerId: 'jesse',
    gameId: '2026:BUF:BAL',
    teamId: 'BAL',
    createdAt: '2026-10-22T16:00:00Z',
    invalidatedAt: null,
    invalidatedReason: null,
  },
  {
    id: 'j02',
    playerId: 'jesse',
    gameId: '2026:DET:MIN',
    teamId: 'DET',
    createdAt: '2026-10-22T16:00:00Z',
    invalidatedAt: null,
    invalidatedReason: null,
  },
  {
    id: 'j03',
    playerId: 'jesse',
    gameId: '2026:WSH:PHI',
    teamId: 'WSH',
    createdAt: '2026-10-22T16:00:00Z',
    invalidatedAt: null,
    invalidatedReason: null,
  },
  {
    id: 'j04',
    playerId: 'jesse',
    gameId: '2026:BUF:KC',
    teamId: 'BUF',
    createdAt: '2026-11-18T13:05:00Z',
    invalidatedAt: null,
    invalidatedReason: null,
  },
  {
    id: 'j05',
    playerId: 'jesse',
    gameId: '2026:DAL:PHI',
    teamId: 'PHI',
    createdAt: '2026-11-18T13:05:00Z',
    invalidatedAt: null,
    invalidatedReason: null,
  },
  {
    id: 'j06',
    playerId: 'jesse',
    gameId: '2026:DET:CHI',
    teamId: 'DET',
    createdAt: '2026-11-18T13:05:00Z',
    invalidatedAt: null,
    invalidatedReason: null,
  },
  {
    id: 'j07',
    playerId: 'jesse',
    gameId: '2026:POST:AFC:CONF',
    teamId: 'KC',
    createdAt: '2026-11-18T13:20:00Z',
    invalidatedAt: null,
    invalidatedReason: null,
  },
  {
    id: 'j08',
    playerId: 'jesse',
    gameId: '2026:POST:NFC:CONF',
    teamId: 'DET',
    createdAt: '2026-11-18T13:20:00Z',
    invalidatedAt: null,
    invalidatedReason: null,
  },
  {
    id: 'j09',
    playerId: 'jesse',
    gameId: '2026:POST:SB',
    teamId: 'KC',
    createdAt: '2026-11-18T13:20:00Z',
    invalidatedAt: '2026-11-20T01:15:00Z',
    invalidatedReason: 'player_changed_pick',
  },
  {
    id: 'j10',
    playerId: 'jesse',
    gameId: '2026:POST:SB',
    teamId: 'DET',
    createdAt: '2026-11-20T01:15:00Z',
    invalidatedAt: null,
    invalidatedReason: null,
  },

  // ======================= HECTOR =======================
  // 4-revision chain on Week 12 DAL vs PHI + Admin straggler on Week 11 WSH:CIN
  {
    id: 'h01',
    playerId: 'hector',
    gameId: '2026:WSH:CIN',
    teamId: 'CIN',
    createdAt: '2026-11-12T17:50:00Z',
    invalidatedAt: '2026-11-13T18:10:00Z',
    invalidatedReason: 'administrator_changed_pick',
  },
  {
    id: 'h02',
    playerId: 'hector',
    gameId: '2026:PHI:PIT',
    teamId: 'PHI',
    createdAt: '2026-11-12T17:50:00Z',
    invalidatedAt: null,
    invalidatedReason: null,
  },
  {
    id: 'h03',
    playerId: 'hector',
    gameId: '2026:WSH:CIN',
    teamId: 'WSH',
    createdAt: '2026-11-13T18:10:00Z',
    invalidatedAt: null,
    invalidatedReason: null,
  },
  {
    id: 'h04',
    playerId: 'hector',
    gameId: '2026:DAL:PHI',
    teamId: 'PHI',
    createdAt: '2026-11-17T19:00:00Z',
    invalidatedAt: '2026-11-18T11:30:00Z',
    invalidatedReason: 'player_changed_pick',
  },
  {
    id: 'h05',
    playerId: 'hector',
    gameId: '2026:BUF:KC',
    teamId: 'KC',
    createdAt: '2026-11-17T19:00:00Z',
    invalidatedAt: null,
    invalidatedReason: null,
  },
  {
    id: 'h06',
    playerId: 'hector',
    gameId: '2026:DAL:PHI',
    teamId: 'DAL',
    createdAt: '2026-11-18T11:30:00Z',
    invalidatedAt: '2026-11-18T22:05:00Z',
    invalidatedReason: 'player_changed_pick',
  },
  {
    id: 'h07',
    playerId: 'hector',
    gameId: '2026:DAL:PHI',
    teamId: 'PHI',
    createdAt: '2026-11-18T22:05:00Z',
    invalidatedAt: '2026-11-19T16:40:00Z',
    invalidatedReason: 'player_changed_pick',
  },
  {
    id: 'h08',
    playerId: 'hector',
    gameId: '2026:DAL:PHI',
    teamId: 'DAL',
    createdAt: '2026-11-19T16:40:00Z',
    invalidatedAt: null,
    invalidatedReason: null,
  },

  // ======================= KANE =======================
  // 4-game postseason cascade still un-repicked (Absent!)
  {
    id: 'k01',
    playerId: 'kane',
    gameId: '2026:BUF:KC',
    teamId: 'BUF',
    createdAt: '2026-11-17T17:30:00Z',
    invalidatedAt: null,
    invalidatedReason: null,
  },
  {
    id: 'k02',
    playerId: 'kane',
    gameId: '2026:DET:CHI',
    teamId: 'DET',
    createdAt: '2026-11-17T17:30:00Z',
    invalidatedAt: null,
    invalidatedReason: null,
  },
  {
    id: 'k03',
    playerId: 'kane',
    gameId: '2026:POST:AFC:WC:3-6',
    teamId: 'LAC',
    createdAt: '2026-11-17T21:00:00Z',
    invalidatedAt: '2026-11-19T14:00:00Z',
    invalidatedReason: 'projected_matchup_changed',
  },
  {
    id: 'k04',
    playerId: 'kane',
    gameId: '2026:POST:AFC:DIV:2',
    teamId: 'LAC',
    createdAt: '2026-11-17T21:00:00Z',
    invalidatedAt: '2026-11-19T14:00:00Z',
    invalidatedReason: 'projected_matchup_changed',
  },
  {
    id: 'k05',
    playerId: 'kane',
    gameId: '2026:POST:AFC:CONF',
    teamId: 'LAC',
    createdAt: '2026-11-17T21:00:00Z',
    invalidatedAt: '2026-11-19T14:00:00Z',
    invalidatedReason: 'projected_matchup_changed',
  },
  {
    id: 'k06',
    playerId: 'kane',
    gameId: '2026:POST:SB',
    teamId: 'LAC',
    createdAt: '2026-11-17T21:00:00Z',
    invalidatedAt: '2026-11-19T14:00:00Z',
    invalidatedReason: 'projected_matchup_changed',
  },

  // ======================= ALE =======================
  {
    id: 'a01',
    playerId: 'ale',
    gameId: '2026:BUF:KC',
    teamId: 'KC',
    createdAt: '2026-11-18T15:00:00Z',
    invalidatedAt: null,
    invalidatedReason: null,
  },
  {
    id: 'a02',
    playerId: 'ale',
    gameId: '2026:DAL:PHI',
    teamId: 'PHI',
    createdAt: '2026-11-18T15:00:00Z',
    invalidatedAt: null,
    invalidatedReason: null,
  },
  {
    id: 'a03',
    playerId: 'ale',
    gameId: '2026:DET:CHI',
    teamId: 'DET',
    createdAt: '2026-11-18T15:00:00Z',
    invalidatedAt: null,
    invalidatedReason: null,
  },
  {
    id: 'a04',
    playerId: 'ale',
    gameId: '2026:POST:AFC:CONF',
    teamId: 'BUF',
    createdAt: '2026-11-18T15:10:00Z',
    invalidatedAt: null,
    invalidatedReason: null,
  },
  {
    id: 'a05',
    playerId: 'ale',
    gameId: '2026:POST:NFC:CONF',
    teamId: 'PHI',
    createdAt: '2026-11-18T15:10:00Z',
    invalidatedAt: null,
    invalidatedReason: null,
  },
  {
    id: 'a06',
    playerId: 'ale',
    gameId: '2026:POST:SB',
    teamId: 'PHI',
    createdAt: '2026-11-18T15:10:00Z',
    invalidatedAt: null,
    invalidatedReason: null,
  },
]

// ---------------------------------------------------------------------------
// Deterministic timestamp grouping engine (per #6 and #18)
// ---------------------------------------------------------------------------

export type GroupItem = {
  gameId: string
  game: GameMeta
  oldPick: PickRevision | null
  newPick: PickRevision | null
  reason: InvalidatedReason | null
  /** True if this game currently has no Current Pick (Absent until re-picked). */
  currentlyAbsent: boolean
  /** Total revision count for this player+game across the whole season. */
  gameChainLength: number
}

export type DerivedRevisionGroup = {
  id: string // `${playerId}:${timestamp}:${sectionKey}` or unified cascade
  playerId: PlayerId
  timestamp: string
  label: RevisionGroupLabel
  primarySection: SectionKey
  sectionsTouched: SectionKey[]
  isCascade: boolean
  items: GroupItem[]
}

export type GameRevisionChain = {
  gameId: string
  game: GameMeta
  revisions: PickRevision[] // oldest -> newest
  currentPick: PickRevision | null
  isAbsentAfterInvalidation: boolean
}

export function deriveGameChains(
  revisions: PickRevision[],
  playerId: PlayerId,
): Map<string, GameRevisionChain> {
  const byGame = new Map<string, PickRevision[]>()
  for (const rev of revisions) {
    if (rev.playerId !== playerId) continue
    const list = byGame.get(rev.gameId) ?? []
    list.push(rev)
    byGame.set(rev.gameId, list)
  }

  const chains = new Map<string, GameRevisionChain>()
  for (const [gameId, list] of byGame.entries()) {
    const sorted = [...list].sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    const currentPick = sorted.find((r) => r.invalidatedAt === null) ?? null
    const game = GAMES[gameId]
    if (!game) continue
    chains.set(gameId, {
      gameId,
      game,
      revisions: sorted,
      currentPick,
      isAbsentAfterInvalidation: currentPick === null && sorted.length > 0,
    })
  }
  return chains
}

/**
 * Derives logical revision groups strictly from shared `createdAt` / `invalidatedAt`
 * timestamps for one Player — zero change-set ids.
 *
 * - A replacement pairs old (`invalidatedAt === ts`) and new (`createdAt === ts`) on the same `gameId`.
 * - A creations-only timestamp produces `Initial Picks` (or re-picks after a prior invalidation).
 * - An invalidations-only timestamp with `projected_matchup_changed` collapses into one `Matchup changed`
 *   group even when it cascades across multiple postseason rounds!
 */
export function deriveRevisionGroups(
  revisions: PickRevision[],
  playerId: PlayerId,
): DerivedRevisionGroup[] {
  const playerRevs = revisions.filter((r) => r.playerId === playerId)
  const chains = deriveGameChains(revisions, playerId)

  // Collect every distinct event timestamp for this Player
  const timestamps = new Set<string>()
  for (const r of playerRevs) {
    timestamps.add(r.createdAt)
    if (r.invalidatedAt) timestamps.add(r.invalidatedAt)
  }

  const groups: DerivedRevisionGroup[] = []

  for (const ts of [...timestamps].sort((a, b) => b.localeCompare(a))) {
    const createdAtTs = playerRevs.filter((r) => r.createdAt === ts)
    const invalidatedAtTs = playerRevs.filter((r) => r.invalidatedAt === ts)

    const createdByGame = new Map(createdAtTs.map((r) => [r.gameId, r]))
    const invalidatedByGame = new Map(invalidatedAtTs.map((r) => [r.gameId, r]))

    const gameIds = new Set([...createdByGame.keys(), ...invalidatedByGame.keys()])
    const rawItems: GroupItem[] = []

    for (const gameId of gameIds) {
      const game = GAMES[gameId]
      if (!game) continue
      const oldPick = invalidatedByGame.get(gameId) ?? null
      const newPick = createdByGame.get(gameId) ?? null
      const chain = chains.get(gameId)
      rawItems.push({
        gameId,
        game,
        oldPick,
        newPick,
        reason: oldPick?.invalidatedReason ?? null,
        currentlyAbsent: chain ? chain.currentPick === null : false,
        gameChainLength: chain ? chain.revisions.length : 1,
      })
    }

    if (rawItems.length === 0) continue

    // Determine render-time display label
    const hasAdmin = rawItems.some((i) => i.reason === 'administrator_changed_pick')
    const hasCascade = rawItems.some((i) => i.reason === 'projected_matchup_changed')
    const hasPlayerChange = rawItems.some((i) => i.reason === 'player_changed_pick')

    let label: RevisionGroupLabel = 'Initial Picks'
    if (hasAdmin) label = 'Administrator replaced'
    else if (hasCascade) label = 'Matchup changed'
    else if (hasPlayerChange) label = 'Pick changed'

    // If this is a cascading postseason invalidation (one timestamp touching multiple rounds),
    // keep it collapsed as ONE group! For an initial Bracket fill spanning multiple rounds at one
    // timestamp, split per round so each postseason round section shows its own Initial Picks cleanly.
    if (label === 'Matchup changed') {
      const sortedItems = [...rawItems].sort(
        (a, b) => SECTION_MAP[a.game.section].order - SECTION_MAP[b.game.section].order,
      )
      const sectionsTouched = [...new Set(sortedItems.map((i) => i.game.section))]
      groups.push({
        id: `${playerId}:${ts}:cascade`,
        playerId,
        timestamp: ts,
        label,
        primarySection: sectionsTouched[0],
        sectionsTouched,
        isCascade: sortedItems.length > 1,
        items: sortedItems,
      })
    } else {
      // Bucket by section so each Week / Round section has its own clean group
      const bySection = new Map<SectionKey, GroupItem[]>()
      for (const item of rawItems) {
        const list = bySection.get(item.game.section) ?? []
        list.push(item)
        bySection.set(item.game.section, list)
      }
      for (const [section, items] of bySection.entries()) {
        groups.push({
          id: `${playerId}:${ts}:${section}`,
          playerId,
          timestamp: ts,
          label,
          primarySection: section,
          sectionsTouched: [section],
          isCascade: false,
          items,
        })
      }
    }
  }

  return groups
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

export function formatShortTimestamp(iso: string): string {
  // Deterministic ET formatter (no ICU narrow-space divergence between Bun SSR and Chromium)
  const parts = new Intl.DateTimeFormat('en-US', {
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
    timeZone: 'America/New_York',
  }).formatToParts(new Date(iso))
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? ''
  const month = MONTHS[Number(get('month')) - 1] ?? ''
  return `${month} ${get('day')}, ${get('hour')}:${get('minute')} ${get('dayPeriod')}`
}
