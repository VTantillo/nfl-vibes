// PROTOTYPE (throwaway) — fake in-memory data for /prototype/admin-editor.
// Nothing here touches the db or the real schema; it exists so three UI
// variants of the Administrator surface can be judged side by side.
// Vocabulary follows GLOSSARY.md: League, Player, Pick, Lock, Bracket Lock,
// Game Result, Administrator, Absent Pick. Washington is WSH (ticket 9).
//
// Domain rules this data is faithful to:
// - Picks name a TEAM (the predicted winner), not a side (ADR 0002, glossary).
// - A Pick replaced by the Administrator keeps its prior revision as history
//   (invalidated_reason = administrator_changed_pick, ticket 6/14). A
//   first-entry admin Pick carries NO marker (ADR 0002 rejected `source`).
// - Game Results are league-independent: one result, every League re-grades.
// - An unresulted game is "pending", not absent; a blank pick IS absent.
// - Postseason slots are 13 fixed structural ids; participants are TBD until
//   the actual teams are known (ticket 6). The bracket is locked at the first
//   Wild Card kickoff and never reopens.

// --- Teams -------------------------------------------------------------------

export type Team = { abbr: string; name: string }

export const TEAMS: Record<string, Team> = {
  ARI: { abbr: 'ARI', name: 'Arizona Cardinals' },
  ATL: { abbr: 'ATL', name: 'Atlanta Falcons' },
  BAL: { abbr: 'BAL', name: 'Baltimore Ravens' },
  BUF: { abbr: 'BUF', name: 'Buffalo Bills' },
  CAR: { abbr: 'CAR', name: 'Carolina Panthers' },
  CHI: { abbr: 'CHI', name: 'Chicago Bears' },
  CIN: { abbr: 'CIN', name: 'Cincinnati Bengals' },
  CLE: { abbr: 'CLE', name: 'Cleveland Browns' },
  DAL: { abbr: 'DAL', name: 'Dallas Cowboys' },
  DEN: { abbr: 'DEN', name: 'Denver Broncos' },
  DET: { abbr: 'DET', name: 'Detroit Lions' },
  GB: { abbr: 'GB', name: 'Green Bay Packers' },
  HOU: { abbr: 'HOU', name: 'Houston Texans' },
  IND: { abbr: 'IND', name: 'Indianapolis Colts' },
  JAX: { abbr: 'JAX', name: 'Jacksonville Jaguars' },
  KC: { abbr: 'KC', name: 'Kansas City Chiefs' },
  LAC: { abbr: 'LAC', name: 'LA Chargers' },
  LAR: { abbr: 'LAR', name: 'LA Rams' },
  LV: { abbr: 'LV', name: 'Las Vegas Raiders' },
  MIA: { abbr: 'MIA', name: 'Miami Dolphins' },
  MIN: { abbr: 'MIN', name: 'Minnesota Vikings' },
  NE: { abbr: 'NE', name: 'New England Patriots' },
  NO: { abbr: 'NO', name: 'New Orleans Saints' },
  NYG: { abbr: 'NYG', name: 'NY Giants' },
  NYJ: { abbr: 'NYJ', name: 'NY Jets' },
  PHI: { abbr: 'PHI', name: 'Philadelphia Eagles' },
  PIT: { abbr: 'PIT', name: 'Pittsburgh Steelers' },
  SEA: { abbr: 'SEA', name: 'Seattle Seahawks' },
  SF: { abbr: 'SF', name: 'San Francisco 49ers' },
  TEN: { abbr: 'TEN', name: 'Tennessee Titans' },
  TB: { abbr: 'TB', name: 'Tampa Bay Buccaneers' },
  WSH: { abbr: 'WSH', name: 'Washington Commanders' },
}

export const TBD = 'TBD'

// --- Games -------------------------------------------------------------------

export type Round = 'WC' | 'DIV' | 'CONF' | 'SB'

export type Game = {
  id: string
  week: number // 1-18 regular; 0 for postseason (uses round instead)
  round?: Round
  slot?: string // postseason display label, e.g. "AFC · 2 v 7"
  away: string | null // team abbr; null = TBD (postseason before actual teams)
  home: string | null
  when: string // display-only kickoff
  /** winner team abbr; null = tie; undefined = no result yet */
  result?: { winner: string | null }
  note?: string // demo narration: postponed, unsynced final, etc.
}

const g = (
  id: string,
  week: number,
  away: string,
  home: string,
  when: string,
  winner?: string | null,
  note?: string,
): Game => ({
  id,
  week,
  away,
  home,
  when,
  ...(winner !== undefined ? { result: { winner } } : {}),
  ...(note ? { note } : {}),
})

// Week 10 — graded weeks ago, except one postponed straggler. Cross-Week
// postponement is accepted fog (ticket 9): sync never re-walks a past Week,
// so the Administrator hand-enters this result when the game is finally played.
const WEEK_10: Game[] = [
  g('w10-1', 10, 'BUF', 'NYJ', 'Sun 1:00p', 'BUF'),
  g('w10-2', 10, 'MIA', 'NE', 'Sun 1:00p', 'MIA'),
  g('w10-3', 10, 'PIT', 'CLE', 'Sun 1:00p', 'CLE'),
  g('w10-4', 10, 'KC', 'TEN', 'Sun 1:00p', 'KC'),
  g('w10-5', 10, 'HOU', 'JAX', 'Sun 1:00p', 'HOU'),
  g('w10-6', 10, 'IND', 'LAC', 'Sun 4:05p', 'LAC'),
  g('w10-7', 10, 'DEN', 'LV', 'Sun 4:05p', 'DEN'),
  g('w10-8', 10, 'DAL', 'NYG', 'Sun 4:25p', 'DAL'),
  g(
    'w10-9',
    10,
    'WSH',
    'CIN',
    'Tue Dec 8 · 7:00p',
    undefined,
    "Postponed — played outside its sync window; hand-enter the final when it's played",
  ),
  g('w10-10', 10, 'GB', 'CHI', 'Sun 1:00p', 'GB'),
  g('w10-11', 10, 'MIN', 'DET', 'Sun 1:00p', 'DET'),
  g('w10-12', 10, 'NO', 'CAR', 'Sun 1:00p', 'NO'),
  g('w10-13', 10, 'SEA', 'SF', 'Sun 4:05p', 'SF'),
  g('w10-14', 10, 'ATL', 'TB', 'Sun 1:00p', 'TB'),
]

