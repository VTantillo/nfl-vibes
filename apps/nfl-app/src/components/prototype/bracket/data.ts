// PROTOTYPE (throwaway) — in-memory fixtures for the Bracket comparison UX.
// Three variants on /prototype/bracket-compare answer "how should a Player
// compare their Bracket and Pick History with their friends' Brackets?"
// (issue #19). No backend, no persistence: three authored scenes model the
// postseason lifecycle as locked by "Resolve the playoff bracket lifecycle"
// (#6) — fixed structural Game slots, per-Player Projected Matchups, actual
// Teams progressively replacing projections, retained Pick revisions with
// structured invalidation reasons, and 1 / 0 / Absent Grades on read.
//
// The 13 postseason slots use the structural natural keys from #6, shortened
// for display: full keys look like 2026:POST:AFC:WC:2-7.

export type VariantKey = 'A' | 'B' | 'C'

export type Viewport = 'phone' | 'desk'

// Every variant renders the same fixture state; they disagree about layout.
export type VariantProps = {
  scene: Scene
  viewer: PlayerId
  viewport: Viewport
}

export type SceneKey = 'picking' | 'fieldset' | 'done'

export type Round = 'WC' | 'DIV' | 'CONF' | 'SB'

export type Side = string | undefined // undefined = TBD

export type Reason =
  | 'player_changed_pick'
  | 'projected_matchup_changed'
  | 'administrator_changed_pick'

export type Revision = {
  team: string // team abbr
  at: string // fake revision-group timestamp
  out?: { reason: Reason; at: string } // present = invalidated
}

export type Team = { abbr: string; name: string; conf: 'AFC' | 'NFC'; color: string }

export const TEAMS: Record<string, Team> = {
  KC: { abbr: 'KC', name: 'Kansas City Chiefs', conf: 'AFC', color: '#C8102E' },
  BUF: { abbr: 'BUF', name: 'Buffalo Bills', conf: 'AFC', color: '#1D4ED8' },
  BAL: { abbr: 'BAL', name: 'Baltimore Ravens', conf: 'AFC', color: '#312E81' },
  HOU: { abbr: 'HOU', name: 'Houston Texans', conf: 'AFC', color: '#334155' },
  LAC: { abbr: 'LAC', name: 'Los Angeles Chargers', conf: 'AFC', color: '#38BDF8' },
  DEN: { abbr: 'DEN', name: 'Denver Broncos', conf: 'AFC', color: '#F97316' },
  MIA: { abbr: 'MIA', name: 'Miami Dolphins', conf: 'AFC', color: '#14B8A6' },
  DET: { abbr: 'DET', name: 'Detroit Lions', conf: 'NFC', color: '#60A5FA' },
  PHI: { abbr: 'PHI', name: 'Philadelphia Eagles', conf: 'NFC', color: '#047857' },
  TB: { abbr: 'TB', name: 'Tampa Bay Buccaneers', conf: 'NFC', color: '#B91C1C' },
  ATL: { abbr: 'ATL', name: 'Atlanta Falcons', conf: 'NFC', color: '#8A1538' },
  GB: { abbr: 'GB', name: 'Green Bay Packers', conf: 'NFC', color: '#166534' },
  WSH: { abbr: 'WSH', name: 'Washington', conf: 'NFC', color: '#7F1D1D' }, // canonical abbr per results-sync decision (#9)
  SEA: { abbr: 'SEA', name: 'Seattle Seahawks', conf: 'NFC', color: '#0D9488' },
}

export type SlotId = string

export type Slot = {
  id: SlotId
  conf: 'AFC' | 'NFC' | 'NFL'
  round: Round
  label: string // structural label, never team-based
  short: string
  key: string // full natural key, shown as the "fixed slot" proof
}

