import type { NewGameResult } from '../db/schema'
import { dbTeams } from './ref-data'
import { dbGames } from './schedule'

const getGameId = (week: number, awayTeam: keyof typeof dbTeams, homeTeam: keyof typeof dbTeams) =>
  dbGames.find(
    (game) =>
      game.week === week &&
      game.awayTeamId === dbTeams[awayTeam]!.id &&
      game.homeTeamId === dbTeams[homeTeam]!.id,
  )!.id

// The backfill notebook records only the winner, not the score. These rows use
// a 1–0 placeholder so the winner is preserved until real scores are synced.
const getWinnerOnlyResult = (
  week: number,
  awayTeam: keyof typeof dbTeams,
  homeTeam: keyof typeof dbTeams,
  winner: keyof typeof dbTeams,
) => {
  const winningTeamId = dbTeams[winner]!.id

  return {
    id: getGameId(week, awayTeam, homeTeam),
    winningTeamId,
    homeScore: winningTeamId === dbTeams[homeTeam]!.id ? 1 : 0,
    awayScore: winningTeamId === dbTeams[awayTeam]!.id ? 1 : 0,
  }
}

export const gameResults = [
  // Week 1
  {
    id: getGameId(1, 'ne', 'sea'),
    winningTeamId: dbTeams['sea']!.id,
    homeScore: 13,
    awayScore: 10,
  },
  {
    id: getGameId(1, 'sf', 'lar'),
    winningTeamId: dbTeams['sf']!.id,
    homeScore: 7,
    awayScore: 27,
  },
  {
    id: getGameId(1, 'chi', 'car'),
    winningTeamId: dbTeams['chi']!.id,
    homeScore: 37,
    awayScore: 59,
  },
  {
    id: getGameId(1, 'tb', 'cin'),
    winningTeamId: dbTeams['cin']!.id,
    homeScore: 33,
    awayScore: 27,
  },
  {
    id: getGameId(1, 'no', 'det'),
    winningTeamId: dbTeams['det']!.id,
    homeScore: 31,
    awayScore: 30,
  },
  {
    id: getGameId(1, 'buf', 'hou'),
    winningTeamId: dbTeams['buf']!.id,
    homeScore: 31,
    awayScore: 36,
  },
  {
    id: getGameId(1, 'bal', 'ind'),
    winningTeamId: dbTeams['bal']!.id,
    homeScore: 23,
    awayScore: 41,
  },
  {
    id: getGameId(1, 'cle', 'jax'),
    winningTeamId: dbTeams['jax']!.id,
    homeScore: 34,
    awayScore: 10,
  },
  {
    id: getGameId(1, 'atl', 'pit'),
    winningTeamId: dbTeams['pit']!.id,
    homeScore: 20,
    awayScore: 13,
  },
  {
    id: getGameId(1, 'nyj', 'ten'),
    winningTeamId: dbTeams['nyj']!.id,
    homeScore: 10,
    awayScore: 23,
  },
  {
    id: getGameId(1, 'ari', 'lac'),
    winningTeamId: dbTeams['ari']!.id,
    homeScore: 14,
    awayScore: 26,
  },
  {
    id: getGameId(1, 'mia', 'lv'),
    winningTeamId: dbTeams['lv']!.id,
    homeScore: 27,
    awayScore: 13,
  },
  {
    id: getGameId(1, 'gb', 'min'),
    winningTeamId: dbTeams['min']!.id,
    homeScore: 39,
    awayScore: 22,
  },
  {
    id: getGameId(1, 'wsh', 'phi'),
    winningTeamId: dbTeams['phi']!.id,
    homeScore: 24,
    awayScore: 22,
  },
  {
    id: getGameId(1, 'dal', 'nyg'),
    winningTeamId: dbTeams['nyg']!.id,
    homeScore: 28,
    awayScore: 20,
  },
  {
    id: getGameId(1, 'den', 'kc'),
    winningTeamId: dbTeams['kc']!.id,
    homeScore: 31,
    awayScore: 10,
  },

  // Week 2
  {
    id: getGameId(2, 'det', 'buf'),
    winningTeamId: dbTeams['buf']!.id,
    homeScore: 41,
    awayScore: 31,
  },
  {
    id: getGameId(2, 'car', 'atl'),
    winningTeamId: dbTeams['car']!.id,
    homeScore: 3,
    awayScore: 34,
  },
  {
    id: getGameId(2, 'no', 'bal'),
    winningTeamId: dbTeams['no']!.id,
    homeScore: 17,
    awayScore: 24,
  },
  {
    id: getGameId(2, 'min', 'chi'),
    winningTeamId: dbTeams['min']!.id,
    homeScore: 3,
    awayScore: 9,
  },
  {
    id: getGameId(2, 'cin', 'hou'),
    winningTeamId: dbTeams['cin']!.id,
    homeScore: 6,
    awayScore: 20,
  },
  {
    id: getGameId(2, 'pit', 'ne'),
    winningTeamId: dbTeams['ne']!.id,
    homeScore: 20,
    awayScore: 3,
  },
  {
    id: getGameId(2, 'gb', 'nyj'),
    winningTeamId: dbTeams['gb']!.id,
    homeScore: 17,
    awayScore: 20,
  },
  {
    id: getGameId(2, 'cle', 'tb'),
    winningTeamId: dbTeams['cle']!.id,
    homeScore: 19,
    awayScore: 23,
  },
  {
    id: getGameId(2, 'phi', 'ten'),
    winningTeamId: dbTeams['phi']!.id,
    homeScore: 20,
    awayScore: 24,
  },
  {
    id: getGameId(2, 'jax', 'den'),
    winningTeamId: dbTeams['den']!.id,
    homeScore: 20,
    awayScore: 13,
  },
  {
    id: getGameId(2, 'lv', 'lac'),
    winningTeamId: dbTeams['lv']!.id,
    homeScore: 14,
    awayScore: 26,
  },
  {
    id: getGameId(2, 'sea', 'ari'),
    winningTeamId: dbTeams['sea']!.id,
    homeScore: 7,
    awayScore: 31,
  },
  {
    id: getGameId(2, 'wsh', 'dal'),
    winningTeamId: dbTeams['dal']!.id,
    homeScore: 37,
    awayScore: 20,
  },
  {
    id: getGameId(2, 'mia', 'sf'),
    winningTeamId: dbTeams['sf']!.id,
    homeScore: 35,
    awayScore: 13,
  },
  {
    id: getGameId(2, 'ind', 'kc'),
    winningTeamId: dbTeams['kc']!.id,
    homeScore: 33,
    awayScore: 30,
  },
  {
    id: getGameId(2, 'nyg', 'lar'),
    winningTeamId: dbTeams['lar']!.id,
    homeScore: 28,
    awayScore: 6,
  },

  // Week 3
  {
    id: getGameId(3, 'atl', 'gb'),
    winningTeamId: dbTeams['atl']!.id,
    homeScore: 14,
    awayScore: 35,
  },
  {
    id: getGameId(3, 'lac', 'buf'),
    winningTeamId: dbTeams['buf']!.id,
    homeScore: 24,
    awayScore: 16,
  },
  {
    id: getGameId(3, 'car', 'cle'),
    winningTeamId: dbTeams['cle']!.id,
    homeScore: 21,
    awayScore: 18,
  },
  {
    id: getGameId(3, 'nyj', 'det'),
    winningTeamId: dbTeams['det']!.id,
    homeScore: 31,
    awayScore: 24,
  },
  {
    id: getGameId(3, 'hou', 'ind'),
    winningTeamId: dbTeams['ind']!.id,
    homeScore: 19,
    awayScore: 17,
  },
  {
    id: getGameId(3, 'ne', 'jax'),
    winningTeamId: dbTeams['jax']!.id,
    homeScore: 35,
    awayScore: 6,
  },
  {
    id: getGameId(3, 'kc', 'mia'),
    winningTeamId: dbTeams['kc']!.id,
    homeScore: 10,
    awayScore: 24,
  },
  {
    id: getGameId(3, 'ten', 'nyg'),
    winningTeamId: dbTeams['nyg']!.id,
    homeScore: 12,
    awayScore: 7,
  },
  {
    id: getGameId(3, 'cin', 'pit'),
    winningTeamId: dbTeams['pit']!.id,
    homeScore: 30,
    awayScore: 27,
  },
  {
    id: getGameId(3, 'sea', 'wsh'),
    winningTeamId: dbTeams['wsh']!.id,
    homeScore: 33,
    awayScore: 31,
  },
  {
    id: getGameId(3, 'ari', 'sf'),
    winningTeamId: dbTeams['sf']!.id,
    homeScore: 36,
    awayScore: 30,
  },
  {
    id: getGameId(3, 'min', 'tb'),
    winningTeamId: dbTeams['min']!.id,
    homeScore: 16,
    awayScore: 23,
  },
  {
    id: getGameId(3, 'bal', 'dal'),
    winningTeamId: dbTeams['bal']!.id,
    homeScore: 31,
    awayScore: 34,
  },
  {
    id: getGameId(3, 'lv', 'no'),
    winningTeamId: dbTeams['lv']!.id,
    homeScore: 27,
    awayScore: 35,
  },
  {
    id: getGameId(3, 'lar', 'den'),
    winningTeamId: dbTeams['den']!.id,
    homeScore: 30,
    awayScore: 26,
  },
  {
    id: getGameId(3, 'phi', 'chi'),
    winningTeamId: dbTeams['chi']!.id,
    homeScore: 27,
    awayScore: 7,
  },

  // Week 4
  {
    id: getGameId(4, 'pit', 'cle'),
    winningTeamId: dbTeams['cle']!.id,
    homeScore: 27,
    awayScore: 24,
  },
  {
    id: getGameId(4, 'ind', 'wsh'),
    winningTeamId: dbTeams['ind']!.id,
    homeScore: 13,
    awayScore: 30,
  },
  {
    id: getGameId(4, 'ten', 'bal'),
    winningTeamId: dbTeams['bal']!.id,
    homeScore: 24,
    awayScore: 18,
  },
  {
    id: getGameId(4, 'ne', 'buf'),
    winningTeamId: dbTeams['ne']!.id,
    homeScore: 26,
    awayScore: 29,
  },
  {
    id: getGameId(4, 'nyj', 'chi'),
    winningTeamId: dbTeams['chi']!.id,
    homeScore: 23,
    awayScore: 12,
  },
  {
    id: getGameId(4, 'jax', 'cin'),
    winningTeamId: dbTeams['jax']!.id,
    homeScore: 17,
    awayScore: 22,
  },
  {
    id: getGameId(4, 'dal', 'hou'),
    winningTeamId: dbTeams['dal']!.id,
    homeScore: 30,
    awayScore: 34,
  },
  {
    id: getGameId(4, 'ari', 'nyg'),
    winningTeamId: dbTeams['nyg']!.id,
    homeScore: 36,
    awayScore: 24,
  },
  {
    id: getGameId(4, 'lar', 'phi'),
    winningTeamId: dbTeams['lar']!.id,
    homeScore: 20,
    awayScore: 24,
  },
  {
    id: getGameId(4, 'gb', 'tb'),
    winningTeamId: dbTeams['gb']!.id,
    homeScore: 14,
    awayScore: 17,
  },
  {
    id: getGameId(4, 'mia', 'min'),
    winningTeamId: dbTeams['min']!.id,
    homeScore: 15,
    awayScore: 10,
  },
  {
    id: getGameId(4, 'kc', 'lv'),
    winningTeamId: dbTeams['kc']!.id,
    homeScore: 27,
    awayScore: 30,
  },
  {
    id: getGameId(4, 'lac', 'sea'),
    winningTeamId: dbTeams['sea']!.id,
    homeScore: 30,
    awayScore: 23,
  },
  {
    id: getGameId(4, 'den', 'sf'),
    winningTeamId: dbTeams['sf']!.id,
    homeScore: 24,
    awayScore: 14,
  },
  {
    id: getGameId(4, 'det', 'car'),
    winningTeamId: dbTeams['car']!.id,
    homeScore: 32,
    awayScore: 26,
  },
  {
    id: getGameId(4, 'atl', 'no'),
    winningTeamId: dbTeams['atl']!.id,
    homeScore: 24,
    awayScore: 45,
  },

  // Week 5
  {
    id: getGameId(5, 'tb', 'dal'),
    winningTeamId: dbTeams['tb']!.id,
    homeScore: 16,
    awayScore: 24,
  },
  {
    id: getGameId(5, 'phi', 'jax'),
    winningTeamId: dbTeams['jax']!.id,
    homeScore: 19,
    awayScore: 17,
  },
  {
    id: getGameId(5, 'cin', 'mia'),
    winningTeamId: dbTeams['cin']!.id,
    homeScore: 24,
    awayScore: 31,
  },
  {
    id: getGameId(5, 'lv', 'ne'),
    winningTeamId: dbTeams['ne']!.id,
    homeScore: 45,
    awayScore: 17,
  },
  {
    id: getGameId(5, 'min', 'no'),
    winningTeamId: dbTeams['min']!.id,
    homeScore: 13,
    awayScore: 23,
  },
  {
    id: getGameId(5, 'cle', 'nyj'),
    winningTeamId: dbTeams['nyj']!.id,
    homeScore: 17,
    awayScore: 12,
  },
  {
    id: getGameId(5, 'ind', 'pit'),
    winningTeamId: dbTeams['pit']!.id,
    homeScore: 34,
    awayScore: 22,
  },
  {
    id: getGameId(5, 'hou', 'ten'),
    winningTeamId: dbTeams['hou']!.id,
    homeScore: 3,
    awayScore: 26,
  },
  {
    id: getGameId(5, 'nyg', 'wsh'),
    winningTeamId: null,
    homeScore: 27,
    awayScore: 27,
  },
  {
    id: getGameId(5, 'chi', 'gb'),
    winningTeamId: dbTeams['gb']!.id,
    homeScore: 31,
    awayScore: 7,
  },
  {
    id: getGameId(5, 'den', 'lac'),
    winningTeamId: dbTeams['den']!.id,
    homeScore: 17,
    awayScore: 23,
  },
  {
    id: getGameId(5, 'det', 'ari'),
    winningTeamId: dbTeams['det']!.id,
    homeScore: 21,
    awayScore: 45,
  },
  {
    id: getGameId(5, 'sf', 'sea'),
    winningTeamId: dbTeams['sf']!.id,
    homeScore: 29,
    awayScore: 32,
  },
  {
    id: getGameId(5, 'bal', 'atl'),
    winningTeamId: dbTeams['bal']!.id,
    homeScore: 23,
    awayScore: 30,
  },
  {
    id: getGameId(5, 'buf', 'lar'),
    winningTeamId: dbTeams['buf']!.id,
    homeScore: 34,
    awayScore: 37,
  },

  // Week 6
  {
    id: getGameId(6, 'sea', 'den'),
    winningTeamId: dbTeams['den']!.id,
    homeScore: 17,
    awayScore: 14,
  },
  {
    id: getGameId(6, 'hou', 'jax'),
    winningTeamId: dbTeams['hou']!.id,
    homeScore: 31,
    awayScore: 34,
  },
  {
    id: getGameId(6, 'chi', 'atl'),
    winningTeamId: dbTeams['chi']!.id,
    homeScore: 23,
    awayScore: 31,
  },
  {
    id: getGameId(6, 'bal', 'cle'),
    winningTeamId: dbTeams['cle']!.id,
    homeScore: 13,
    awayScore: 10,
  },
  {
    id: getGameId(6, 'ten', 'ind'),
    winningTeamId: dbTeams['ten']!.id,
    homeScore: 20,
    awayScore: 26,
  },
  {
    id: getGameId(6, 'nyj', 'ne'),
    winningTeamId: dbTeams['ne']!.id,
    homeScore: 26,
    awayScore: 19,
  },
  {
    id: getGameId(6, 'no', 'nyg'),
    winningTeamId: dbTeams['no']!.id,
    homeScore: 27,
    awayScore: 34,
  },
  {
    id: getGameId(6, 'car', 'phi'),
    winningTeamId: dbTeams['car']!.id,
    homeScore: 14,
    awayScore: 25,
  },
  {
    id: getGameId(6, 'pit', 'tb'),
    winningTeamId: dbTeams['pit']!.id,
    homeScore: 19,
    awayScore: 26,
  },
  {
    id: getGameId(6, 'ari', 'lar'),
    winningTeamId: dbTeams['ari']!.id,
    homeScore: 16,
    awayScore: 18,
  },
  {
    id: getGameId(6, 'lac', 'kc'),
    winningTeamId: dbTeams['kc']!.id,
    homeScore: 22,
    awayScore: 6,
  },
  {
    id: getGameId(6, 'buf', 'lv'),
    winningTeamId: dbTeams['buf']!.id,
    homeScore: 30,
    awayScore: 33,
  },
  {
    id: getGameId(6, 'dal', 'gb'),
    winningTeamId: dbTeams['gb']!.id,
    homeScore: 23,
    awayScore: 13,
  },
  {
    id: getGameId(6, 'wsh', 'sf'),
    winningTeamId: dbTeams['sf']!.id,
    homeScore: 23,
    awayScore: 17,
  },

  // Week 7
  {
    id: getGameId(7, 'ne', 'chi'),
    winningTeamId: dbTeams['chi']!.id,
    homeScore: 30,
    awayScore: 24,
  },
  {
    id: getGameId(7, 'pit', 'no'),
    winningTeamId: dbTeams['pit']!.id,
    homeScore: 10,
    awayScore: 16,
  },
  {
    id: getGameId(7, 'sf', 'atl'),
    winningTeamId: dbTeams['atl']!.id,
    homeScore: 29,
    awayScore: 20,
  },
  {
    id: getGameId(7, 'cin', 'bal'),
    winningTeamId: dbTeams['cin']!.id,
    homeScore: 13,
    awayScore: 35,
  },
  {
    id: getGameId(7, 'tb', 'car'),
    winningTeamId: dbTeams['tb']!.id,
    homeScore: 13,
    awayScore: 43,
  },
  {
    id: getGameId(7, 'nyg', 'hou'),
    winningTeamId: dbTeams['nyg']!.id,
    homeScore: 21,
    awayScore: 27,
  },
  {
    id: getGameId(7, 'ind', 'min'),
    winningTeamId: dbTeams['min']!.id,
    homeScore: 16,
    awayScore: 10,
  },
  {
    id: getGameId(7, 'mia', 'nyj'),
    winningTeamId: dbTeams['mia']!.id,
    homeScore: 25,
    awayScore: 28,
  },
  {
    id: getGameId(7, 'cle', 'ten'),
    winningTeamId: dbTeams['cle']!.id,
    homeScore: 24,
    awayScore: 27,
  },
  {
    id: getGameId(7, 'den', 'ari'),
    winningTeamId: dbTeams['den']!.id,
    homeScore: 16,
    awayScore: 30,
  },
  {
    id: getGameId(7, 'gb', 'det'),
    winningTeamId: dbTeams['det']!.id,
    homeScore: 20,
    awayScore: 17,
  },
  {
    id: getGameId(7, 'lar', 'lv'),
    winningTeamId: dbTeams['lar']!.id,
    homeScore: 21,
    awayScore: 35,
  },
  {
    id: getGameId(7, 'kc', 'sea'),
    winningTeamId: dbTeams['sea']!.id,
    homeScore: 20,
    awayScore: 3,
  },
  {
    id: getGameId(7, 'dal', 'phi'),
    winningTeamId: dbTeams['dal']!.id,
    homeScore: 21,
    awayScore: 38,
  },

  // Week 8
  {
    id: getGameId(8, 'car', 'gb'),
    winningTeamId: dbTeams['gb']!.id,
    homeScore: 27,
    awayScore: 19,
  },
  {
    id: getGameId(8, 'bal', 'buf'),
    winningTeamId: dbTeams['buf']!.id,
    homeScore: 36,
    awayScore: 10,
  },
  {
    id: getGameId(8, 'ten', 'cin'),
    winningTeamId: dbTeams['cin']!.id,
    homeScore: 43,
    awayScore: 36,
  },
  {
    id: getGameId(8, 'ari', 'dal'),
    winningTeamId: dbTeams['ari']!.id,
    homeScore: 30,
    awayScore: 33,
  },
  {
    id: getGameId(8, 'min', 'det'),
    winningTeamId: dbTeams['det']!.id,
    homeScore: 19,
    awayScore: 15,
  },
  {
    id: getGameId(8, 'ind', 'jax'),
    winningTeamId: dbTeams['jax']!.id,
    homeScore: 42,
    awayScore: 7,
  },
  {
    id: getGameId(8, 'lv', 'nyj'),
    winningTeamId: dbTeams['lv']!.id,
    homeScore: 33,
    awayScore: 38,
  },
  {
    id: getGameId(8, 'cle', 'pit'),
    winningTeamId: dbTeams['pit']!.id,
    homeScore: 27,
    awayScore: 6,
  },
  {
    id: getGameId(8, 'atl', 'tb'),
    winningTeamId: dbTeams['tb']!.id,
    homeScore: 16,
    awayScore: 0,
  },
  {
    id: getGameId(8, 'lac', 'lar'),
    winningTeamId: dbTeams['lar']!.id,
    homeScore: 24,
    awayScore: 9,
  },
  {
    id: getGameId(8, 'kc', 'den'),
    winningTeamId: dbTeams['den']!.id,
    homeScore: 28,
    awayScore: 24,
  },
  {
    id: getGameId(8, 'ne', 'mia'),
    winningTeamId: dbTeams['ne']!.id,
    homeScore: 19,
    awayScore: 24,
  },
  {
    id: getGameId(8, 'phi', 'wsh'),
    winningTeamId: dbTeams['wsh']!.id,
    homeScore: 27,
    awayScore: 10,
  },
  {
    id: getGameId(8, 'chi', 'sea'),
    winningTeamId: dbTeams['chi']!.id,
    homeScore: 17,
    awayScore: 34,
  },

  // Week 9
  {
    id: getGameId(9, 'jax', 'bal'),
    winningTeamId: dbTeams['jax']!.id,
    homeScore: 10,
    awayScore: 33,
  },
  {
    id: getGameId(9, 'cin', 'atl'),
    winningTeamId: dbTeams['cin']!.id,
    homeScore: 17,
    awayScore: 34,
  },
  {
    id: getGameId(9, 'den', 'car'),
    winningTeamId: dbTeams['den']!.id,
    homeScore: 21,
    awayScore: 26,
  },
  {
    id: getGameId(9, 'dal', 'ind'),
    winningTeamId: dbTeams['dal']!.id,
    homeScore: 23,
    awayScore: 27,
  },
  {
    id: getGameId(9, 'nyj', 'kc'),
    winningTeamId: dbTeams['kc']!.id,
    homeScore: 35,
    awayScore: 12,
  },
  {
    id: getGameId(9, 'det', 'mia'),
    winningTeamId: dbTeams['det']!.id,
    homeScore: 9,
    awayScore: 19,
  },
  {
    id: getGameId(9, 'cle', 'no'),
    winningTeamId: dbTeams['no']!.id,
    homeScore: 23,
    awayScore: 22,
  },
  {
    id: getGameId(9, 'nyg', 'phi'),
    winningTeamId: dbTeams['nyg']!.id,
    homeScore: 11,
    awayScore: 19,
  },
  {
    id: getGameId(9, 'lar', 'wsh'),
    winningTeamId: dbTeams['lar']!.id,
    homeScore: 13,
    awayScore: 20,
  },
  {
    id: getGameId(9, 'hou', 'lac'),
    winningTeamId: dbTeams['hou']!.id,
    homeScore: 22,
    awayScore: 44,
  },
  {
    id: getGameId(9, 'lv', 'sf'),
    winningTeamId: dbTeams['sf']!.id,
    homeScore: 38,
    awayScore: 17,
  },
  {
    id: getGameId(9, 'gb', 'ne'),
    winningTeamId: dbTeams['gb']!.id,
    homeScore: 27,
    awayScore: 45,
  },
  {
    id: getGameId(9, 'ari', 'sea'),
    winningTeamId: dbTeams['sea']!.id,
    homeScore: 17,
    awayScore: 3,
  },
  {
    id: getGameId(9, 'tb', 'chi'),
    winningTeamId: dbTeams['chi']!.id,
    homeScore: 27,
    awayScore: 24,
  },
  {
    id: getGameId(9, 'buf', 'min'),
    winningTeamId: dbTeams['buf']!.id,
    homeScore: 6,
    awayScore: 23,
  },

  // Week 10
  {
    id: getGameId(10, 'wsh', 'nyg'),
    winningTeamId: dbTeams['wsh']!.id,
    homeScore: 21,
    awayScore: 24,
  },
  {
    id: getGameId(10, 'ne', 'det'),
    winningTeamId: dbTeams['det']!.id,
    homeScore: 35,
    awayScore: 10,
  },
  {
    id: getGameId(10, 'kc', 'atl'),
    winningTeamId: dbTeams['kc']!.id,
    homeScore: 13,
    awayScore: 35,
  },
  {
    id: getGameId(10, 'hou', 'cle'),
    winningTeamId: dbTeams['cle']!.id,
    homeScore: 27,
    awayScore: 24,
  },
  {
    id: getGameId(10, 'min', 'gb'),
    winningTeamId: dbTeams['min']!.id,
    homeScore: 10,
    awayScore: 30,
  },
  {
    id: getGameId(10, 'mia', 'ind'),
    winningTeamId: dbTeams['ind']!.id,
    homeScore: 24,
    awayScore: 22,
  },
  {
    id: getGameId(10, 'car', 'no'),
    winningTeamId: dbTeams['car']!.id,
    homeScore: 17,
    awayScore: 20,
  },
  {
    id: getGameId(10, 'buf', 'nyj'),
    winningTeamId: dbTeams['buf']!.id,
    homeScore: 12,
    awayScore: 31,
  },
  {
    id: getGameId(10, 'jax', 'ten'),
    winningTeamId: dbTeams['jax']!.id,
    homeScore: 23,
    awayScore: 40,
  },
  {
    id: getGameId(10, 'lar', 'ari'),
    winningTeamId: dbTeams['lar']!.id,
    homeScore: 6,
    awayScore: 34,
  },
  {
    id: getGameId(10, 'sea', 'lv'),
    winningTeamId: dbTeams['sea']!.id,
    homeScore: 13,
    awayScore: 21,
  },
  {
    id: getGameId(10, 'sf', 'dal'),
    winningTeamId: dbTeams['sf']!.id,
    homeScore: 40,
    awayScore: 46,
  },
  {
    id: getGameId(10, 'pit', 'cin'),
    winningTeamId: dbTeams['cin']!.id,
    homeScore: 38,
    awayScore: 18,
  },
  {
    id: getGameId(10, 'lac', 'bal'),
    winningTeamId: dbTeams['lac']!.id,
    homeScore: 20,
    awayScore: 23,
  },

  // Week 11
  {
    id: getGameId(11, 'ind', 'hou'),
    winningTeamId: dbTeams['hou']!.id,
    homeScore: 26,
    awayScore: 3,
  },
  {
    id: getGameId(11, 'mia', 'buf'),
    winningTeamId: dbTeams['buf']!.id,
    homeScore: 26,
    awayScore: 9,
  },
  {
    id: getGameId(11, 'bal', 'car'),
    winningTeamId: dbTeams['car']!.id,
    homeScore: 35,
    awayScore: 33,
  },
  {
    id: getGameId(11, 'no', 'chi'),
    winningTeamId: dbTeams['chi']!.id,
    homeScore: 21,
    awayScore: 13,
  },
  {
    id: getGameId(11, 'ten', 'dal'),
    winningTeamId: dbTeams['dal']!.id,
    homeScore: 51,
    awayScore: 30,
  },
  {
    id: getGameId(11, 'tb', 'det'),
    winningTeamId: dbTeams['det']!.id,
    homeScore: 31,
    awayScore: 21,
  },
  {
    id: getGameId(11, 'ari', 'kc'),
    winningTeamId: dbTeams['kc']!.id,
    homeScore: 34,
    awayScore: 7,
  },
  {
    id: getGameId(11, 'jax', 'nyg'),
    winningTeamId: dbTeams['nyg']!.id,
    homeScore: 23,
    awayScore: 18,
  },
  {
    id: getGameId(11, 'nyj', 'lac'),
    winningTeamId: dbTeams['nyj']!.id,
    homeScore: 24,
    awayScore: 27,
  },
  {
    id: getGameId(11, 'lv', 'den'),
    winningTeamId: dbTeams['den']!.id,
    homeScore: 38,
    awayScore: 24,
  },
  {
    id: getGameId(11, 'pit', 'phi'),
    winningTeamId: dbTeams['phi']!.id,
    homeScore: 19,
    awayScore: 16,
  },
  {
    id: getGameId(11, 'min', 'sf'),
    winningTeamId: dbTeams['sf']!.id,
    homeScore: 35,
    awayScore: 10,
  },
  {
    id: getGameId(11, 'cin', 'wsh'),
    winningTeamId: dbTeams['wsh']!.id,
    homeScore: 22,
    awayScore: 20,
  },

  // Week 12
  {
    id: getGameId(12, 'gb', 'lar'),
    winningTeamId: dbTeams['lar']!.id,
    homeScore: 26,
    awayScore: 13,
  },
  {
    id: getGameId(12, 'chi', 'det'),
    winningTeamId: dbTeams['chi']!.id,
    homeScore: 35,
    awayScore: 39,
  },
  {
    id: getGameId(12, 'phi', 'dal'),
    winningTeamId: dbTeams['phi']!.id,
    homeScore: 38,
    awayScore: 39,
  },
  {
    id: getGameId(12, 'kc', 'buf'),
    winningTeamId: dbTeams['buf']!.id,
    homeScore: 13,
    awayScore: 10,
  },
  {
    id: getGameId(12, 'den', 'pit'),
    winningTeamId: dbTeams['pit']!.id,
    homeScore: 27,
    awayScore: 5,
  },
  {
    id: getGameId(12, 'no', 'cin'),
    winningTeamId: dbTeams['cin']!.id,
    homeScore: 19,
    awayScore: 9,
  },
  {
    id: getGameId(12, 'lv', 'cle'),
    winningTeamId: dbTeams['lv']!.id,
    homeScore: 13,
    awayScore: 16,
  },
  {
    id: getGameId(12, 'bal', 'hou'),
    winningTeamId: dbTeams['hou']!.id,
    homeScore: 26,
    awayScore: 23,
  },
  {
    id: getGameId(12, 'nyg', 'ind'),
    winningTeamId: dbTeams['nyg']!.id,
    homeScore: 30,
    awayScore: 34,
  },
  {
    id: getGameId(12, 'nyj', 'mia'),
    winningTeamId: dbTeams['nyj']!.id,
    homeScore: 12,
    awayScore: 23,
  },
  {
    id: getGameId(12, 'atl', 'min'),
    winningTeamId: dbTeams['min']!.id,
    homeScore: 28,
    awayScore: 14,
  },
  {
    id: getGameId(12, 'ten', 'jax'),
    winningTeamId: dbTeams['jax']!.id,
    homeScore: 37,
    awayScore: 20,
  },
  {
    id: getGameId(12, 'wsh', 'ari'),
    winningTeamId: dbTeams['wsh']!.id,
    homeScore: 17,
    awayScore: 27,
  },
  {
    id: getGameId(12, 'sea', 'sf'),
    winningTeamId: dbTeams['sf']!.id,
    homeScore: 20,
    awayScore: 17,
  },
  {
    id: getGameId(12, 'ne', 'lac'),
    winningTeamId: dbTeams['ne']!.id,
    homeScore: 10,
    awayScore: 35,
  },
  {
    id: getGameId(12, 'car', 'tb'),
    winningTeamId: dbTeams['car']!.id,
    homeScore: 20,
    awayScore: 38,
  },

  // Week 13
  {
    id: getGameId(13, 'kc', 'lar'),
    winningTeamId: dbTeams['kc']!.id,
    awayScore: 16,
    homeScore: 10,
  },
  {
    id: getGameId(13, 'det', 'at'),
    winningTeamId: dbTeams['det']!.id,
    awayScore: 20,
    homeScore: 12,
  },
  {
    id: getGameId(13, 'jax', 'chi'),
    winningTeamId: dbTeams['hi']!.id,
    awayScore: 9,
    homeScore: 27,
  },
  {
    id: getGameId(13, 'cin', 'cle'),
    winningTeamId: dbTeams['cle']!.id,
    awayScore: 10,
    homeScore: 27,
  },
  {
    id: getGameId(13, 'gb', 'no'),
    winningTeamId: dbTeams['gb']!.id,
    awayScore: 33,
    homeScore: 20,
  },
  {
    id: getGameId(13, 'sf', 'nyg'),
    winningTeamId: dbTeams['sf']!.id,
    awayScore: 33,
    homeScore: 23,
  },
  {
    id: getGameId(13, 'lac', 'tb'),
    winningTeamId: dbTeams['tb']!.id,
    awayScore: 12,
    homeScore: 20,
  },
  {
    id: getGameId(13, 'wsh', 'ten'),
    winningTeamId: dbTeams['ten']!.id,
    awayScore: 20,
    homeScore: 27,
  },
  {
    id: getGameId(13, 'mia', 'den'),
    winningTeamId: dbTeams['den']!.id,
    awayScore: 10,
    homeScore: 41,
  },
  {
    id: getGameId(13, 'phi', 'ari'),
    winningTeamId: dbTeams['ari']!.id,
    awayScore: 38,
    homeScore: 39,
  },
  {
    id: getGameId(13, 'car', 'min'),
    winningTeamId: dbTeams['min']!.id,
    awayScore: 17,
    homeScore: 30,
  },
  {
    id: getGameId(13, 'buf', 'ne'),
    winningTeamId: dbTeams['ne']!.id,
    awayScore: 24,
    homeScore: 26,
  },
  {
    id: getGameId(13, 'hou', 'pit'),
    winningTeamId: dbTeams['pit']!.id,
    awayScore: 10,
    homeScore: 13,
  },
]

export const dbGameResults: Array<NewGameResult> = gameResults.map((g) => ({
  ...g,
  resultStatus: g.homeScore === g.awayScore ? 'tie' : 'final',
}))