// Week 11 — the latest fully graded Week, and the main editing surface.
// The MIN @ ARI result is entered WRONG in this initial data (ARI), so the
// demo can correct it in place and watch Grades re-derive (ADR 0002).
const WEEK_11: Game[] = [
  g('w11-1', 11, 'KC', 'LV', 'Sun 4:25p', 'KC'),
  g('w11-2', 11, 'LAC', 'CLE', 'Sun 1:00p', 'LAC'),
  g('w11-3', 11, 'BUF', 'NYJ', 'Sun 1:00p', 'BUF'),
  g('w11-4', 11, 'MIA', 'NE', 'Sun 1:00p', 'MIA'),
  g('w11-5', 11, 'IND', 'DET', 'Sun 1:00p', 'DET'),
  g('w11-6', 11, 'GB', 'CHI', 'Sun 1:00p', 'GB'),
  g(
    'w11-7',
    11,
    'MIN',
    'ARI',
    'Sun 4:05p',
    'ARI',
    'Entered wrong — correct it in place and watch Grades re-derive',
  ),
  g('w11-8', 11, 'PHI', 'WSH', 'Sun 8:20p', 'PHI'),
  g('w11-9', 11, 'DAL', 'NYG', 'Sun 1:00p', 'DAL'),
  g('w11-10', 11, 'NO', 'CAR', 'Sun 1:00p', 'CAR'),
  g('w11-11', 11, 'TB', 'SF', 'Sun 4:05p', 'SF'),
  g('w11-12', 11, 'SEA', 'LAR', 'Sun 4:05p', 'SEA'),
  g('w11-13', 11, 'DEN', 'HOU', 'Sun 1:00p', 'DEN'),
  g('w11-14', 11, 'TEN', 'JAX', 'Sun 1:00p', 'JAX'),
]

// Week 12 — the current Week, locked at its Thursday 12:30p Thanksgiving
// kickoff (ticket 9's earliest-kickoff amendment). 13 results are synced; the
// Monday game's final is on the source but unsynced, so "Sync now" writes it
// and the Week advances. Ale missed the Lock entirely — 14 Absent Picks.
const WEEK_12: Game[] = [
  g('w12-1', 12, 'CHI', 'DET', 'Thu 12:30p', 'DET'),
  g('w12-2', 12, 'LV', 'DAL', 'Thu 4:30p', 'DAL'),
  g('w12-3', 12, 'PIT', 'BUF', 'Thu 8:15p', 'BUF'),
  g('w12-4', 12, 'ATL', 'CAR', 'Sun 1:00p', 'ATL'),
  g('w12-5', 12, 'BAL', 'CIN', 'Sun 1:00p', 'BAL'),
  g('w12-6', 12, 'HOU', 'TEN', 'Sun 1:00p', 'HOU'),
  g('w12-7', 12, 'JAX', 'IND', 'Sun 1:00p', 'IND'),
  g('w12-8', 12, 'NO', 'TB', 'Sun 1:00p', 'TB'),
  g('w12-9', 12, 'NYG', 'PHI', 'Sun 1:00p', 'PHI'),
  g('w12-10', 12, 'SF', 'SEA', 'Sun 4:05p', 'SEA'),
  g('w12-11', 12, 'KC', 'LAC', 'Sun 4:25p', 'KC'),
  g('w12-12', 12, 'DEN', 'ARI', 'Sun 4:25p', 'DEN'),
  g('w12-13', 12, 'GB', 'MIN', 'Sun 8:20p', 'GB'),
  g(
    'w12-14',
    12,
    'CLE',
    'MIA',
    'Mon 8:15p',
    undefined,
    'Final on the source, unsynced — Sync now, or hand-enter it',
  ),
]

// Week 13 — open for Players (they can edit their own Picks until Thursday
// 1:00 PM ET). The Administrator may write here too: permitted, not the point.
const WEEK_13: Game[] = [
  g('w13-1', 13, 'CLE', 'PIT', 'Thu 8:15p'),
  g('w13-2', 13, 'DEN', 'KC', 'Sun 1:00p'),
  g('w13-3', 13, 'MIA', 'BUF', 'Sun 1:00p'),
  g('w13-4', 13, 'GB', 'MIN', 'Sun 1:00p'),
  g('w13-5', 13, 'DAL', 'PHI', 'Sun 4:05p'),
  g('w13-6', 13, 'ARI', 'SF', 'Sun 4:05p'),
  g('w13-7', 13, 'LAR', 'SEA', 'Sun 4:05p'),
  g('w13-8', 13, 'HOU', 'JAX', 'Sun 1:00p'),
  g('w13-9', 13, 'TEN', 'IND', 'Sun 1:00p'),
  g('w13-10', 13, 'NE', 'NYJ', 'Sun 1:00p'),
  g('w13-11', 13, 'ATL', 'CAR', 'Sun 1:00p'),
  g('w13-12', 13, 'NO', 'TB', 'Sun 1:00p'),
  g('w13-13', 13, 'CIN', 'BAL', 'Sun 8:20p'),
  g('w13-14', 13, 'LV', 'WSH', 'Mon 8:15p'),
]

