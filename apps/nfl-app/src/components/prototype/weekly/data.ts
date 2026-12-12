// PROTOTYPE (throwaway) — fake in-memory data for /prototype/weekly-screens.
// Nothing here touches the db or the real schema; it exists so three UI
// variants of the two every-week screens (Pick entry + League leaderboard)
// can be judged side by side. Not production code. Vocabulary follows
// GLOSSARY.md: League, Player, Pick, Lock, Record, the NFL.

export type Side = 'away' | 'home'

export type TeamRef = {
  abbr: string
  city: string
  name: string
  record: string
}

export type Game = {
  id: string
  away: TeamRef
  home: TeamRef
  when: string
}

export type GradedGame = Game & { winner: Side }

const team = (abbr: string, city: string, name: string, record: string): TeamRef => ({
  abbr,
  city,
  name,
  record,
})

export const LEAGUE_NAME = 'The Basement League'
export const CURRENT_WEEK = 'Week 12'
export const GRADED_WEEK = 'Week 11'
export const LOCK_LABEL = 'Thursday 1:00 PM ET'

// --- Week 12: the live Week being picked. Ungraded. Plausible fake matchups. ---

export const WEEK_12_GAMES: Game[] = [
  {
    id: 'W12-1',
    away: team('CHI', 'Chicago', 'Bears', '4-7'),
    home: team('DET', 'Detroit', 'Lions', '9-2'),
    when: 'Thu 12:30p',
  },
  {
    id: 'W12-2',
    away: team('LV', 'Las Vegas', 'Raiders', '3-8'),
    home: team('DAL', 'Dallas', 'Cowboys', '5-6'),
    when: 'Thu 4:30p',
  },
  {
    id: 'W12-3',
    away: team('PIT', 'Pittsburgh', 'Steelers', '7-4'),
    home: team('BUF', 'Buffalo', 'Bills', '8-3'),
    when: 'Thu 8:15p',
  },
  {
    id: 'W12-4',
    away: team('ATL', 'Atlanta', 'Falcons', '6-5'),
    home: team('CAR', 'Carolina', 'Panthers', '3-8'),
    when: 'Sun 1:00p',
  },
  {
    id: 'W12-5',
    away: team('BAL', 'Baltimore', 'Ravens', '8-3'),
    home: team('CIN', 'Cincinnati', 'Bengals', '5-6'),
    when: 'Sun 1:00p',
  },
  {
    id: 'W12-6',
    away: team('HOU', 'Houston', 'Texans', '6-5'),
    home: team('TEN', 'Tennessee', 'Titans', '2-9'),
    when: 'Sun 1:00p',
  },
  {
    id: 'W12-7',
    away: team('JAX', 'Jacksonville', 'Jaguars', '2-9'),
    home: team('IND', 'Indianapolis', 'Colts', '5-6'),
    when: 'Sun 1:00p',
  },
  {
    id: 'W12-8',
    away: team('NO', 'New Orleans', 'Saints', '4-7'),
    home: team('TB', 'Tampa Bay', 'Buccaneers', '7-4'),
    when: 'Sun 1:00p',
  },
  {
    id: 'W12-9',
    away: team('NYG', 'NY Giants', 'Giants', '2-9'),
    home: team('PHI', 'Philadelphia', 'Eagles', '9-2'),
    when: 'Sun 1:00p',
  },
  {
    id: 'W12-10',
    away: team('SF', 'San Francisco', '49ers', '6-5'),
    home: team('SEA', 'Seattle', 'Seahawks', '7-4'),
    when: 'Sun 4:05p',
  },
  {
    id: 'W12-11',
    away: team('KC', 'Kansas City', 'Chiefs', '10-1'),
    home: team('LAC', 'LA Chargers', 'Chargers', '6-5'),
    when: 'Sun 4:25p',
  },
  {
    id: 'W12-12',
    away: team('DEN', 'Denver', 'Broncos', '7-4'),
    home: team('ARI', 'Arizona', 'Cardinals', '5-6'),
    when: 'Sun 4:25p',
  },
  {
    id: 'W12-13',
    away: team('GB', 'Green Bay', 'Packers', '8-3'),
    home: team('MIN', 'Minnesota', 'Vikings', '6-5'),
    when: 'Sun 8:20p',
  },
  {
    id: 'W12-14',
    away: team('CLE', 'Cleveland', 'Browns', '5-6'),
    home: team('MIA', 'Miami', 'Dolphins', '4-7'),
    when: 'Mon 8:15p',
  },
]

// --- Week 11: the latest graded Week. The leaderboard's "weekly" view. ---

