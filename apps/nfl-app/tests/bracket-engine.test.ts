import { describe, expect, test } from 'bun:test'

import {
  compareHostingPriority,
  computeBracketInvalidationCascade,
  deriveProjectedBracket,
  evaluateBracketEditability,
  resolveBracketLock,
  summarizeBracketRecord,
  type BracketCurrentPick,
} from '../src/lib/bracket-engine'
import type {
  ConferenceId,
  ProjectedConferenceStandings,
  ProjectedPlayoffSeed,
} from '../src/lib/projection-engine'

function makeSeed(
  conference: ConferenceId,
  seed: number,
  teamId: string,
  shortName: string,
): ProjectedPlayoffSeed {
  return {
    teamId,
    shortName,
    fullName: shortName,
    divisionId: `${conference}-DIV-${((seed - 1) % 4) + 1}`,
    divisionName: `${conference} Div ${((seed - 1) % 4) + 1}`,
    conference,
    seed,
    isDivisionWinner: seed <= 4,
    hasBye: seed === 1,
    record: {
      wins: 15 - seed,
      losses: 2 + seed,
      ties: 0,
      gamesPlayed: 17,
      winPct: (15 - seed) / 17,
    },
    divisionRecord: { wins: 4, losses: 2, ties: 0, gamesPlayed: 6, winPct: 4 / 6 },
    conferenceRecord: { wins: 9, losses: 3, ties: 0, gamesPlayed: 12, winPct: 0.75 },
    sov: 0.5,
    sos: 0.5,
    pickAffinity: { wins: 0, games: 0, ratio: 0 },
    actualPointDiff: 0,
    tiebreakerReason: null,
    unresolvedTie: false,
    delta: {
      wins: 0,
      losses: 0,
      ties: 0,
      divisionRank: 0,
      playoffSeed: 0,
      playoffStatus: 'same',
    },
  }
}

function makeConferences(
  afcTeams: ReadonlyArray<[string, string]>,
  nfcTeams: ReadonlyArray<[string, string]>,
): Array<ProjectedConferenceStandings> {
  return [
    {
      conference: 'AFC',
      divisions: [],
      playoffSeeds: afcTeams.map(([id, name], idx) => makeSeed('AFC', idx + 1, id, name)),
    },
    {
      conference: 'NFC',
      divisions: [],
      playoffSeeds: nfcTeams.map(([id, name], idx) => makeSeed('NFC', idx + 1, id, name)),
    },
  ]
}

const DEFAULT_AFC: Array<[string, string]> = [
  ['KC', 'Chiefs'],
  ['BUF', 'Bills'],
  ['BAL', 'Ravens'],
  ['HOU', 'Texans'],
  ['LAC', 'Chargers'],
  ['PIT', 'Steelers'],
  ['DEN', 'Broncos'],
]

const DEFAULT_NFC: Array<[string, string]> = [
  ['DET', 'Lions'],
  ['PHI', 'Eagles'],
  ['TB', 'Buccaneers'],
  ['LAR', 'Rams'],
  ['MIN', 'Vikings'],
  ['WSH', 'Commanders'],
  ['GB', 'Packers'],
]

function makePick(
  gameId: string,
  teamId: string,
  id = `pk-${gameId}`,
): [string, BracketCurrentPick] {
  return [gameId, { pickId: id, teamId, createdAt: 1000 }]
}