// The 13 fixed postseason slots (ticket 6), grouped by round. Wild Card is
// played; the GB @ SF final is unsynced, and until it lands, BOTH NFC
// Divisional matchups stay half-TBD. Entering it resolves the cascade.
const POSTSEASON: Game[] = [
  // Wild Card — six slots
  {
    id: '2026:POST:AFC:WC:2-7',
    week: 0,
    round: 'WC',
    slot: 'AFC · 2 v 7',
    away: 'HOU',
    home: 'KC',
    when: 'Sat 4:30p',
    result: { winner: 'KC' },
  },
  {
    id: '2026:POST:AFC:WC:3-6',
    week: 0,
    round: 'WC',
    slot: 'AFC · 3 v 6',
    away: 'LAC',
    home: 'JAX',
    when: 'Sat 8:15p',
    result: { winner: 'JAX' },
  },
  {
    id: '2026:POST:AFC:WC:4-5',
    week: 0,
    round: 'WC',
    slot: 'AFC · 4 v 5',
    away: 'DEN',
    home: 'BAL',
    when: 'Sun 1:00p',
    result: { winner: 'BAL' },
  },
  {
    id: '2026:POST:NFC:WC:2-7',
    week: 0,
    round: 'WC',
    slot: 'NFC · 2 v 7',
    away: 'WAS',
    home: 'DET',
    when: 'Sun 4:30p',
    result: { winner: 'DET' },
  },
  {
    id: '2026:POST:NFC:WC:3-6',
    week: 0,
    round: 'WC',
    slot: 'NFC · 3 v 6',
    away: 'GB',
    home: 'SF',
    when: 'Sun 8:20p',
    note: 'Final on the source, unsynced — entering it resolves both NFC Divisional matchups',
  },
  {
    id: '2026:POST:NFC:WC:4-5',
    week: 0,
    round: 'WC',
    slot: 'NFC · 4 v 5',
    away: 'MIN',
    home: 'TB',
    when: 'Sun 1:00p',
    result: { winner: 'TB' },
  },
  // Divisional — four slots. The No. 1 seed (BUF / PHI) hosts the lowest
  // remaining seed; the other Divisional Game hosts seed 2 (KC / DET).
  {
    id: '2026:POST:AFC:DIV:1',
    week: 0,
    round: 'DIV',
    slot: 'AFC · at No. 1 BUF',
    away: 'BAL',
    home: 'BUF',
    when: 'Sat 4:30p',
  },
  {
    id: '2026:POST:AFC:DIV:2',
    week: 0,
    round: 'DIV',
    slot: 'AFC · at No. 2 KC',
    away: 'JAX',
    home: 'KC',
    when: 'Sun 8:20p',
  },
  {
    id: '2026:POST:NFC:DIV:1',
    week: 0,
    round: 'DIV',
    slot: 'NFC · at No. 1 PHI',
    away: null,
    home: 'PHI',
    when: 'Sun 3:00p',
  },
  {
    id: '2026:POST:NFC:DIV:2',
    week: 0,
    round: 'DIV',
    slot: 'NFC · at No. 2 DET',
    away: null,
    home: 'DET',
    when: 'Sun 6:30p',
  },
  // Conference — two slots
  {
    id: '2026:POST:AFC:CONF',
    week: 0,
    round: 'CONF',
    slot: 'AFC Championship',
    away: null,
    home: null,
    when: 'Sun 3:00p',
  },
  {
    id: '2026:POST:NFC:CONF',
    week: 0,
    round: 'CONF',
    slot: 'NFC Championship',
    away: null,
    home: null,
    when: 'Sun 6:30p',
  },
  // Super Bowl — one slot
  {
    id: '2026:POST:SB',
    week: 0,
    round: 'SB',
    slot: 'Super Bowl',
    away: null,
    home: null,
    when: 'Sun 6:30p',
  },
]

export const GAMES: Game[] = [...WEEK_10, ...WEEK_11, ...WEEK_12, ...WEEK_13, ...POSTSEASON]

export const ROUNDS: { key: Round; label: string; blurb: string }[] = [
  { key: 'WC', label: 'Wild Card', blurb: '6 Games · played' },
  { key: 'DIV', label: 'Divisional', blurb: '4 Games · upcoming weekend' },
  { key: 'CONF', label: 'Conference', blurb: '2 Games · TBD' },
  { key: 'SB', label: 'Super Bowl', blurb: '1 Game · TBD' },
]

// --- Players & Leagues ---------------------------------------------------------

export type Player = { name: string; owner?: boolean }

export type League = {
  id: string
  name: string
  blurb: string
  players: Player[]
}

export const LEAGUES: League[] = [
  {
    id: 'basement',
    name: 'The Basement League',
    blurb: '5 Players · the real league (Backfill Weeks 8-11)',
    players: [
      { name: 'Vic', owner: true },
      { name: 'Jesse' },
      { name: 'Hector' },
      { name: 'Kane' },
      { name: 'Ale' },
    ],
  },
  {
    id: 'fam',
    name: "Fam Pick'em",
    blurb: '4 Players · joined mid-season, Weeks 11-12 only',
    players: [{ name: 'Rosa', owner: true }, { name: 'Ben' }, { name: 'Ivy' }, { name: 'Tom' }],
  },
]

// --- Picks --------------------------------------------------------------------
// One Current Pick per Player per Game. `replaced` holds the prior revision
// when the Administrator (or the Player, pre-Lock) replaced it — that's Pick
// History, retained, and the ONLY thing a badge can announce (ticket 14).
// A first-entry admin Pick has no marker at all.

export type Pick = {
  player: string
  game: string
  team: string
  replaced?: { team: string; by: 'administrator' | 'player' }
}