export const WEEK_11_GAMES: GradedGame[] = [
  {
    id: 'W11-1',
    away: team('KC', 'Kansas City', 'Chiefs', '9-2'),
    home: team('LV', 'Las Vegas', 'Raiders', '2-9'),
    when: 'Sun 4:25p',
    winner: 'away',
  },
  {
    id: 'W11-2',
    away: team('LAC', 'LA Chargers', 'Chargers', '6-5'),
    home: team('CLE', 'Cleveland', 'Browns', '4-7'),
    when: 'Sun 1:00p',
    winner: 'away',
  },
  {
    id: 'W11-3',
    away: team('BUF', 'Buffalo', 'Bills', '7-4'),
    home: team('NYJ', 'NY Jets', 'Jets', '1-10'),
    when: 'Sun 1:00p',
    winner: 'away',
  },
  {
    id: 'W11-4',
    away: team('MIA', 'Miami', 'Dolphins', '5-6'),
    home: team('NE', 'New England', 'Patriots', '3-8'),
    when: 'Sun 1:00p',
    winner: 'away',
  },
  {
    id: 'W11-5',
    away: team('IND', 'Indianapolis', 'Colts', '5-6'),
    home: team('DET', 'Detroit', 'Lions', '9-2'),
    when: 'Sun 1:00p',
    winner: 'home',
  },
  {
    id: 'W11-6',
    away: team('GB', 'Green Bay', 'Packers', '8-3'),
    home: team('CHI', 'Chicago', 'Bears', '4-7'),
    when: 'Sun 1:00p',
    winner: 'away',
  },
  {
    id: 'W11-7',
    away: team('MIN', 'Minnesota', 'Vikings', '6-5'),
    home: team('ARI', 'Arizona', 'Cardinals', '4-7'),
    when: 'Sun 4:05p',
    winner: 'home',
  },
  {
    id: 'W11-8',
    away: team('PHI', 'Philadelphia', 'Eagles', '9-2'),
    home: team('WAS', 'Washington', 'Commanders', '6-5'),
    when: 'Sun 8:20p',
    winner: 'away',
  },
  {
    id: 'W11-9',
    away: team('DAL', 'Dallas', 'Cowboys', '5-6'),
    home: team('NYG', 'NY Giants', 'Giants', '2-9'),
    when: 'Sun 1:00p',
    winner: 'away',
  },
  {
    id: 'W11-10',
    away: team('NO', 'New Orleans', 'Saints', '4-7'),
    home: team('CAR', 'Carolina', 'Panthers', '2-9'),
    when: 'Sun 1:00p',
    winner: 'home',
  },
  {
    id: 'W11-11',
    away: team('TB', 'Tampa Bay', 'Buccaneers', '7-4'),
    home: team('SF', 'San Francisco', '49ers', '6-5'),
    when: 'Sun 4:05p',
    winner: 'home',
  },
  {
    id: 'W11-12',
    away: team('SEA', 'Seattle', 'Seahawks', '7-4'),
    home: team('LAR', 'LA Rams', 'Rams', '5-6'),
    when: 'Sun 4:05p',
    winner: 'away',
  },
  {
    id: 'W11-13',
    away: team('DEN', 'Denver', 'Broncos', '6-5'),
    home: team('HOU', 'Houston', 'Texans', '5-6'),
    when: 'Sun 1:00p',
    winner: 'away',
  },
  {
    id: 'W11-14',
    away: team('TEN', 'Tennessee', 'Titans', '2-9'),
    home: team('JAX', 'Jacksonville', 'Jaguars', '3-8'),
    when: 'Sun 1:00p',
    winner: 'home',
  },
]

// Player = a User's standing in one League. You have only three Weeks of
// history (Backfill covers Weeks 9-11); everyone else has the full season.
export type Player = {
  name: string
  initials: string
  isYou: boolean
  /** Picks for Week 11, aligned with WEEK_11_GAMES: "A" away, "H" home, "." Absent. */
  week11: string
  /** Season aggregate before Week 11: Weeks 1-10 for others, Weeks 9-10 for You. */
  seasonBefore: { correct: number; wrong: number; absent: number }
}

export const PLAYERS: Player[] = [
  {
    name: 'Julia',
    initials: 'JU',
    isYou: false,
    week11: 'AAAAHAHAAAAAAA',
    seasonBefore: { correct: 95, wrong: 45, absent: 0 },
  },
  {
    name: 'Tess',
    initials: 'TE',
    isYou: false,
    week11: 'AAAAHAAAAAHA.A',
    seasonBefore: { correct: 87, wrong: 39, absent: 14 },
  },
  {
    name: 'Priya',
    initials: 'PR',
    isYou: false,
    week11: 'AAAHHAAAAAAAA.',
    seasonBefore: { correct: 86, wrong: 45, absent: 9 },
  },
  {
    name: 'Marco',
    initials: 'MA',
    isYou: false,
    week11: 'AHAAHAAAAAAAAA',
    seasonBefore: { correct: 82, wrong: 48, absent: 0 },
  },
  {
    name: 'Big Ben',
    initials: 'BB',
    isYou: false,
    week11: 'A.AHHA.AAA.AAA',
    seasonBefore: { correct: 83, wrong: 43, absent: 14 },
  },
  {
    name: 'Sam',
    initials: 'SA',
    isYou: false,
    week11: 'AHAHHHHHHAAAAA',
    seasonBefore: { correct: 71, wrong: 59, absent: 0 },
  },
  {
    name: 'You',
    initials: 'YO',
    isYou: true,
    week11: 'AAA.HHAAAA.AAA',
    seasonBefore: { correct: 11, wrong: 5, absent: 0 },
  },
]