export const SLOTS: Slot[] = [
  {
    id: 'AFC:WC:2-7',
    conf: 'AFC',
    round: 'WC',
    label: 'AFC · Wild Card · 2 vs 7',
    short: '2v7',
    key: '2026:POST:AFC:WC:2-7',
  },
  {
    id: 'AFC:WC:3-6',
    conf: 'AFC',
    round: 'WC',
    label: 'AFC · Wild Card · 3 vs 6',
    short: '3v6',
    key: '2026:POST:AFC:WC:3-6',
  },
  {
    id: 'AFC:WC:4-5',
    conf: 'AFC',
    round: 'WC',
    label: 'AFC · Wild Card · 4 vs 5',
    short: '4v5',
    key: '2026:POST:AFC:WC:4-5',
  },
  {
    id: 'NFC:WC:2-7',
    conf: 'NFC',
    round: 'WC',
    label: 'NFC · Wild Card · 2 vs 7',
    short: '2v7',
    key: '2026:POST:NFC:WC:2-7',
  },
  {
    id: 'NFC:WC:3-6',
    conf: 'NFC',
    round: 'WC',
    label: 'NFC · Wild Card · 3 vs 6',
    short: '3v6',
    key: '2026:POST:NFC:WC:3-6',
  },
  {
    id: 'NFC:WC:4-5',
    conf: 'NFC',
    round: 'WC',
    label: 'NFC · Wild Card · 4 vs 5',
    short: '4v5',
    key: '2026:POST:NFC:WC:4-5',
  },
  {
    id: 'AFC:DIV:1',
    conf: 'AFC',
    round: 'DIV',
    label: 'AFC · Divisional · No. 1 seed',
    short: 'DIV 1',
    key: '2026:POST:AFC:DIV:1',
  },
  {
    id: 'AFC:DIV:2',
    conf: 'AFC',
    round: 'DIV',
    label: 'AFC · Divisional · other',
    short: 'DIV 2',
    key: '2026:POST:AFC:DIV:2',
  },
  {
    id: 'NFC:DIV:1',
    conf: 'NFC',
    round: 'DIV',
    label: 'NFC · Divisional · No. 1 seed',
    short: 'DIV 1',
    key: '2026:POST:NFC:DIV:1',
  },
  {
    id: 'NFC:DIV:2',
    conf: 'NFC',
    round: 'DIV',
    label: 'NFC · Divisional · other',
    short: 'DIV 2',
    key: '2026:POST:NFC:DIV:2',
  },
  {
    id: 'AFC:CONF',
    conf: 'AFC',
    round: 'CONF',
    label: 'AFC Championship',
    short: 'CONF',
    key: '2026:POST:AFC:CONF',
  },
  {
    id: 'NFC:CONF',
    conf: 'NFC',
    round: 'CONF',
    label: 'NFC Championship',
    short: 'CONF',
    key: '2026:POST:NFC:CONF',
  },
  { id: 'SB', conf: 'NFL', round: 'SB', label: 'Super Bowl', short: 'SB', key: '2026:POST:SB' },
]

export const ROUND_LABELS: Record<Round, string> = {
  WC: 'Wild Card',
  DIV: 'Divisional',
  CONF: 'Conference',
  SB: 'Super Bowl',
}

export type PlayerId = string

export type Player = {
  id: PlayerId
  name: string
  blurb: string
}

// Display order per the backfill decision (#8).
export const PLAYERS: Player[] = [
  { id: 'vic', name: 'Vic', blurb: 'chalk-leaner, full Bracket, one flip' },
  { id: 'jesse', name: 'Jesse', blurb: 'wild field, scramble at the Lock' },
  { id: 'hector', name: 'Hector', blurb: 'one Matchup-change re-pick, one blank' },
  { id: 'kane', name: 'Kane', blurb: 'Wild Cards only, blind Super Bowl' },
  { id: 'ale', name: 'Ale', blurb: 'spotty, one admin-entered Pick' },
]

export type ActualGame = {
  home?: string
  away?: string
  winner?: string
  score?: string
}