describe('Bracket Lock and editability', () => {
  test('derives Bracket Lock from the earliest scheduled Wild Card kickoff', () => {
    const satKickoff = Math.floor(Date.parse('2027-01-09T21:30:00Z') / 1000)
    const sunKickoff = Math.floor(Date.parse('2027-01-10T18:00:00Z') / 1000)
    const monKickoff = Math.floor(Date.parse('2027-01-12T01:15:00Z') / 1000)

    const lockAt = resolveBracketLock({
      wildCardKickoffs: [sunKickoff, null, satKickoff, monKickoff, undefined],
      now: new Date('2027-01-05T12:00:00Z'),
    })

    expect(lockAt).toBe(satKickoff)
  })

  test('updates an unpassed persisted Bracket Lock when schedule kickoffs move before Lock', () => {
    const oldKickoff = Math.floor(Date.parse('2027-01-09T21:30:00Z') / 1000)
    const newEarlierKickoff = Math.floor(Date.parse('2027-01-09T18:00:00Z') / 1000)

    const lockAt = resolveBracketLock({
      wildCardKickoffs: [newEarlierKickoff],
      persistedBracketLockAt: oldKickoff,
      now: new Date('2027-01-08T12:00:00Z'),
    })

    expect(lockAt).toBe(newEarlierKickoff)
  })

  test('never moves or reopens a passed Bracket Lock even if Wild Card kickoff is postponed later', () => {
    const passedLock = Math.floor(Date.parse('2027-01-09T21:30:00Z') / 1000)
    const postponedKickoff = Math.floor(Date.parse('2027-01-11T01:00:00Z') / 1000)

    const lockAt = resolveBracketLock({
      wildCardKickoffs: [postponedKickoff],
      persistedBracketLockAt: passedLock,
      now: new Date('2027-01-09T21:30:00Z'),
    })

    expect(lockAt).toBe(passedLock)
    expect(
      evaluateBracketEditability({
        lockAt,
        now: new Date('2027-01-09T21:30:00Z'),
      }),
    ).toEqual({
      isEditable: false,
      isLocked: true,
    })
  })

  test('stays open before Bracket Lock or when Wild Card kickoffs are not yet scheduled', () => {
    const satKickoff = Math.floor(Date.parse('2027-01-09T21:30:00Z') / 1000)

    expect(
      evaluateBracketEditability({
        lockAt: satKickoff,
        now: new Date('2027-01-09T21:29:59Z'),
      }),
    ).toEqual({
      isEditable: true,
      isLocked: false,
    })

    expect(
      resolveBracketLock({
        wildCardKickoffs: [null, null],
        now: new Date('2026-10-01T12:00:00Z'),
      }),
    ).toBeNull()

    expect(
      evaluateBracketEditability({
        lockAt: null,
        now: new Date('2026-10-01T12:00:00Z'),
      }),
    ).toEqual({
      isEditable: true,
      isLocked: false,
    })
  })
})