const p = (player: string, game: string, team: string, replaced?: Pick['replaced']): Pick => ({
  player,
  game,
  team,
  ...(replaced ? { replaced } : {}),
})

export const BASEMENT_PICKS: Pick[] = [
  // -- Week 10: everyone picked; the postponed WSH @ CIN game stays pending. --
  p('Vic', 'w10-1', 'BUF'),
  p('Vic', 'w10-2', 'MIA'),
  p('Vic', 'w10-3', 'PIT'),
  p('Vic', 'w10-4', 'KC'),
  p('Vic', 'w10-5', 'HOU'),
  p('Vic', 'w10-6', 'LAC'),
  p('Vic', 'w10-7', 'DEN'),
  p('Vic', 'w10-8', 'DAL'),
  p('Vic', 'w10-9', 'WSH'),
  p('Vic', 'w10-10', 'GB'),
  p('Vic', 'w10-11', 'MIN'),
  p('Vic', 'w10-12', 'NO'),
  p('Vic', 'w10-13', 'SEA'),
  p('Vic', 'w10-14', 'ATL'),
  p('Jesse', 'w10-1', 'BUF'),
  p('Jesse', 'w10-2', 'MIA'),
  p('Jesse', 'w10-3', 'CLE'),
  p('Jesse', 'w10-4', 'KC'),
  p('Jesse', 'w10-5', 'HOU'),
  p('Jesse', 'w10-6', 'LAC'),
  p('Jesse', 'w10-7', 'LV'),
  p('Jesse', 'w10-8', 'NYG'),
  p('Jesse', 'w10-9', 'WSH'),
  p('Jesse', 'w10-10', 'GB'),
  p('Jesse', 'w10-11', 'DET'),
  p('Jesse', 'w10-12', 'NO'),
  p('Jesse', 'w10-13', 'SF'),
  p('Jesse', 'w10-14', 'ATL'),
  p('Hector', 'w10-1', 'BUF'),
  p('Hector', 'w10-2', 'NE'),
  p('Hector', 'w10-3', 'PIT'),
  p('Hector', 'w10-4', 'KC'),
  p('Hector', 'w10-5', 'JAX'),
  p('Hector', 'w10-6', 'LAC'),
  p('Hector', 'w10-7', 'DEN'),
  p('Hector', 'w10-8', 'DAL'),
  p('Hector', 'w10-9', 'CIN'),
  p('Hector', 'w10-10', 'GB'),
  p('Hector', 'w10-11', 'DET'),
  p('Hector', 'w10-12', 'CAR'),
  p('Hector', 'w10-13', 'SF'),
  p('Hector', 'w10-14', 'TB'),
  p('Kane', 'w10-1', 'BUF'),
  p('Kane', 'w10-2', 'MIA'),
  p('Kane', 'w10-3', 'CLE'),
  p('Kane', 'w10-4', 'TEN'),
  p('Kane', 'w10-5', 'HOU'),
  p('Kane', 'w10-6', 'IND'),
  p('Kane', 'w10-7', 'LV'),
  p('Kane', 'w10-8', 'DAL'),
  p('Kane', 'w10-9', 'WSH'),
  p('Kane', 'w10-10', 'CHI'),
  p('Kane', 'w10-11', 'DET'),
  p('Kane', 'w10-12', 'NO'),
  p('Kane', 'w10-13', 'SEA'),
  p('Kane', 'w10-14', 'ATL'),
  p('Ale', 'w10-1', 'NYJ'),
  p('Ale', 'w10-2', 'MIA'),
  p('Ale', 'w10-3', 'PIT'),
  p('Ale', 'w10-4', 'KC'),
  p('Ale', 'w10-5', 'HOU'),
  p('Ale', 'w10-6', 'LAC'),
  p('Ale', 'w10-7', 'DEN'),
  p('Ale', 'w10-8', 'DAL'),
  p('Ale', 'w10-9', 'WSH'),
  p('Ale', 'w10-10', 'GB'),
  p('Ale', 'w10-11', 'DET'),
  p('Ale', 'w10-12', 'NO'),
  p('Ale', 'w10-13', 'SF'),
  p('Ale', 'w10-14', 'ATL'),

  // -- Week 11: the main surface. Vic's PHI@WSH pick was replaced by the
  //    Administrator (was WSH) — that replacement is the badge story. Jesse
  //    replaced his own NO pick with CAR before the Lock — no badge for that.
  //    Hector passed on two Games. The MIN@ARI result is entered wrong. --
  p('Vic', 'w11-1', 'KC'),
  p('Vic', 'w11-2', 'LAC'),
  p('Vic', 'w11-3', 'BUF'),
  p('Vic', 'w11-4', 'MIA'),
  p('Vic', 'w11-5', 'DET'),
  p('Vic', 'w11-6', 'GB'),
  p('Vic', 'w11-7', 'MIN'),
  p('Vic', 'w11-8', 'PHI', { team: 'WSH', by: 'administrator' }),
  p('Vic', 'w11-9', 'DAL'),
  p('Vic', 'w11-10', 'CAR'),
  p('Vic', 'w11-11', 'SF'),
  p('Vic', 'w11-12', 'SEA'),
  p('Vic', 'w11-13', 'HOU'),
  p('Vic', 'w11-14', 'JAX'),
  p('Jesse', 'w11-1', 'KC'),
  p('Jesse', 'w11-2', 'CLE'),
  p('Jesse', 'w11-3', 'BUF'),
  p('Jesse', 'w11-4', 'MIA'),
  p('Jesse', 'w11-5', 'DET'),
  p('Jesse', 'w11-6', 'GB'),
  p('Jesse', 'w11-7', 'ARI'),
  p('Jesse', 'w11-8', 'PHI'),
  p('Jesse', 'w11-9', 'DAL'),
  p('Jesse', 'w11-10', 'CAR', { team: 'NO', by: 'player' }),
  p('Jesse', 'w11-11', 'SF'),
  p('Jesse', 'w11-12', 'SEA'),
  p('Jesse', 'w11-13', 'DEN'),
  p('Jesse', 'w11-14', 'JAX'),
  p('Hector', 'w11-1', 'KC'),
  p('Hector', 'w11-2', 'LAC'),
  p('Hector', 'w11-3', 'BUF'),
  p('Hector', 'w11-5', 'DET'),
  p('Hector', 'w11-6', 'GB'),
  p('Hector', 'w11-7', 'ARI'),
  p('Hector', 'w11-8', 'PHI'),
  p('Hector', 'w11-9', 'NYG'),
  p('Hector', 'w11-10', 'CAR'),
  p('Hector', 'w11-11', 'TB'),
  p('Hector', 'w11-12', 'SEA'),
  p('Hector', 'w11-13', 'DEN'),
  p('Hector', 'w11-14', 'JAX'),
  p('Kane', 'w11-1', 'LV'),
  p('Kane', 'w11-2', 'LAC'),
  p('Kane', 'w11-3', 'BUF'),
  p('Kane', 'w11-4', 'NE'),
  p('Kane', 'w11-5', 'IND'),
  p('Kane', 'w11-6', 'GB'),
  p('Kane', 'w11-7', 'ARI'),
  p('Kane', 'w11-8', 'WSH'),
  p('Kane', 'w11-9', 'DAL'),
  p('Kane', 'w11-10', 'CAR'),
  p('Kane', 'w11-11', 'SF'),
  p('Kane', 'w11-12', 'LAR'),
  p('Kane', 'w11-13', 'HOU'),
  p('Kane', 'w11-14', 'JAX'),
  p('Ale', 'w11-1', 'KC'),
  p('Ale', 'w11-2', 'LAC'),
  p('Ale', 'w11-3', 'BUF'),
  p('Ale', 'w11-4', 'MIA'),
  p('Ale', 'w11-5', 'IND'),
  p('Ale', 'w11-6', 'CHI'),
  p('Ale', 'w11-7', 'MIN'),
  p('Ale', 'w11-8', 'PHI'),
  p('Ale', 'w11-9', 'DAL'),
  p('Ale', 'w11-10', 'NO'),
  p('Ale', 'w11-11', 'TB'),
  p('Ale', 'w11-12', 'LAR'),
  p('Ale', 'w11-13', 'DEN'),
  p('Ale', 'w11-14', 'TEN'),

  // -- Week 12: locked at Thursday 12:30p (Thanksgiving). Ale missed the
  //    Lock — 14 Absent Picks, the on-behalf straggler story. --
  p('Vic', 'w12-1', 'DET'),
  p('Vic', 'w12-2', 'DAL'),
  p('Vic', 'w12-3', 'BUF'),
  p('Vic', 'w12-4', 'ATL'),
  p('Vic', 'w12-5', 'BAL'),
  p('Vic', 'w12-6', 'HOU'),
  p('Vic', 'w12-7', 'JAX'),
  p('Vic', 'w12-8', 'TB'),
  p('Vic', 'w12-9', 'PHI'),
  p('Vic', 'w12-10', 'SF'),
  p('Vic', 'w12-11', 'KC'),
  p('Vic', 'w12-12', 'DEN'),
  p('Vic', 'w12-13', 'GB'),
  p('Vic', 'w12-14', 'MIA'),
  p('Jesse', 'w12-1', 'DET'),
  p('Jesse', 'w12-2', 'LV'),
  p('Jesse', 'w12-3', 'BUF'),
  p('Jesse', 'w12-4', 'CAR'),
  p('Jesse', 'w12-5', 'BAL'),
  p('Jesse', 'w12-6', 'HOU'),
  p('Jesse', 'w12-7', 'IND'),
  p('Jesse', 'w12-8', 'TB'),
  p('Jesse', 'w12-9', 'PHI'),
  p('Jesse', 'w12-10', 'SEA'),
  p('Jesse', 'w12-11', 'KC'),
  p('Jesse', 'w12-12', 'DEN'),
  p('Jesse', 'w12-13', 'GB'),
  p('Jesse', 'w12-14', 'CLE'),
  p('Hector', 'w12-1', 'DET'),
  p('Hector', 'w12-2', 'DAL'),
  p('Hector', 'w12-3', 'PIT'),
  p('Hector', 'w12-4', 'ATL'),
  p('Hector', 'w12-5', 'BAL'),
  p('Hector', 'w12-6', 'HOU'),
  p('Hector', 'w12-7', 'IND'),
  p('Hector', 'w12-8', 'NO'),
  p('Hector', 'w12-9', 'PHI'),
  p('Hector', 'w12-10', 'SF'),
  p('Hector', 'w12-11', 'KC'),
  p('Hector', 'w12-12', 'DEN'),
  p('Hector', 'w12-13', 'GB'),
  p('Kane', 'w12-1', 'DET'),
  p('Kane', 'w12-2', 'DAL'),
  p('Kane', 'w12-3', 'BUF'),
  p('Kane', 'w12-4', 'CAR'),
  p('Kane', 'w12-5', 'CIN'),
  p('Kane', 'w12-6', 'HOU'),
  p('Kane', 'w12-7', 'IND'),
  p('Kane', 'w12-8', 'TB'),
  p('Kane', 'w12-9', 'PHI'),
  p('Kane', 'w12-10', 'SEA'),
  p('Kane', 'w12-11', 'LAC'),
  p('Kane', 'w12-12', 'DEN'),
  p('Kane', 'w12-13', 'MIN'),
  p('Kane', 'w12-14', 'MIA'),
  // Ale: nothing — he missed the Lock.

  // -- Week 13: open. Early Picks only. --
  p('Vic', 'w13-1', 'PIT'),
  p('Vic', 'w13-2', 'KC'),
  p('Vic', 'w13-3', 'BUF'),
  p('Vic', 'w13-4', 'GB'),
  p('Vic', 'w13-5', 'DAL'),
  p('Jesse', 'w13-1', 'PIT'),
  p('Jesse', 'w13-3', 'BUF'),
  p('Jesse', 'w13-5', 'PHI'),
  p('Hector', 'w13-2', 'DEN'),
  p('Hector', 'w13-4', 'GB'),
  p('Kane', 'w13-1', 'CLE'),

  // -- Postseason: the Bracket is locked (first Wild Card kickoff). --
  p('Vic', '2026:POST:AFC:WC:2-7', 'KC'),
  p('Vic', '2026:POST:AFC:WC:3-6', 'JAX'),
  p('Vic', '2026:POST:AFC:WC:4-5', 'BAL'),
  p('Vic', '2026:POST:NFC:WC:2-7', 'DET'),
  p('Vic', '2026:POST:NFC:WC:3-6', 'SF'),
  p('Vic', '2026:POST:NFC:WC:4-5', 'TB'),
  p('Vic', '2026:POST:AFC:DIV:1', 'BUF'),
  p('Vic', '2026:POST:AFC:DIV:2', 'KC'),
  p('Vic', '2026:POST:NFC:DIV:1', 'PHI'),
  p('Vic', '2026:POST:NFC:DIV:2', 'SF'),
  p('Vic', '2026:POST:AFC:CONF', 'BUF'),
  p('Vic', '2026:POST:NFC:CONF', 'PHI'),
  p('Vic', '2026:POST:SB', 'BUF'),
  p('Jesse', '2026:POST:AFC:WC:2-7', 'KC'),
  p('Jesse', '2026:POST:AFC:WC:3-6', 'LAC'),
  p('Jesse', '2026:POST:AFC:WC:4-5', 'DEN'),
  p('Jesse', '2026:POST:NFC:WC:2-7', 'DET'),
  p('Jesse', '2026:POST:NFC:WC:3-6', 'GB'),
  p('Jesse', '2026:POST:NFC:WC:4-5', 'TB'),
  // Jesse's AFC Divisional pick was replaced by the Administrator (was JAX):
  p('Jesse', '2026:POST:AFC:DIV:2', 'KC', { team: 'JAX', by: 'administrator' }),
  p('Jesse', '2026:POST:AFC:DIV:1', 'BUF'),
  p('Jesse', '2026:POST:NFC:DIV:1', 'PHI'),
  p('Jesse', '2026:POST:NFC:DIV:2', 'GB'),
  p('Jesse', '2026:POST:AFC:CONF', 'BUF'),
  p('Jesse', '2026:POST:NFC:CONF', 'PHI'),
  p('Jesse', '2026:POST:SB', 'BUF'),
  p('Hector', '2026:POST:AFC:WC:2-7', 'KC'),
  p('Hector', '2026:POST:AFC:WC:3-6', 'JAX'),
  p('Hector', '2026:POST:AFC:WC:4-5', 'BAL'),
  p('Hector', '2026:POST:NFC:WC:2-7', 'DET'),
  p('Hector', '2026:POST:NFC:WC:3-6', 'SF'),
  p('Hector', '2026:POST:NFC:WC:4-5', 'TB'),
  p('Hector', '2026:POST:AFC:DIV:1', 'BAL'),
  p('Hector', '2026:POST:AFC:DIV:2', 'KC'),
  p('Hector', '2026:POST:NFC:DIV:1', 'MIN'),
  p('Hector', '2026:POST:NFC:DIV:2', 'DET'),
  p('Hector', '2026:POST:SB', 'BUF'),
  p('Kane', '2026:POST:AFC:WC:2-7', 'KC'),
  p('Kane', '2026:POST:AFC:WC:3-6', 'JAX'),
  p('Kane', '2026:POST:AFC:WC:4-5', 'DEN'),
  p('Kane', '2026:POST:NFC:WC:2-7', 'WAS'),
  p('Kane', '2026:POST:NFC:WC:3-6', 'SF'),
  p('Kane', '2026:POST:NFC:WC:4-5', 'MIN'),
  p('Kane', '2026:POST:AFC:DIV:1', 'BUF'),
  p('Kane', '2026:POST:AFC:DIV:2', 'JAX'),
  p('Kane', '2026:POST:NFC:DIV:1', 'PHI'),
  p('Kane', '2026:POST:NFC:DIV:2', 'DET'),
  p('Ale', '2026:POST:AFC:WC:2-7', 'KC'),
  p('Ale', '2026:POST:AFC:WC:3-6', 'JAX'),
  p('Ale', '2026:POST:AFC:WC:4-5', 'BAL'),
  p('Ale', '2026:POST:NFC:WC:2-7', 'DET'),
  p('Ale', '2026:POST:NFC:WC:3-6', 'GB'),
  p('Ale', '2026:POST:NFC:WC:4-5', 'TB'),
  p('Ale', '2026:POST:AFC:DIV:1', 'BUF'),
  p('Ale', '2026:POST:AFC:DIV:2', 'KC'),
  p('Ale', '2026:POST:NFC:DIV:1', 'PHI'),
  p('Ale', '2026:POST:NFC:DIV:2', 'GB'),
  p('Ale', '2026:POST:AFC:CONF', 'BUF'),
  p('Ale', '2026:POST:NFC:CONF', 'DET'),
  p('Ale', '2026:POST:SB', 'KC'),
]