export type Scene = {
  key: SceneKey
  label: string
  blurb: string
  lockNote: string
  // actual participants / results, per slot (progressive replacement)
  actual: Partial<Record<SlotId, ActualGame>>
  // each Player's Projected Matchup sides, per slot (before actuals arrive).
  // undefined side = TBD (missing prerequisite Pick, no winner invented).
  projected: Partial<Record<PlayerId, Partial<Record<SlotId, [Side, Side]>>>>
  // each Player's full Pick revision list per slot; at most one Current.
  picks: Record<PlayerId, Record<SlotId, Revision[]>>
}

const rev = (team: string, at: string, out?: { reason: Reason; at: string }): Revision => ({
  team,
  at,
  ...(out ? { out } : {}),
})

// ---------------------------------------------------------------------------
// Scene 1 — mid-December, Week 15. No postseason actuals exist anywhere, so
// every Player's Wild Card slots are seeded from their OWN Playoff Projection
// (their fields genuinely differ), and their earlier-round Picks advance Teams
// into their own later-round Projected Matchups.
// ---------------------------------------------------------------------------

const picking: Scene = {
  key: 'picking',
  label: 'Picking week',
  blurb: 'Week 15 · mid-December — Brackets live against each Player\u2019s own Playoff Projection',
  lockNote: 'Bracket Lock Sat, Jan 9 · 4:30 PM ET — re-pick as Projections move',
  actual: {},
  projected: {
    vic: {
      'AFC:WC:2-7': ['BUF', 'MIA'],
      'AFC:WC:3-6': ['BAL', 'DEN'],
      'AFC:WC:4-5': ['HOU', 'LAC'],
      'NFC:WC:2-7': ['PHI', 'SEA'],
      'NFC:WC:3-6': ['TB', 'WSH'],
      'NFC:WC:4-5': ['ATL', 'GB'],
      'AFC:DIV:1': ['KC', 'HOU'],
      'AFC:DIV:2': ['BUF', 'BAL'],
      'NFC:DIV:1': ['DET', 'GB'],
      'NFC:DIV:2': ['PHI', 'TB'],
      'AFC:CONF': ['KC', 'BUF'],
      'NFC:CONF': ['DET', 'PHI'],
      SB: ['BUF', 'DET'],
    },
    jesse: {
      'AFC:WC:2-7': ['KC', 'MIA'], // Jesse's field: KC is his 2 seed
      'AFC:WC:3-6': ['BUF', 'HOU'],
      'AFC:WC:4-5': ['LAC', 'DEN'],
      'NFC:WC:2-7': ['DET', 'WSH'],
      'NFC:WC:3-6': ['GB', 'ATL'],
      'NFC:WC:4-5': ['TB', 'SEA'],
      'AFC:DIV:1': ['BAL', 'DEN'],
      'AFC:DIV:2': ['KC', 'BUF'],
      'NFC:DIV:1': ['PHI', 'SEA'],
      'NFC:DIV:2': ['DET', 'GB'],
      'AFC:CONF': ['BAL', 'KC'],
      'NFC:CONF': ['PHI', 'GB'],
      SB: ['KC', 'PHI'],
    },
    hector: {
      'AFC:WC:2-7': ['BUF', 'MIA'],
      'AFC:WC:3-6': ['BAL', 'DEN'],
      'AFC:WC:4-5': ['HOU', 'LAC'],
      'NFC:WC:2-7': ['PHI', 'SEA'],
      'NFC:WC:3-6': ['TB', 'WSH'],
      'NFC:WC:4-5': ['ATL', 'GB'],
      'AFC:DIV:1': ['KC', 'LAC'], // his LAC upset changes his Divisional
      'AFC:DIV:2': ['BUF', 'BAL'],
      'NFC:DIV:1': ['DET', 'SEA'], // his SEA upset at the 2 seed
      'NFC:DIV:2': ['TB', 'GB'],
      'AFC:CONF': ['KC', 'BUF'],
      'NFC:CONF': ['DET', 'TB'],
      SB: ['KC', 'DET'],
    },
    kane: {
      'AFC:WC:2-7': ['BUF', 'MIA'],
      'AFC:WC:3-6': ['BAL', 'DEN'],
      'AFC:WC:4-5': ['HOU', 'LAC'],
      'NFC:WC:2-7': ['PHI', 'SEA'],
      'NFC:WC:3-6': ['TB', 'WSH'],
      'NFC:WC:4-5': ['ATL', 'GB'],
      'AFC:DIV:1': ['KC', 'LAC'],
      'AFC:DIV:2': ['BUF', 'BAL'],
      'NFC:DIV:1': ['DET', 'WSH'], // his WSH upset at the 6 seed
      'NFC:DIV:2': ['PHI', 'GB'],
      'AFC:CONF': [undefined, undefined], // no Divisional Picks: TBD
      'NFC:CONF': [undefined, undefined],
      SB: [undefined, undefined], // …yet he picked the Super Bowl anyway
    },
    ale: {
      'AFC:WC:2-7': ['BUF', 'MIA'],
      'AFC:WC:3-6': ['BAL', 'DEN'],
      'AFC:WC:4-5': ['HOU', 'LAC'],
      'NFC:WC:2-7': ['PHI', 'SEA'],
      'NFC:WC:3-6': ['TB', 'WSH'],
      'NFC:WC:4-5': ['ATL', 'GB'],
      'AFC:DIV:1': ['KC', 'MIA'], // her MIA upset reaches the Divisional
      'AFC:DIV:2': [undefined, undefined], // blank 3-6 leaves this TBD
      'NFC:DIV:1': ['DET', 'GB'],
      'NFC:DIV:2': ['PHI', 'TB'],
      'AFC:CONF': [undefined, undefined],
      'NFC:CONF': ['DET', 'PHI'],
      SB: [undefined, 'PHI'],
    },
  },
  picks: {
    // Vic: full Bracket, chalk field, one mid-season flip on the AFC title.
    vic: {
      'AFC:WC:2-7': [rev('BUF', 'Dec 8')],
      'AFC:WC:3-6': [rev('BAL', 'Dec 8')],
      'AFC:WC:4-5': [rev('HOU', 'Dec 8')],
      'NFC:WC:2-7': [rev('PHI', 'Dec 8')],
      'NFC:WC:3-6': [rev('TB', 'Dec 8')],
      'NFC:WC:4-5': [rev('GB', 'Dec 8')],
      'AFC:DIV:1': [rev('KC', 'Dec 9')],
      'AFC:DIV:2': [rev('BUF', 'Dec 9')],
      'NFC:DIV:1': [rev('DET', 'Dec 9')],
      'NFC:DIV:2': [rev('PHI', 'Dec 9')],
      'AFC:CONF': [
        rev('KC', 'Dec 12', { reason: 'player_changed_pick', at: 'Dec 12' }),
        rev('BUF', 'Dec 12'),
      ],
      'NFC:CONF': [rev('DET', 'Dec 9')],
      SB: [rev('DET', 'Dec 10')],
    },
    // Jesse: full Bracket on a genuinely different field; one replacement.
    jesse: {
      'AFC:WC:2-7': [rev('KC', 'Dec 8')],
      'AFC:WC:3-6': [rev('BUF', 'Dec 8')],
      'AFC:WC:4-5': [
        rev('LAC', 'Dec 8', { reason: 'player_changed_pick', at: 'Dec 10' }),
        rev('DEN', 'Dec 10'),
      ],
      'NFC:WC:2-7': [rev('DET', 'Dec 8')],
      'NFC:WC:3-6': [rev('GB', 'Dec 8')],
      'NFC:WC:4-5': [rev('SEA', 'Dec 8')],
      'AFC:DIV:1': [rev('BAL', 'Dec 9')],
      'AFC:DIV:2': [rev('KC', 'Dec 9')],
      'NFC:DIV:1': [rev('PHI', 'Dec 9')],
      'NFC:DIV:2': [rev('DET', 'Dec 9')],
      'AFC:CONF': [rev('KC', 'Dec 9')],
      'NFC:CONF': [rev('PHI', 'Dec 9')],
      SB: [rev('PHI', 'Dec 10')],
    },
    // Hector: chalk field, one Matchup-change invalidation he already re-picked
    // (his Week 15 regular Pick flipped the AFC West), one permanent blank.
    hector: {
      'AFC:WC:2-7': [rev('BUF', 'Dec 8')],
      'AFC:WC:3-6': [rev('BAL', 'Dec 8')],
      'AFC:WC:4-5': [rev('LAC', 'Dec 8')],
      'NFC:WC:2-7': [rev('SEA', 'Dec 8')],
      'NFC:WC:3-6': [rev('TB', 'Dec 8')],
      'NFC:WC:4-5': [rev('GB', 'Dec 8')],
      'AFC:DIV:1': [
        rev('DEN', 'Dec 9', { reason: 'projected_matchup_changed', at: 'Dec 13' }),
        rev('KC', 'Dec 14'),
      ],
      'AFC:DIV:2': [rev('BUF', 'Dec 9')],
      'NFC:DIV:1': [rev('DET', 'Dec 9')],
      'NFC:DIV:2': [rev('TB', 'Dec 9')],
      'AFC:CONF': [rev('KC', 'Dec 9')],
      'NFC:CONF': [], // Absent: never picked
      SB: [rev('KC', 'Dec 10')],
    },
    // Kane: Wild Cards only; later rounds TBD; blind Super Bowl Pick.
    kane: {
      'AFC:WC:2-7': [rev('BUF', 'Dec 8')],
      'AFC:WC:3-6': [rev('BAL', 'Dec 8')],
      'AFC:WC:4-5': [rev('LAC', 'Dec 8')],
      'NFC:WC:2-7': [rev('PHI', 'Dec 8')],
      'NFC:WC:3-6': [rev('WSH', 'Dec 8')],
      'NFC:WC:4-5': [rev('GB', 'Dec 8')],
      'AFC:DIV:1': [],
      'AFC:DIV:2': [],
      'NFC:DIV:1': [],
      'NFC:DIV:2': [],
      'AFC:CONF': [],
      'NFC:CONF': [],
      SB: [rev('DET', 'Dec 10')], // picked the champion without the path
    },
    // Ale: one Administrator-entered Pick in her History (SEA → TB).
    ale: {
      'AFC:WC:2-7': [rev('MIA', 'Dec 8')],
      'AFC:WC:3-6': [], // Absent
      'AFC:WC:4-5': [rev('LAC', 'Dec 8')],
      'NFC:WC:2-7': [rev('PHI', 'Dec 8')],
      'NFC:WC:3-6': [
        rev('SEA', 'Dec 8', { reason: 'administrator_changed_pick', at: 'Dec 11' }),
        rev('TB', 'Dec 11'),
      ],
      'NFC:WC:4-5': [rev('GB', 'Dec 8')],
      'AFC:DIV:1': [rev('KC', 'Dec 9')],
      'AFC:DIV:2': [],
      'NFC:DIV:1': [rev('DET', 'Dec 9')],
      'NFC:DIV:2': [rev('PHI', 'Dec 9')],
      'AFC:CONF': [],
      'NFC:CONF': [rev('PHI', 'Dec 9')],
      SB: [],
    },
  },
}