describe('Projected Bracket derivation and NFL reseeding', () => {
  test('populates the 13 fixed structural slots from Playoff Projection with TBD dependent sides when unpicked', () => {
    const conferences = makeConferences(DEFAULT_AFC, DEFAULT_NFC)
    const bracket = deriveProjectedBracket({
      season: 2026,
      conferences,
      postseasonGames: [],
      currentBracketPicks: new Map(),
    })

    expect(bracket.slots).toHaveLength(13)

    const byId = new Map(bracket.slots.map((s) => [s.gameId, s]))

    // Wild Card matchups come directly from Playoff Projection (2v7, 3v6, 4v5)
    expect(byId.get('2026:POST:AFC:WC:2-7')?.homeTeam?.teamId).toBe('BUF')
    expect(byId.get('2026:POST:AFC:WC:2-7')?.awayTeam?.teamId).toBe('DEN')
    expect(byId.get('2026:POST:AFC:WC:3-6')?.homeTeam?.teamId).toBe('BAL')
    expect(byId.get('2026:POST:AFC:WC:3-6')?.awayTeam?.teamId).toBe('PIT')
    expect(byId.get('2026:POST:AFC:WC:4-5')?.homeTeam?.teamId).toBe('HOU')
    expect(byId.get('2026:POST:AFC:WC:4-5')?.awayTeam?.teamId).toBe('LAC')

    // Divisional #1 seed has bye and hosts DIV:1; dependent sides remain TBD without inventing winners
    expect(byId.get('2026:POST:AFC:DIV:1')?.homeTeam?.teamId).toBe('KC')
    expect(byId.get('2026:POST:AFC:DIV:1')?.awayTeam).toBeNull()
    expect(byId.get('2026:POST:AFC:DIV:2')?.homeTeam).toBeNull()
    expect(byId.get('2026:POST:AFC:DIV:2')?.awayTeam).toBeNull()
    expect(byId.get('2026:POST:AFC:CONF')?.homeTeam).toBeNull()
    expect(byId.get('2026:POST:AFC:CONF')?.awayTeam).toBeNull()
    expect(byId.get('2026:POST:SB')?.awayTeam).toBeNull()
    expect(byId.get('2026:POST:SB')?.homeTeam).toBeNull()
    expect(byId.get('2026:POST:SB')?.isNeutralSite).toBe(true)

    // Blind later-round pick on TBD path is allowed: SB lists all 14 projected playoff teams as eligible
    expect(byId.get('2026:POST:SB')?.eligibleTeamIds).toHaveLength(14)
    expect(byId.get('2026:POST:AFC:CONF')?.eligibleTeamIds).toEqual([
      'KC',
      'BUF',
      'BAL',
      'HOU',
      'LAC',
      'PIT',
      'DEN',
    ])
  })

  test('advances Teams through Divisional, Conference, and Super Bowl using NFL reseeding and hosting rules', () => {
    const conferences = makeConferences(DEFAULT_AFC, DEFAULT_NFC)

    // AFC upsets: #7 DEN beats #2 BUF, #3 BAL beats #6 PIT, #5 LAC beats #4 HOU
    // Reseeding: #1 KC hosts lowest remaining (#7 DEN); #3 BAL (division champ) hosts #5 LAC (wild card)
    // Divisional upsets: #7 DEN beats #1 KC, #5 LAC beats #3 BAL
    // Conference: #5 LAC hosts #7 DEN (higher seed hosts)
    const picks = new Map<string, BracketCurrentPick>([
      makePick('2026:POST:AFC:WC:2-7', 'DEN'),
      makePick('2026:POST:AFC:WC:3-6', 'BAL'),
      makePick('2026:POST:AFC:WC:4-5', 'LAC'),
      makePick('2026:POST:AFC:DIV:1', 'DEN'),
      makePick('2026:POST:AFC:DIV:2', 'LAC'),
      makePick('2026:POST:AFC:CONF', 'LAC'),
      // NFC chalk: #2 PHI, #3 TB, #4 LAR -> DIV:1 #1 DET vs #4 LAR, DIV:2 #2 PHI vs #3 TB
      makePick('2026:POST:NFC:WC:2-7', 'PHI'),
      makePick('2026:POST:NFC:WC:3-6', 'TB'),
      makePick('2026:POST:NFC:WC:4-5', 'LAR'),
      makePick('2026:POST:NFC:DIV:1', 'DET'),
      makePick('2026:POST:NFC:DIV:2', 'PHI'),
      makePick('2026:POST:NFC:CONF', 'DET'),
    ])

    const bracket = deriveProjectedBracket({
      season: 2026,
      conferences,
      postseasonGames: [],
      currentBracketPicks: picks,
    })
    const byId = new Map(bracket.slots.map((s) => [s.gameId, s]))

    expect(byId.get('2026:POST:AFC:DIV:1')?.homeTeam?.teamId).toBe('KC')
    expect(byId.get('2026:POST:AFC:DIV:1')?.awayTeam?.teamId).toBe('DEN')
    expect(byId.get('2026:POST:AFC:DIV:2')?.homeTeam?.teamId).toBe('BAL')
    expect(byId.get('2026:POST:AFC:DIV:2')?.awayTeam?.teamId).toBe('LAC')
    expect(byId.get('2026:POST:AFC:CONF')?.homeTeam?.teamId).toBe('LAC')
    expect(byId.get('2026:POST:AFC:CONF')?.awayTeam?.teamId).toBe('DEN')

    expect(byId.get('2026:POST:NFC:DIV:1')?.homeTeam?.teamId).toBe('DET')
    expect(byId.get('2026:POST:NFC:DIV:1')?.awayTeam?.teamId).toBe('LAR')
    expect(byId.get('2026:POST:NFC:DIV:2')?.homeTeam?.teamId).toBe('PHI')
    expect(byId.get('2026:POST:NFC:DIV:2')?.awayTeam?.teamId).toBe('TB')
    expect(byId.get('2026:POST:NFC:CONF')?.homeTeam?.teamId).toBe('DET')
    expect(byId.get('2026:POST:NFC:CONF')?.awayTeam?.teamId).toBe('PHI')

    expect(byId.get('2026:POST:SB')?.awayTeam?.teamId).toBe('LAC')
    expect(byId.get('2026:POST:SB')?.homeTeam?.teamId).toBe('DET')
  })

  test('resolves guaranteed Divisional sides on partial Wild Card picks without inventing unpicked winners', () => {
    const conferences = makeConferences(DEFAULT_AFC, DEFAULT_NFC)

    // Only pick #7 DEN in WC:2-7 -> #7 is guaranteed to be the lowest remaining seed (DIV:1 away),
    // while DIV:2 remains TBD vs TBD because WC:3-6 and WC:4-5 are unpicked.
    const picks = new Map<string, BracketCurrentPick>([makePick('2026:POST:AFC:WC:2-7', 'DEN')])

    const bracket = deriveProjectedBracket({
      season: 2026,
      conferences,
      postseasonGames: [],
      currentBracketPicks: picks,
    })
    const byId = new Map(bracket.slots.map((s) => [s.gameId, s]))

    expect(byId.get('2026:POST:AFC:DIV:1')?.homeTeam?.teamId).toBe('KC')
    expect(byId.get('2026:POST:AFC:DIV:1')?.awayTeam?.teamId).toBe('DEN')
    expect(byId.get('2026:POST:AFC:DIV:2')?.homeTeam).toBeNull()
    expect(byId.get('2026:POST:AFC:DIV:2')?.awayTeam).toBeNull()
  })

  test('invalidates only downstream Current Picks whose own Matchup changed when an earlier Bracket Pick changes', () => {
    const conferences = makeConferences(DEFAULT_AFC, DEFAULT_NFC)

    // Initial chalk bracket across AFC and NFC
    const beforePicks = new Map<string, BracketCurrentPick>([
      makePick('2026:POST:AFC:WC:2-7', 'BUF', 'pk-afc-27'),
      makePick('2026:POST:AFC:WC:3-6', 'BAL', 'pk-afc-36'),
      makePick('2026:POST:AFC:WC:4-5', 'HOU', 'pk-afc-45'),
      makePick('2026:POST:AFC:DIV:1', 'KC', 'pk-afc-div1'),
      makePick('2026:POST:AFC:DIV:2', 'BUF', 'pk-afc-div2'),
      makePick('2026:POST:AFC:CONF', 'KC', 'pk-afc-conf'),
      makePick('2026:POST:NFC:WC:2-7', 'PHI', 'pk-nfc-27'),
      makePick('2026:POST:NFC:WC:3-6', 'TB', 'pk-nfc-36'),
      makePick('2026:POST:NFC:WC:4-5', 'LAR', 'pk-nfc-45'),
      makePick('2026:POST:NFC:DIV:1', 'DET', 'pk-nfc-div1'),
      makePick('2026:POST:NFC:DIV:2', 'PHI', 'pk-nfc-div2'),
      makePick('2026:POST:NFC:CONF', 'DET', 'pk-nfc-conf'),
      makePick('2026:POST:SB', 'KC', 'pk-sb'),
    ])

    // Flip AFC WC:4-5 from #4 HOU to #5 LAC:
    // - AFC DIV:1 changes (KC vs HOU -> KC vs LAC) -> invalidated!
    // - AFC DIV:2 stays BUF vs BAL -> PRESERVED!
    // - AFC CONF changes (KC vs BUF -> TBD vs BUF) -> invalidated!
    // - SB changes (KC vs DET -> TBD vs DET) -> invalidated!
    // - All NFC picks stay unchanged -> PRESERVED!
    const cascade = computeBracketInvalidationCascade({
      season: 2026,
      beforeConferences: conferences,
      afterConferences: conferences,
      postseasonGames: [],
      beforeBracketPicks: beforePicks,
      changedBracketPick: {
        gameId: '2026:POST:AFC:WC:4-5',
        pick: { pickId: 'pk-afc-45-new', teamId: 'LAC', createdAt: 2000 },
      },
    })

    expect(cascade.map((item) => item.gameId)).toEqual([
      '2026:POST:AFC:DIV:1',
      '2026:POST:AFC:CONF',
      '2026:POST:SB',
    ])
    expect(cascade.map((item) => item.pickId)).toEqual(['pk-afc-div1', 'pk-afc-conf', 'pk-sb'])
  })

  test('invalidates only affected slots when Playoff Projection seeds change from regular-season Picks', () => {
    const beforeConferences = makeConferences(DEFAULT_AFC, DEFAULT_NFC)

    // Swap AFC #2 BUF and #3 BAL only; AFC #4/#5 and all of NFC stay identical.
    const swappedAfc: Array<[string, string]> = [
      ['KC', 'Chiefs'],
      ['BAL', 'Ravens'],
      ['BUF', 'Bills'],
      ['HOU', 'Texans'],
      ['LAC', 'Chargers'],
      ['PIT', 'Steelers'],
      ['DEN', 'Broncos'],
    ]
    const afterConferences = makeConferences(swappedAfc, DEFAULT_NFC)

    const beforePicks = new Map<string, BracketCurrentPick>([
      makePick('2026:POST:AFC:WC:2-7', 'BUF', 'pk-afc-27'),
      makePick('2026:POST:AFC:WC:3-6', 'BAL', 'pk-afc-36'),
      makePick('2026:POST:AFC:WC:4-5', 'HOU', 'pk-afc-45'),
      makePick('2026:POST:AFC:DIV:1', 'KC', 'pk-afc-div1'),
      makePick('2026:POST:AFC:DIV:2', 'BUF', 'pk-afc-div2'),
      makePick('2026:POST:NFC:WC:2-7', 'PHI', 'pk-nfc-27'),
    ])

    const cascade = computeBracketInvalidationCascade({
      season: 2026,
      beforeConferences,
      afterConferences,
      postseasonGames: [],
      beforeBracketPicks: beforePicks,
    })

    // AFC WC:2-7 and WC:3-6 changed -> invalidated; AFC DIV:1 and DIV:2 become TBD -> invalidated.
    // AFC WC:4-5 (HOU vs LAC) and NFC WC:2-7 (PHI vs GB) are unchanged -> preserved!
    expect(cascade.map((item) => item.gameId)).toEqual([
      '2026:POST:AFC:WC:2-7',
      '2026:POST:AFC:WC:3-6',
      '2026:POST:AFC:DIV:1',
      '2026:POST:AFC:DIV:2',
    ])
  })

  test('invalidates eliminated blind picks on TBD slots and excludes eliminated Teams from later-round eligibility', () => {
    const conferences = makeConferences(DEFAULT_AFC, DEFAULT_NFC)

    // Blind-pick #5 LAC on DIV:2 (which is TBD@TBD), then pick #4 HOU in WC:4-5 (eliminating LAC).
    // Even though DIV:2 remains TBD@TBD (other WC games unpicked), LAC is eliminated and must be invalidated.
    const beforePicks = new Map<string, BracketCurrentPick>([
      makePick('2026:POST:AFC:DIV:2', 'LAC', 'pk-blind-div2'),
    ])

    const cascade = computeBracketInvalidationCascade({
      season: 2026,
      beforeConferences: conferences,
      afterConferences: conferences,
      postseasonGames: [],
      beforeBracketPicks: beforePicks,
      changedBracketPick: {
        gameId: '2026:POST:AFC:WC:4-5',
        pick: { pickId: 'pk-wc-45', teamId: 'HOU', createdAt: 2000 },
      },
    })

    expect(cascade.map((item) => item.gameId)).toEqual(['2026:POST:AFC:DIV:2'])

    // With WC:4-5 picked as #4 HOU, #5 LAC is excluded from CONF and SB eligible teams too.
    const afterBracket = deriveProjectedBracket({
      season: 2026,
      conferences,
      postseasonGames: [],
      currentBracketPicks: new Map([makePick('2026:POST:AFC:WC:4-5', 'HOU')]),
    })
    const byId = new Map(afterBracket.slots.map((s) => [s.gameId, s]))
    expect(byId.get('2026:POST:AFC:CONF')?.eligibleTeamIds).not.toContain('LAC')
    expect(byId.get('2026:POST:SB')?.eligibleTeamIds).not.toContain('LAC')
    expect(byId.get('2026:POST:AFC:CONF')?.eligibleTeamIds).toContain('HOU')
  })
})