for (const p of PLAYERS) {
  if (p.week11.length !== WEEK_11_GAMES.length) {
    throw new Error(
      `PROTOTYPE data bug: ${p.name} has ${p.week11.length} Week 11 picks, expected ${WEEK_11_GAMES.length}`,
    )
  }
}

// --- Grading / standings (pure) ---

export type Outcome = { game: GradedGame; pick: Side | null }
export type Totals = { points: number; correct: number; wrong: number; absent: number }
export type Standing = {
  player: Player
  outcomes: Outcome[]
  weekly: Totals
  season: Totals
  rank: number
}

export type OutcomeKind = 'hit' | 'miss' | 'absent'

export function outcomeKind(pick: Side | null, winner: Side): OutcomeKind {
  if (pick === null) return 'absent'
  return pick === winner ? 'hit' : 'miss'
}

export function weeklyOutcomes(player: Player): Outcome[] {
  const picks = [...player.week11].map((c) => (c === 'A' ? 'away' : c === 'H' ? 'home' : null))
  return WEEK_11_GAMES.map((game, i) => ({ game, pick: picks[i] ?? null }))
}

function totalsFor(
  outcomes: Outcome[],
  base?: { correct: number; wrong: number; absent: number },
): Totals {
  let correct = base?.correct ?? 0
  let wrong = base?.wrong ?? 0
  let absent = base?.absent ?? 0
  for (const o of outcomes) {
    if (o.pick === null) absent++
    else if (o.pick === o.game.winner) correct++
    else wrong++
  }
  return { points: correct, correct, wrong, absent }
}

export function accuracy(t: Totals): number {
  const attempted = t.correct + t.wrong
  return attempted === 0 ? 0 : t.correct / attempted
}

/** Ranked by points, ties share a rank (1, 2, 3, 3, 5 …). */
export function rankedStandings(scope: 'weekly' | 'season'): Standing[] {
  const rows = PLAYERS.map((player) => {
    const outcomes = weeklyOutcomes(player)
    return {
      player,
      outcomes,
      weekly: totalsFor(outcomes),
      season: totalsFor(outcomes, player.seasonBefore),
      rank: 0,
    }
  })
  const pts = (s: Standing) => (scope === 'weekly' ? s.weekly.points : s.season.points)
  const sorted = [...rows].sort(
    (a, b) => pts(b) - pts(a) || a.player.name.localeCompare(b.player.name),
  )
  let lastPoints: number | null = null
  let lastRank = 0
  sorted.forEach((s, i) => {
    if (pts(s) === lastPoints) s.rank = lastRank
    else {
      s.rank = i + 1
      lastRank = i + 1
      lastPoints = pts(s)
    }
  })
  return sorted
}

// --- Your live Week 12 Picks (shared across variants so flipping variants
// keeps the same Picks — judge layout, not re-entry) --------------------------

export const INITIAL_PICKS: Record<string, Side | undefined> = {
  'W12-1': 'home', // DET over CHI
  'W12-2': 'home', // DAL
  'W12-3': 'home', // BUF over PIT
  'W12-4': 'away', // ATL
  'W12-5': 'away', // BAL
  'W12-6': 'away', // HOU
  'W12-7': 'home', // IND
  'W12-8': 'home', // TB
  'W12-9': 'home', // PHI
  'W12-11': 'away', // KC
  'W12-13': 'away', // GB
  // W12-10 (SF @ SEA), W12-12 (DEN @ ARI), W12-14 (CLE @ MIA) left blank.
}

// --- Lock countdown (pure helpers) --------------------------------------------

export function nextLockInstant(from: Date = new Date()): Date {
  // PROTOTYPE: whole-Week Lock is Thursday 1:00 PM ET. November is EST (UTC-5),
  // so hardcode 18:00 UTC — good enough for a demo, would rot in spring.
  const delta = (4 - from.getUTCDay() + 7) % 7 // 4 = Thursday
  let candidate = new Date(
    Date.UTC(from.getUTCFullYear(), from.getUTCMonth(), from.getUTCDate() + delta, 18, 0, 0),
  )
  if (candidate.getTime() <= from.getTime()) {
    candidate = new Date(candidate.getTime() + 7 * 86_400_000)
  }
  return candidate
}

export function formatCountdown(ms: number): string {
  if (ms <= 0) return 'locked'
  const s = Math.floor(ms / 1000)
  const d = Math.floor(s / 86_400)
  const h = Math.floor((s % 86_400) / 3_600)
  const m = Math.floor((s % 3_600) / 60)
  const sec = s % 60
  const two = (n: number) => String(n).padStart(2, '0')
  return d > 0 ? `${d}d ${h}h ${two(m)}m` : `${h}h ${two(m)}m ${two(sec)}s`
}