// ---------------------------------------------------------------------------
// Scene 2 — the field is set. Regular season over, three days to the Bracket
// Lock. Every Player's Playoff Projection converges on the actual field, so
// the six Wild Card slots now show actual Teams for everyone; Divisional
// slots are half-actual (the known hosts); Jesse's wild old field collapsed
// into Matchup-change invalidations — the "pick again" scramble.
// ---------------------------------------------------------------------------

const fieldset: Scene = {
  key: 'fieldset',
  label: 'Field is set',
  blurb: 'Regular season over · 3 days to the Bracket Lock',
  lockNote: 'Wild Card Saturday 4:30 PM ET — fix your Bracket before kickoff',
  actual: {
    'AFC:WC:2-7': { home: 'BUF', away: 'MIA' },
    'AFC:WC:3-6': { home: 'BAL', away: 'DEN' },
    'AFC:WC:4-5': { home: 'HOU', away: 'LAC' },
    'NFC:WC:2-7': { home: 'PHI', away: 'SEA' },
    'NFC:WC:3-6': { home: 'TB', away: 'WSH' },
    'NFC:WC:4-5': { home: 'ATL', away: 'GB' },
    'AFC:DIV:1': { home: 'KC' }, // host known; opponent still projected
    'NFC:DIV:1': { home: 'DET' },
  },
  projected: {
    vic: {
      'AFC:DIV:1': ['KC', 'HOU'],
      'AFC:DIV:2': ['BUF', 'BAL'],
      'NFC:DIV:1': ['DET', 'GB'],
      'NFC:DIV:2': ['PHI', 'TB'],
      'AFC:CONF': ['KC', 'BUF'],
      'NFC:CONF': ['DET', 'PHI'],
      SB: ['BUF', 'DET'],
    },
    jesse: {
      'AFC:DIV:1': ['KC', undefined], // 3-6 and 4-5 still blank: TBD
      'AFC:DIV:2': [undefined, undefined],
      'NFC:DIV:1': ['DET', undefined], // his 2-7 re-pick never came
      'NFC:DIV:2': [undefined, 'TB'],
      'AFC:CONF': [undefined, undefined],
      'NFC:CONF': ['PHI', 'DET'],
      SB: [undefined, 'DET'],
    },
    hector: {
      'AFC:DIV:1': ['KC', 'LAC'],
      'AFC:DIV:2': ['BUF', 'BAL'],
      'NFC:DIV:1': ['DET', 'SEA'],
      'NFC:DIV:2': ['TB', 'GB'],
      'AFC:CONF': ['KC', 'BUF'],
      'NFC:CONF': ['DET', 'TB'],
      SB: ['KC', 'DET'],
    },
    kane: {
      'AFC:DIV:1': ['KC', 'LAC'],
      'AFC:DIV:2': ['BUF', 'BAL'],
      'NFC:DIV:1': ['DET', 'WSH'],
      'NFC:DIV:2': ['PHI', 'GB'],
      'AFC:CONF': [undefined, undefined], // still no Divisional Picks
      'NFC:CONF': [undefined, undefined],
      SB: [undefined, undefined], // his blind DET Pick still stands
    },
    ale: {
      'AFC:DIV:1': ['KC', 'MIA'],
      'AFC:DIV:2': [undefined, undefined], // 3-6 blank leaves this TBD
      'NFC:DIV:1': ['DET', 'GB'],
      'NFC:DIV:2': ['PHI', 'TB'],
      'AFC:CONF': [undefined, undefined],
      'NFC:CONF': ['DET', 'PHI'],
      SB: [undefined, 'PHI'],
    },
  },
  picks: {
    // Vic's chalk field happened to match the actual one: zero invalidations.
    vic: picking.picks.vic,
    // Jesse's field was nowhere near the real one: every AFC slot and his
    // Super Bowl Pick invalidated on Jan 3; he has re-picked only one.
    jesse: {
      'AFC:WC:2-7': [
        rev('KC', 'Dec 8', { reason: 'projected_matchup_changed', at: 'Jan 3' }),
        rev('BUF', 'Jan 4'),
      ],
      'AFC:WC:3-6': [rev('BUF', 'Dec 8', { reason: 'projected_matchup_changed', at: 'Jan 3' })],
      'AFC:WC:4-5': [rev('DEN', 'Dec 10', { reason: 'projected_matchup_changed', at: 'Jan 3' })],
      'NFC:WC:2-7': [rev('DET', 'Dec 8', { reason: 'projected_matchup_changed', at: 'Jan 3' })],
      'NFC:WC:3-6': [rev('GB', 'Dec 8')], // his 3-6 happened to match: survived
      'NFC:WC:4-5': [
        rev('SEA', 'Dec 8', { reason: 'projected_matchup_changed', at: 'Jan 3' }),
        rev('GB', 'Jan 4'),
      ],
      'AFC:DIV:1': [rev('BAL', 'Dec 9', { reason: 'projected_matchup_changed', at: 'Jan 3' })],
      'AFC:DIV:2': [rev('KC', 'Dec 9', { reason: 'projected_matchup_changed', at: 'Jan 3' })],
      'NFC:DIV:1': [rev('PHI', 'Dec 9')], // survived: PHI hosts his projected
      'NFC:DIV:2': [rev('DET', 'Dec 9')], // survived
      'AFC:CONF': [rev('KC', 'Dec 9', { reason: 'projected_matchup_changed', at: 'Jan 3' })],
      'NFC:CONF': [rev('DET', 'Dec 9')], // survived
      SB: [rev('PHI', 'Dec 10', { reason: 'projected_matchup_changed', at: 'Jan 3' })],
    },
    hector: picking.picks.hector,
    kane: picking.picks.kane,
    ale: picking.picks.ale,
  },
}