describe('Progressive actuals, actual winner advancement, and postseason grading', () => {
  test('replaces projected sides progressively and independently with actual sides while preserving Game identity', () => {
    const conferences = makeConferences(DEFAULT_AFC, DEFAULT_NFC)

    // Actual AFC WC:2-7 has only home BUF set (away still projected DEN);
    // Actual AFC DIV:1 has home KC set while away is projected from picks (or TBD when unpicked).
    const bracketWithPicks = deriveProjectedBracket({
      season: 2026,
      conferences,
      postseasonGames: [
        {
          gameId: '2026:POST:AFC:WC:2-7',
          kickoffAt: null,
          actualHomeTeamId: 'BUF',
          actualAwayTeamId: null,
          result: null,
        },
        {
          gameId: '2026:POST:AFC:DIV:1',
          kickoffAt: null,
          actualHomeTeamId: 'KC',
          actualAwayTeamId: null,
          result: null,
        },
      ],
      currentBracketPicks: new Map([
        makePick('2026:POST:AFC:WC:2-7', 'BUF'),
        makePick('2026:POST:AFC:WC:3-6', 'BAL'),
        makePick('2026:POST:AFC:WC:4-5', 'HOU'),
      ]),
    })
    const byIdWithPicks = new Map(bracketWithPicks.slots.map((s) => [s.gameId, s]))

    const wc27 = byIdWithPicks.get('2026:POST:AFC:WC:2-7')!
    expect(wc27.gameId).toBe('2026:POST:AFC:WC:2-7')
    expect(wc27.homeTeam?.teamId).toBe('BUF')
    expect(wc27.homeTeamSource).toBe('actual')
    expect(wc27.awayTeam?.teamId).toBe('DEN')
    expect(wc27.awayTeamSource).toBe('projected')

    const div1 = byIdWithPicks.get('2026:POST:AFC:DIV:1')!
    expect(div1.homeTeam?.teamId).toBe('KC')
    expect(div1.homeTeamSource).toBe('actual')
    expect(div1.awayTeam?.teamId).toBe('HOU')
    expect(div1.awayTeamSource).toBe('projected')

    // With no WC picks, AFC DIV:1 has actual home KC beside a TBD away side
    const bracketUnpicked = deriveProjectedBracket({
      season: 2026,
      conferences,
      postseasonGames: [
        {
          gameId: '2026:POST:AFC:DIV:1',
          kickoffAt: null,
          actualHomeTeamId: 'KC',
          actualAwayTeamId: null,
          result: null,
        },
      ],
      currentBracketPicks: new Map(),
    })
    const div1Unpicked = bracketUnpicked.slots.find((s) => s.gameId === '2026:POST:AFC:DIV:1')!
    expect(div1Unpicked.homeTeam?.teamId).toBe('KC')
    expect(div1Unpicked.homeTeamSource).toBe('actual')
    expect(div1Unpicked.awayTeam).toBeNull()
    expect(div1Unpicked.awayTeamSource).toBeNull()

    // When an actual home team collides with the opposite projected away team, the colliding projected side becomes TBD
    const bracketCollision = deriveProjectedBracket({
      season: 2026,
      conferences,
      postseasonGames: [
        {
          gameId: '2026:POST:AFC:WC:2-7',
          kickoffAt: null,
          actualHomeTeamId: 'DEN', // DEN is projected #7 away in DEFAULT_AFC
          actualAwayTeamId: null,
          result: null,
        },
      ],
      currentBracketPicks: new Map(),
    })
    const wc27Collision = bracketCollision.slots.find((s) => s.gameId === '2026:POST:AFC:WC:2-7')!
    expect(wc27Collision.homeTeam?.teamId).toBe('DEN')
    expect(wc27Collision.homeTeamSource).toBe('actual')
    expect(wc27Collision.awayTeam).toBeNull()
    expect(wc27Collision.awayTeamSource).toBeNull()
  })

  test('advances actual winners through fixed rows with NFL reseeding and division-champion hosting priority', () => {
    const conferences = makeConferences(DEFAULT_AFC, DEFAULT_NFC)

    // Actual Wild Card field set; actual WC results:
    // #2 BUF beats #7 DEN, #3 BAL beats #6 PIT, #5 LAC upsets #4 HOU.
    // Actual Divisional results: #5 LAC upsets #1 KC in DIV:1; #2 BUF beats #3 BAL in DIV:2.
    // Notice ref_game for DIV:2 and CONF have NULL teams — actual winners must still advance!
    // In AFC CONF, #2 BUF (division champion) MUST host #5 LAC (non-division champion).
    const bracket = deriveProjectedBracket({
      season: 2026,
      conferences,
      postseasonGames: [
        {
          gameId: '2026:POST:AFC:WC:2-7',
          kickoffAt: null,
          actualHomeTeamId: 'BUF',
          actualAwayTeamId: 'DEN',
          result: { status: 'final', winningTeamId: 'BUF', homeScore: 24, awayScore: 17 },
        },
        {
          gameId: '2026:POST:AFC:WC:3-6',
          kickoffAt: null,
          actualHomeTeamId: 'BAL',
          actualAwayTeamId: 'PIT',
          result: { status: 'final', winningTeamId: 'BAL', homeScore: 20, awayScore: 13 },
        },
        {
          gameId: '2026:POST:AFC:WC:4-5',
          kickoffAt: null,
          actualHomeTeamId: 'HOU',
          actualAwayTeamId: 'LAC',
          result: { status: 'final', winningTeamId: 'LAC', homeScore: 17, awayScore: 27 },
        },
        {
          gameId: '2026:POST:AFC:DIV:1',
          kickoffAt: null,
          actualHomeTeamId: 'KC',
          actualAwayTeamId: null,
          result: { status: 'final', winningTeamId: 'LAC', homeScore: 23, awayScore: 26 },
        },
        {
          gameId: '2026:POST:AFC:DIV:2',
          kickoffAt: null,
          actualHomeTeamId: null,
          actualAwayTeamId: null,
          result: { status: 'final', winningTeamId: 'BUF', homeScore: 28, awayScore: 25 },
        },
        {
          gameId: '2026:POST:AFC:CONF',
          kickoffAt: null,
          actualHomeTeamId: null,
          actualAwayTeamId: null,
          result: { status: 'final', winningTeamId: 'BUF', homeScore: 30, awayScore: 21 },
        },
      ],
      // Player had picked chalk (HOU over LAC, KC over HOU), completely diverged from actuals
      currentBracketPicks: new Map([
        makePick('2026:POST:AFC:WC:4-5', 'HOU'),
        makePick('2026:POST:AFC:DIV:1', 'KC'),
      ]),
      isBracketLocked: true,
    })

    const byId = new Map(bracket.slots.map((s) => [s.gameId, s]))

    // DIV:1 actual: #1 KC hosts #5 LAC
    expect(byId.get('2026:POST:AFC:DIV:1')?.homeTeam?.teamId).toBe('KC')
    expect(byId.get('2026:POST:AFC:DIV:1')?.homeTeamSource).toBe('actual')
    expect(byId.get('2026:POST:AFC:DIV:1')?.awayTeam?.teamId).toBe('LAC')
    expect(byId.get('2026:POST:AFC:DIV:1')?.awayTeamSource).toBe('actual')

    // DIV:2 actual: #2 BUF hosts #3 BAL
    expect(byId.get('2026:POST:AFC:DIV:2')?.homeTeam?.teamId).toBe('BUF')
    expect(byId.get('2026:POST:AFC:DIV:2')?.homeTeamSource).toBe('actual')
    expect(byId.get('2026:POST:AFC:DIV:2')?.awayTeam?.teamId).toBe('BAL')
    expect(byId.get('2026:POST:AFC:DIV:2')?.awayTeamSource).toBe('actual')

    // AFC CONF actual: #2 BUF (div champ) hosts #5 LAC (wild card)
    expect(byId.get('2026:POST:AFC:CONF')?.homeTeam?.teamId).toBe('BUF')
    expect(byId.get('2026:POST:AFC:CONF')?.homeTeamSource).toBe('actual')
    expect(byId.get('2026:POST:AFC:CONF')?.awayTeam?.teamId).toBe('LAC')
    expect(byId.get('2026:POST:AFC:CONF')?.awayTeamSource).toBe('actual')

    // Super Bowl: AFC actual winner BUF advances to away side while NFC side remains TBD
    expect(byId.get('2026:POST:SB')?.awayTeam?.teamId).toBe('BUF')
    expect(byId.get('2026:POST:SB')?.awayTeamSource).toBe('actual')
    expect(byId.get('2026:POST:SB')?.homeTeam).toBeNull()
    expect(byId.get('2026:POST:SB')?.homeTeamSource).toBeNull()
  })

  test('resolves guaranteed actual Divisional host on partial Wild Card results beside projected or TBD away side', () => {
    const conferences = makeConferences(DEFAULT_AFC, DEFAULT_NFC)

    // Actual WC field set; WC:2-7 (BUF wins) and WC:4-5 (LAC wins) are final, WC:3-6 (BAL vs PIT) is unplayed.
    // Regardless of whether BAL (#3) or PIT (#6) wins WC:3-6, #2 BUF is guaranteed to host DIV:2!
    const games = [
      {
        gameId: '2026:POST:AFC:WC:2-7',
        kickoffAt: null,
        actualHomeTeamId: 'BUF',
        actualAwayTeamId: 'DEN',
        result: { status: 'final' as const, winningTeamId: 'BUF', homeScore: 24, awayScore: 17 },
      },
      {
        gameId: '2026:POST:AFC:WC:3-6',
        kickoffAt: null,
        actualHomeTeamId: 'BAL',
        actualAwayTeamId: 'PIT',
        result: null,
      },
      {
        gameId: '2026:POST:AFC:WC:4-5',
        kickoffAt: null,
        actualHomeTeamId: 'HOU',
        actualAwayTeamId: 'LAC',
        result: { status: 'final' as const, winningTeamId: 'LAC', homeScore: 17, awayScore: 27 },
      },
      {
        gameId: '2026:POST:AFC:DIV:1',
        kickoffAt: null,
        actualHomeTeamId: 'KC',
        actualAwayTeamId: null,
        result: null,
      },
    ]

    // With Player's pick of BAL in WC:3-6: DIV:2 is actual BUF vs projected BAL; DIV:1 is actual KC vs projected LAC
    const withPick = deriveProjectedBracket({
      season: 2026,
      conferences,
      postseasonGames: games,
      currentBracketPicks: new Map([makePick('2026:POST:AFC:WC:3-6', 'BAL')]),
      isBracketLocked: true,
    })
    const withPickById = new Map(withPick.slots.map((s) => [s.gameId, s]))
    expect(withPickById.get('2026:POST:AFC:DIV:2')?.homeTeam?.teamId).toBe('BUF')
    expect(withPickById.get('2026:POST:AFC:DIV:2')?.homeTeamSource).toBe('actual')
    expect(withPickById.get('2026:POST:AFC:DIV:2')?.awayTeam?.teamId).toBe('BAL')
    expect(withPickById.get('2026:POST:AFC:DIV:2')?.awayTeamSource).toBe('projected')

    // Without a WC:3-6 pick: DIV:2 is actual BUF vs TBD!
    const withoutPick = deriveProjectedBracket({
      season: 2026,
      conferences,
      postseasonGames: games,
      currentBracketPicks: new Map(),
      isBracketLocked: true,
    })
    const withoutPickById = new Map(withoutPick.slots.map((s) => [s.gameId, s]))
    expect(withoutPickById.get('2026:POST:AFC:DIV:2')?.homeTeam?.teamId).toBe('BUF')
    expect(withoutPickById.get('2026:POST:AFC:DIV:2')?.homeTeamSource).toBe('actual')
    expect(withoutPickById.get('2026:POST:AFC:DIV:2')?.awayTeam).toBeNull()
    expect(withoutPickById.get('2026:POST:AFC:DIV:2')?.awayTeamSource).toBeNull()
  })

  test('prevents a non-division champion from hosting while a division champion remains', () => {
    const divChamp = {
      teamId: 'HOU',
      shortName: 'Texans',
      fullName: 'Houston Texans',
      conference: 'AFC' as const,
      seed: 4,
      isDivisionWinner: true,
    }
    const wildCard = {
      teamId: 'LAC',
      shortName: 'Chargers',
      fullName: 'Los Angeles Chargers',
      conference: 'AFC' as const,
      seed: 5,
      isDivisionWinner: false,
    }
    // Even if a non-division champion somehow carried a lower seed number, division champion still hosts
    const hypotheticalLowSeedWildCard = { ...wildCard, seed: 2 }
    expect(compareHostingPriority(divChamp, wildCard)).toBeLessThan(0)
    expect(compareHostingPriority(divChamp, hypotheticalLowSeedWildCard)).toBeLessThan(0)
  })

  test('derives per-cell Grades and postseason W-L-A following Bracket Lock closure semantics', () => {
    const conferences = makeConferences(DEFAULT_AFC, DEFAULT_NFC)
    const picks = new Map<string, BracketCurrentPick>([
      makePick('2026:POST:AFC:WC:2-7', 'BUF'), // actual winner BUF -> 1
      makePick('2026:POST:AFC:WC:4-5', 'HOU'), // actual winner LAC -> 0 (losing participant)
      makePick('2026:POST:AFC:CONF', 'BUF'), // actual winner BUF over LAC (opponent differed from projected KC) -> 1
      makePick('2026:POST:SB', 'BAL'), // actual SB BUF vs DET (winner BUF) -> 0 (non-participant)
      // All other 9 slots blank!
    ])

    // Before Bracket Lock (no results yet): 4 pending, 0 absent (blanks are unpicked, not Absent)
    const beforeLock = deriveProjectedBracket({
      season: 2026,
      conferences,
      postseasonGames: [],
      currentBracketPicks: picks,
      isBracketLocked: false,
    })
    const beforeRecord = summarizeBracketRecord(beforeLock.slots)
    expect(beforeRecord).toEqual({
      wins: 0,
      losses: 0,
      absent: 0,
      pending: 4,
      points: 0,
      attempted: 0,
      accuracy: null,
    })

    // Immediately after Bracket Lock (no results yet): 4 pending, 9 Absent!
    const lockedNoResults = deriveProjectedBracket({
      season: 2026,
      conferences,
      postseasonGames: [],
      currentBracketPicks: picks,
      isBracketLocked: true,
    })
    const lockedNoResultsRecord = summarizeBracketRecord(lockedNoResults.slots)
    expect(lockedNoResultsRecord).toEqual({
      wins: 0,
      losses: 0,
      absent: 9,
      pending: 4,
      points: 0,
      attempted: 0,
      accuracy: null,
    })

    // After Results arrive: 2 wins (incl. diverged-opponent AFC CONF), 2 losses (losing + non-participant), 9 Absent
    const withResults = deriveProjectedBracket({
      season: 2026,
      conferences,
      postseasonGames: [
        {
          gameId: '2026:POST:AFC:WC:2-7',
          kickoffAt: null,
          actualHomeTeamId: 'BUF',
          actualAwayTeamId: 'DEN',
          result: { status: 'final', winningTeamId: 'BUF', homeScore: 24, awayScore: 17 },
        },
        {
          gameId: '2026:POST:AFC:WC:4-5',
          kickoffAt: null,
          actualHomeTeamId: 'HOU',
          actualAwayTeamId: 'LAC',
          result: { status: 'final', winningTeamId: 'LAC', homeScore: 20, awayScore: 27 },
        },
        {
          gameId: '2026:POST:AFC:CONF',
          kickoffAt: null,
          actualHomeTeamId: 'BUF',
          actualAwayTeamId: 'LAC',
          result: { status: 'final', winningTeamId: 'BUF', homeScore: 30, awayScore: 21 },
        },
        {
          gameId: '2026:POST:SB',
          kickoffAt: null,
          actualHomeTeamId: 'DET',
          actualAwayTeamId: 'BUF',
          result: { status: 'final', winningTeamId: 'BUF', homeScore: 27, awayScore: 31 },
        },
      ],
      currentBracketPicks: picks,
      isBracketLocked: true,
    })
    const byId = new Map(withResults.slots.map((s) => [s.gameId, s]))
    expect(byId.get('2026:POST:AFC:WC:2-7')?.grade).toBe(1)
    expect(byId.get('2026:POST:AFC:WC:4-5')?.grade).toBe(0)
    expect(byId.get('2026:POST:AFC:CONF')?.grade).toBe(1)
    expect(byId.get('2026:POST:SB')?.grade).toBe(0)
    expect(byId.get('2026:POST:NFC:WC:2-7')?.grade).toBeNull()
    expect(byId.get('2026:POST:NFC:WC:2-7')?.outcomeKind).toBe('absent')

    const finalRecord = summarizeBracketRecord(withResults.slots)
    expect(finalRecord).toEqual({
      wins: 2,
      losses: 2,
      absent: 9,
      pending: 0,
      points: 2,
      attempted: 4,
      accuracy: 0.5,
    })
  })
})