// Fam Pick'em joined mid-season: Picks exist for Weeks 11-12 only.
export const FAM_PICKS: Pick[] = [
  p('Rosa', 'w11-1', 'KC'),
  p('Rosa', 'w11-2', 'LAC'),
  p('Rosa', 'w11-3', 'BUF'),
  p('Rosa', 'w11-4', 'MIA'),
  p('Rosa', 'w11-5', 'DET'),
  p('Rosa', 'w11-6', 'GB'),
  p('Rosa', 'w11-7', 'MIN'),
  p('Rosa', 'w11-8', 'PHI'),
  p('Rosa', 'w11-9', 'DAL'),
  p('Rosa', 'w11-10', 'CAR'),
  p('Rosa', 'w11-11', 'SF'),
  p('Rosa', 'w11-12', 'SEA'),
  p('Rosa', 'w11-13', 'DEN'),
  p('Rosa', 'w11-14', 'JAX'),
  p('Ben', 'w11-1', 'LV'),
  p('Ben', 'w11-2', 'CLE'),
  p('Ben', 'w11-3', 'BUF'),
  p('Ben', 'w11-4', 'NE'),
  p('Ben', 'w11-5', 'DET'),
  p('Ben', 'w11-6', 'CHI'),
  p('Ben', 'w11-8', 'PHI'),
  p('Ben', 'w11-9', 'DAL'),
  p('Ben', 'w11-10', 'CAR'),
  p('Ben', 'w11-11', 'TB'),
  p('Ben', 'w11-12', 'SEA'),
  p('Ben', 'w11-13', 'DEN'),
  p('Ben', 'w11-14', 'JAX'),
  p('Ivy', 'w11-1', 'KC'),
  p('Ivy', 'w11-2', 'LAC'),
  p('Ivy', 'w11-3', 'NYJ'),
  p('Ivy', 'w11-4', 'MIA'),
  p('Ivy', 'w11-5', 'DET'),
  p('Ivy', 'w11-6', 'GB'),
  p('Ivy', 'w11-7', 'ARI'),
  p('Ivy', 'w11-8', 'WSH'),
  p('Ivy', 'w11-9', 'NYG'),
  p('Ivy', 'w11-10', 'NO'),
  p('Ivy', 'w11-11', 'SF'),
  p('Ivy', 'w11-12', 'SEA'),
  p('Ivy', 'w11-13', 'HOU'),
  p('Ivy', 'w11-14', 'TEN'),
  p('Tom', 'w11-1', 'KC'),
  p('Tom', 'w11-3', 'BUF'),
  p('Tom', 'w11-4', 'MIA'),
  p('Tom', 'w11-5', 'DET'),
  p('Tom', 'w11-6', 'GB'),
  p('Tom', 'w11-7', 'MIN'),
  p('Tom', 'w11-8', 'PHI'),
  p('Tom', 'w11-9', 'DAL'),
  p('Tom', 'w11-10', 'CAR'),
  p('Tom', 'w11-11', 'SF'),
  p('Tom', 'w11-12', 'LAR'),
  p('Tom', 'w11-13', 'DEN'),
  p('Tom', 'w11-14', 'JAX'),
  p('Rosa', 'w12-1', 'DET'),
  p('Rosa', 'w12-2', 'DAL'),
  p('Rosa', 'w12-3', 'BUF'),
  p('Rosa', 'w12-5', 'BAL'),
  p('Rosa', 'w12-7', 'IND'),
  p('Rosa', 'w12-8', 'TB'),
  p('Rosa', 'w12-9', 'PHI'),
  p('Rosa', 'w12-10', 'SEA'),
  p('Rosa', 'w12-11', 'KC'),
  p('Rosa', 'w12-12', 'DEN'),
  p('Rosa', 'w12-13', 'GB'),
  p('Ben', 'w12-1', 'DET'),
  p('Ben', 'w12-2', 'LV'),
  p('Ben', 'w12-3', 'PIT'),
  p('Ben', 'w12-4', 'CAR'),
  p('Ben', 'w12-5', 'CIN'),
  p('Ben', 'w12-7', 'JAX'),
  p('Ben', 'w12-8', 'NO'),
  p('Ben', 'w12-9', 'NYG'),
  p('Ben', 'w12-10', 'SF'),
  p('Ben', 'w12-11', 'KC'),
  p('Ben', 'w12-12', 'DEN'),
  p('Ivy', 'w12-1', 'CHI'),
  p('Ivy', 'w12-2', 'DAL'),
  p('Ivy', 'w12-3', 'BUF'),
  p('Ivy', 'w12-4', 'ATL'),
  p('Ivy', 'w12-5', 'BAL'),
  p('Ivy', 'w12-6', 'TEN'),
  p('Ivy', 'w12-7', 'JAX'),
  p('Ivy', 'w12-8', 'TB'),
  p('Ivy', 'w12-9', 'PHI'),
  p('Ivy', 'w12-10', 'SEA'),
  p('Ivy', 'w12-11', 'LAC'),
  p('Ivy', 'w12-13', 'MIN'),
  p('Tom', 'w12-1', 'DET'),
  p('Tom', 'w12-2', 'DAL'),
  p('Tom', 'w12-4', 'ATL'),
  p('Tom', 'w12-5', 'BAL'),
  p('Tom', 'w12-6', 'HOU'),
  p('Tom', 'w12-7', 'IND'),
  p('Tom', 'w12-8', 'TB'),
  p('Tom', 'w12-9', 'PHI'),
  p('Tom', 'w12-11', 'KC'),
  p('Tom', 'w12-12', 'ARI'),
  p('Tom', 'w12-13', 'GB'),
  p('Tom', 'w12-14', 'MIA'),
]