// ---------------------------------------------------------------------------
// Scene 3 — the postseason is over. Every slot actual and graded; Picks froze
// at the Bracket Lock. Actual results include one Wild Card sweep of upsets
// (LAC over HOU) and a Bills Super Bowl. Jesse scrambled his re-picks in on
// Jan 5 but left NFC 2-7 blank forever.
// ---------------------------------------------------------------------------

const done: Scene = {
  key: 'done',
  label: 'Postseason done',
  blurb: 'Super Bowl final — every slot graded, Brackets frozen at the Lock',
  lockNote: 'BUF won the Super Bowl 31–27 · Records final',
  actual: {
    'AFC:WC:2-7': { home: 'BUF', away: 'MIA', winner: 'BUF', score: '24–20' },
    'AFC:WC:3-6': { home: 'BAL', away: 'DEN', winner: 'BAL', score: '17–10' },
    'AFC:WC:4-5': { home: 'HOU', away: 'LAC', winner: 'LAC', score: '20–27' },
    'NFC:WC:2-7': { home: 'PHI', away: 'SEA', winner: 'PHI', score: '31–16' },
    'NFC:WC:3-6': { home: 'TB', away: 'WSH', winner: 'TB', score: '23–21' },
    'NFC:WC:4-5': { home: 'ATL', away: 'GB', winner: 'GB', score: '27–30' },
    'AFC:DIV:1': { home: 'KC', away: 'LAC', winner: 'LAC', score: '23–26' },
    'AFC:DIV:2': { home: 'BUF', away: 'BAL', winner: 'BUF', score: '28–25' },
    'NFC:DIV:1': { home: 'DET', away: 'GB', winner: 'DET', score: '35–20' },
    'NFC:DIV:2': { home: 'PHI', away: 'TB', winner: 'PHI', score: '19–16' },
    'AFC:CONF': { home: 'LAC', away: 'BUF', winner: 'BUF', score: '21–30' },
    'NFC:CONF': { home: 'DET', away: 'PHI', winner: 'DET', score: '27–24' },
    SB: { home: 'BUF', away: 'DET', winner: 'BUF', score: '31–27' },
  },
  projected: {},
  picks: {
    vic: picking.picks.vic, // his chalk Bracket froze as-is: 10-3-0
    // Jesse re-picked everything he owed on Jan 5, except NFC 2-7.
    jesse: {
      'AFC:WC:2-7': [
        rev('KC', 'Dec 8', { reason: 'projected_matchup_changed', at: 'Jan 3' }),
        rev('BUF', 'Jan 4'),
      ],
      'AFC:WC:3-6': [
        rev('BUF', 'Dec 8', { reason: 'projected_matchup_changed', at: 'Jan 3' }),
        rev('BAL', 'Jan 5'),
      ],
      'AFC:WC:4-5': [
        rev('DEN', 'Dec 10', { reason: 'projected_matchup_changed', at: 'Jan 3' }),
        rev('HOU', 'Jan 5'),
      ],
      'NFC:WC:2-7': [rev('DET', 'Dec 8', { reason: 'projected_matchup_changed', at: 'Jan 3' })], // never re-picked: Absent
      'NFC:WC:3-6': [rev('GB', 'Dec 8')],
      'NFC:WC:4-5': [
        rev('SEA', 'Dec 8', { reason: 'projected_matchup_changed', at: 'Jan 3' }),
        rev('GB', 'Jan 4'),
      ],
      'AFC:DIV:1': [
        rev('BAL', 'Dec 9', { reason: 'projected_matchup_changed', at: 'Jan 3' }),
        rev('KC', 'Jan 5'),
      ],
      'AFC:DIV:2': [
        rev('KC', 'Dec 9', { reason: 'projected_matchup_changed', at: 'Jan 3' }),
        rev('BAL', 'Jan 5'),
      ],
      'NFC:DIV:1': [rev('PHI', 'Dec 9')],
      'NFC:DIV:2': [rev('DET', 'Dec 9')],
      'AFC:CONF': [
        rev('KC', 'Dec 9', { reason: 'projected_matchup_changed', at: 'Jan 3' }),
        rev('BAL', 'Jan 5'),
      ],
      'NFC:CONF': [rev('DET', 'Dec 9')],
      SB: [
        rev('PHI', 'Dec 10', { reason: 'projected_matchup_changed', at: 'Jan 3' }),
        rev('BAL', 'Jan 5'),
      ],
    },
    hector: picking.picks.hector, // 7-5-1
    kane: picking.picks.kane, // 5-2-6
    ale: picking.picks.ale, // 6-3-4
  },
}

