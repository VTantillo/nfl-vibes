import { ulid } from 'ulid'

import {
  dbRefDivision,
  dbRefTeam,
  dbRefDivisionTeam,
  type NewRefTeam,
  type NewRefDivisionTeam,
  type NewRefDivision,
  type NewRefGame,
  dbRefGame,
  type NewGameResult,
  dbGameResult,
} from '../db/schema'

export const dbTeams: Record<string, NewRefTeam> = {
  ari: {
    name: 'Cardinals',
    fullName: 'Arizona Cardinals',
    id: 'ARI',
  },
  atl: {
    name: 'Atlanta Falcons',
    fullName: 'Falcons',
    id: 'ATL',
  },
  bal: {
    name: 'Ravens',
    fullName: 'Baltimore Ravens',
    id: 'BAL',
  },
  buf: {
    name: 'Bills',
    fullName: 'Buffalo Bills',
    id: 'BUF',
  },
  car: {
    name: 'Panthers',
    fullName: 'Carolina Panthers',
    id: 'CAR',
  },
  chi: {
    name: 'Bears',
    fullName: 'Chicago Bears',
    id: 'CHI',
  },
  cin: {
    name: 'Bengals',
    fullName: 'Cincinnati Bengals',
    id: 'CIN',
  },
  cle: {
    name: 'Browns',
    fullName: 'Cleveland Browns',
    id: 'CLE',
  },
  dal: {
    name: 'Cowboys',
    fullName: 'Dallas Cowboys',
    id: 'DAL',
  },
  den: {
    name: 'Broncos',
    fullName: 'Denver Broncos',
    id: 'DEN',
  },
  det: {
    name: 'Lions',
    fullName: 'Detroit Lions',
    id: 'DET',
  },
  gb: {
    name: 'Packers',
    fullName: 'Green Bay Packers',
    id: 'GB',
  },
  hou: {
    name: 'Texans',
    fullName: 'Houston Texans',
    id: 'HOU',
  },
  ind: {
    name: 'Colts',
    fullName: 'Indianapolis Colts',
    id: 'IND',
  },
  jax: {
    name: 'Jaguars',
    fullName: 'Jacksonville Jaguars',
    id: 'JAX',
  },
  kc: {
    name: 'Chiefs',
    fullName: 'Kansas City Chiefs',
    id: 'KC',
  },
  lv: {
    name: 'Raiders',
    fullName: 'Las Vegas Raiders',
    id: 'LV',
  },
  lac: {
    name: 'Chargers',
    fullName: 'Los Angeles Chargers',
    id: 'LAC',
  },
  lar: {
    name: 'Rams',
    fullName: 'Los Angeles Rams',
    id: 'LAR',
  },
  mia: {
    name: 'Dolphins',
    fullName: 'Miami Dolphins',
    id: 'MIA',
  },
  min: {
    name: 'Vikings',
    fullName: 'Minnesota Vikings',
    id: 'MIN',
  },
  ne: {
    name: 'Patriots',
    fullName: 'New England Patriots',
    id: 'NE',
  },
  no: {
    name: 'Saints',
    fullName: 'New Orleans Saints',
    id: 'NO',
  },
  nyg: {
    name: 'Giants',
    fullName: 'New York Giants',
    id: 'NYG',
  },
  nyj: {
    name: 'Jets',
    fullName: 'New York Jets',
    id: 'NYJ',
  },
  phi: {
    name: 'Eagles',
    fullName: 'Philadelphia Eagles',
    id: 'PHI',
  },
  pit: {
    name: 'Steelers',
    fullName: 'Pittsburgh Steelers',
    id: 'PIT',
  },
  sf: {
    name: '49ers',
    fullName: 'San Francisco 49ers',
    id: 'SF',
  },
  sea: {
    name: 'Seahawks',
    fullName: 'Seattle Seahawks',
    id: 'SEA',
  },
  tb: {
    name: 'Buccaneers',
    fullName: 'Tampa Bay Buccaneers',
    id: 'TB',
  },
  ten: {
    name: 'Titans',
    fullName: 'Tennessee Titans',
    id: 'TEN',
  },
  wsh: {
    name: 'Commanders',
    fullName: 'Washington Commanders',
    id: 'WSH',
  },
}