// --- State ---------------------------------------------------------------------

export type DemoState = {
  currentWeek: number
  /** game id -> result winner (null = tie) */
  results: Record<string, string | null>
  /** game id -> team abbr resolved into a TBD slot (the Divisional cascade) */
  resolved: Record<string, { away?: string; home?: string }>
  picks: Record<string, Pick[]> // league id -> current picks
}

export function initialDemoState(): DemoState {
  const results: Record<string, string | null> = {}
  for (const game of GAMES) {
    if (game.result) results[game.id] = game.result.winner
  }
  return {
    currentWeek: 12,
    results,
    resolved: {},
    picks: { basement: BASEMENT_PICKS, fam: FAM_PICKS },
  }
}

// --- Pure reads -----------------------------------------------------------------

export function gamesForWeek(_state: DemoState, week: number): Game[] {
  return GAMES.filter((x) => x.week === week)
}

export function postseasonGames(round: Round): Game[] {
  return GAMES.filter((x) => x.round === round)
}

/** A game's participant, honouring TBD resolution from the Divisional cascade. */
export function sideTeam(
  game: Game,
  side: 'away' | 'home',
  resolved: DemoState['resolved'],
): string | null {
  const base = side === 'away' ? game.away : game.home
  if (base) return base
  const r = resolved[game.id]
  return r ? (r[side] ?? null) : null
}