export const SCENES: Record<SceneKey, Scene> = { picking, fieldset, done }

// ---------------------------------------------------------------------------
// Derived on read (no grade rows, no current-pick columns — ADR 0002 in
// miniature).
// ---------------------------------------------------------------------------

export function currentOf(revisions: Revision[] | undefined): Revision | undefined {
  return revisions?.find((item) => !item.out)
}

export function matchupOf(scene: Scene, playerId: PlayerId, slotId: SlotId): [Side, Side] {
  const actual = scene.actual[slotId]
  const projected = scene.projected[playerId]?.[slotId]
  return [actual?.home ?? projected?.[0] ?? undefined, actual?.away ?? projected?.[1] ?? undefined]
}

export function slotStatus(
  scene: Scene,
  playerId: PlayerId,
  slotId: SlotId,
): { kind: 'current' | 'absent' | 'needs-repick' } {
  const revisions = scene.picks[playerId]?.[slotId] ?? []
  if (currentOf(revisions)) return { kind: 'current' }
  const last = revisions[revisions.length - 1]
  if (last?.out?.reason === 'projected_matchup_changed' && scene.key !== 'done') {
    return { kind: 'needs-repick' }
  }
  return { kind: 'absent' }
}

export function gradeOf(scene: Scene, playerId: PlayerId, slotId: SlotId): 1 | 0 | null {
  const winner = scene.actual[slotId]?.winner
  if (!winner) return null
  const current = currentOf(scene.picks[playerId]?.[slotId])
  if (!current) return null // Absent Picks are never graded
  return current.team === winner ? 1 : 0
}

export function recordOf(scene: Scene, playerId: PlayerId) {
  let w = 0
  let l = 0
  let a = 0
  for (const slot of SLOTS) {
    const grade = gradeOf(scene, playerId, slot.id)
    if (grade === 1) w += 1
    else if (grade === 0) l += 1
    else a += 1
  }
  return { w, l, a, pts: w }
}

// Display labels fixed by the Pick History decision (#18), plus the pencil
// convention for Administrator replacements (#14).
export function historyLabelOf(revision: Revision): string {
  if (revision.out) {
    if (revision.out.reason === 'player_changed_pick') return 'Pick changed'
    if (revision.out.reason === 'administrator_changed_pick') return 'Administrator replaced'
    return 'Matchup changed'
  }
  return 'Current'
}

export function repickCount(scene: Scene, playerId: PlayerId): number {
  return SLOTS.filter((slot) => slotStatus(scene, playerId, slot.id).kind === 'needs-repick').length
}