export const dbDivisions: Record<string, NewRefDivision> = {
  'afc-east': {
    id: 'afc-east',
    name: 'AFC East',
    conference: 'AFC',
  },
  'afc-north': {
    id: 'afc-north',
    name: 'AFC North',
    conference: 'AFC',
  },
  'afc-south': {
    id: 'afc-south',
    name: 'AFC South',
    conference: 'AFC',
  },
  'afc-west': {
    id: 'afc-west',
    name: 'AFC West',
    conference: 'AFC',
  },
  'nfc-east': {
    id: 'nfc-east',
    name: 'NFC East',
    conference: 'NFC',
  },
  'nfc-north': {
    id: 'nfc-north',
    name: 'NFC North',
    conference: 'NFC',
  },
  'nfc-south': {
    id: 'nfc-south',
    name: 'NFC South',
    conference: 'NFC',
  },
  'nfc-west': {
    id: 'nfc-west',
    name: 'NFC West',
    conference: 'NFC',
  },
}

export const dbDivisionTeams: Array<NewRefDivisionTeam> = [
  // AFC East
  { id: ulid(), divisionId: dbDivisions['afc-east']!.id, teamId: dbTeams['buf']!.id },
  { id: ulid(), divisionId: dbDivisions['afc-east']!.id, teamId: dbTeams['ne']!.id },
  { id: ulid(), divisionId: dbDivisions['afc-east']!.id, teamId: dbTeams['nyj']!.id },
  { id: ulid(), divisionId: dbDivisions['afc-east']!.id, teamId: dbTeams['mia']!.id },

  // AFC North
  { id: ulid(), divisionId: dbDivisions['afc-north']!.id, teamId: dbTeams['pit']!.id },
  { id: ulid(), divisionId: dbDivisions['afc-north']!.id, teamId: dbTeams['cin']!.id },
  { id: ulid(), divisionId: dbDivisions['afc-north']!.id, teamId: dbTeams['cle']!.id },
  { id: ulid(), divisionId: dbDivisions['afc-north']!.id, teamId: dbTeams['bal']!.id },

  // AFC South
  { id: ulid(), divisionId: dbDivisions['afc-south']!.id, teamId: dbTeams['jax']!.id },
  { id: ulid(), divisionId: dbDivisions['afc-south']!.id, teamId: dbTeams['hou']!.id },
  { id: ulid(), divisionId: dbDivisions['afc-south']!.id, teamId: dbTeams['ind']!.id },
  { id: ulid(), divisionId: dbDivisions['afc-south']!.id, teamId: dbTeams['ten']!.id },

  // AFC WEST
  { id: ulid(), divisionId: dbDivisions['afc-west']!.id, teamId: dbTeams['den']!.id },
  { id: ulid(), divisionId: dbDivisions['afc-west']!.id, teamId: dbTeams['kc']!.id },
  { id: ulid(), divisionId: dbDivisions['afc-west']!.id, teamId: dbTeams['lv']!.id },
  { id: ulid(), divisionId: dbDivisions['afc-west']!.id, teamId: dbTeams['lac']!.id },

  // NFC East
  { id: ulid(), divisionId: dbDivisions['nfc-east']!.id, teamId: dbTeams['nyg']!.id },
  { id: ulid(), divisionId: dbDivisions['nfc-east']!.id, teamId: dbTeams['dal']!.id },
  { id: ulid(), divisionId: dbDivisions['nfc-east']!.id, teamId: dbTeams['wsh']!.id },
  { id: ulid(), divisionId: dbDivisions['nfc-east']!.id, teamId: dbTeams['phi']!.id },

  // NFC North
  { id: ulid(), divisionId: dbDivisions['nfc-north']!.id, teamId: dbTeams['min']!.id },
  { id: ulid(), divisionId: dbDivisions['nfc-north']!.id, teamId: dbTeams['chi']!.id },
  { id: ulid(), divisionId: dbDivisions['nfc-north']!.id, teamId: dbTeams['det']!.id },
  { id: ulid(), divisionId: dbDivisions['nfc-north']!.id, teamId: dbTeams['gb']!.id },

  // NFC South
  { id: ulid(), divisionId: dbDivisions['nfc-south']!.id, teamId: dbTeams['car']!.id },
  { id: ulid(), divisionId: dbDivisions['nfc-south']!.id, teamId: dbTeams['tb']!.id },
  { id: ulid(), divisionId: dbDivisions['nfc-south']!.id, teamId: dbTeams['atl']!.id },
  { id: ulid(), divisionId: dbDivisions['nfc-south']!.id, teamId: dbTeams['no']!.id },

  // NFC WEST
  { id: ulid(), divisionId: dbDivisions['nfc-west']!.id, teamId: dbTeams['sf']!.id },
  { id: ulid(), divisionId: dbDivisions['nfc-west']!.id, teamId: dbTeams['sea']!.id },
  { id: ulid(), divisionId: dbDivisions['nfc-west']!.id, teamId: dbTeams['lar']!.id },
  { id: ulid(), divisionId: dbDivisions['nfc-west']!.id, teamId: dbTeams['ari']!.id },
]