export function participants(
  game: Game,
  resolved: DemoState['resolved'],
): [string | null, string | null] {
  return [sideTeam(game, 'away', resolved), sideTeam(game, 'home', resolved)]
}

export function winnerOf(state: DemoState, gameId: string): string | null | undefined {
  if (!(gameId in state.results)) return undefined
  return state.results[gameId]
}

export function pickFor(
  state: DemoState,
  leagueId: string,
  player: string,
  gameId: string,
): Pick | undefined {
  return state.picks[leagueId]?.find((x) => x.player === player && x.game === gameId)
}

export type OutcomeKind = 'hit' | 'miss' | 'absent' | 'pending'

export function outcomeFor(state: DemoState, game: Game, pick: Pick | undefined): OutcomeKind {
  if (!pick) return 'absent'
  const winner = winnerOf(state, game.id)
  if (winner === undefined) return 'pending'
  if (winner === null) return 'miss' // a tie: every Pick scores 0, still an attempt
  return pick.team === winner ? 'hit' : 'miss'
}

export type Record_ = { hit: number; miss: number; absent: number; pending: number; points: number }

export function recordFor(
  state: DemoState,
  leagueId: string,
  player: string,
  games: Game[],
): Record_ {
  const rec: Record_ = { hit: 0, miss: 0, absent: 0, pending: 0, points: 0 }
  for (const game of games) {
    const pick = pickFor(state, leagueId, player, game.id)
    const kind = outcomeFor(state, game, pick)
    rec[kind]++
    if (kind === 'hit') rec.points++
  }
  return rec
}

export type Standing = {
  player: Player
  rec: Record_
  rank: number
  outcomes: { game: Game; pick: Pick | undefined; kind: OutcomeKind }[]
}

/** Ranked by points, ties share a rank (1, 2, 3, 3, 5 …) — the decided rule. */
export function standingsFor(state: DemoState, league: League, games: Game[]): Standing[] {
  const rows = league.players.map((player) => {
    const outcomes = games.map((game) => {
      const pick = pickFor(state, league.id, player.name, game.id)
      return { game, pick, kind: outcomeFor(state, game, pick) }
    })
    return { player, rec: recordFor(state, league.id, player.name, games), rank: 0, outcomes }
  })
  rows.sort((a, b) => b.rec.points - a.rec.points || a.player.name.localeCompare(b.player.name))
  let lastPoints: number | null = null
  let lastRank = 0
  rows.forEach((s, i) => {
    if (s.rec.points === lastPoints) s.rank = lastRank
    else {
      s.rank = i + 1
      lastRank = i + 1
      lastPoints = s.rec.points
    }
  })
  return rows
}

// --- Week chrome ------------------------------------------------------------------

export type WeekView = { kind: 'week'; n: number } | { kind: 'postseason' }

export function weekLabel(view: WeekView): string {
  return view.kind === 'week' ? `Week ${view.n}` : 'Postseason'
}

export type WeekStatus =
  | { kind: 'open' }
  | { kind: 'locked'; lockedAt: string; results: string; total: string }
  | { kind: 'graded' }
  | { kind: 'bracket' }

export function weekStatus(state: DemoState, view: WeekView): WeekStatus {
  if (view.kind === 'postseason') return { kind: 'bracket' }
  const games = gamesForWeek(state, view.n)
  const withResult = games.filter((x) => winnerOf(state, x.id) !== undefined).length
  const total = String(games.length)
  if (view.n > state.currentWeek) {
    return { kind: 'open' }
  }
  if (withResult === games.length) {
    return { kind: 'graded' }
  }
  // Locked, some results missing: Thanksgiving lock for 12, plain Thursday otherwise.
  const lockedAt =
    view.n === 12
      ? "Thu 12:30p (Thanksgiving — the Week's earliest kickoff)"
      : 'Thursday 1:00 PM ET'
  return { kind: 'locked', lockedAt, results: String(withResult), total }
}

export function weekStatusText(state: DemoState, view: WeekView): string {
  const s = weekStatus(state, view)
  switch (s.kind) {
    case 'open':
      return 'Open — Players edit their own Picks until the Lock. Writes here are permitted, not the point.'
    case 'locked':
      return `Locked at ${s.lockedAt} · ${s.results} of ${s.total} results — the Week advance stalls until every Game has one. Stragglers (Ale) get on-behalf entry; the Lock is never moved.`
    case 'graded':
      return 'Graded — every Game has a result. Edits here write through the freeze; Grades re-derive on read (ADR 0002).'
    case 'bracket':
      return 'Bracket locked at the first Wild Card kickoff — never reopened. Postseason Picks and Results are edited through the lock.'
  }
}

export const AVAILABLE_WEEKS: number[] = [10, 11, 12, 13]
