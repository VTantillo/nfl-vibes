import { createFileRoute } from '@tanstack/react-router'
import { createServerFn } from '@tanstack/react-start'

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { db } from '@/lib/db'
import getStandings from '@/lib/queries/get-division-standings.sql'
import getGameCatalog from '@/lib/queries/get-game-catalog.sql'

const getCatalog = createServerFn({ method: 'GET' }).handler(async () => {
  return await getGameCatalog.run(db)
})

const getDivStandings = createServerFn({ method: 'GET' }).handler(async () => {
  return await getStandings.run(db)
})

export const Route = createFileRoute('/')({
  component: Index,
  loader: async () => {
    const [standings, catalog] = await Promise.all([getDivStandings(), getCatalog()])
    return { standings, catalog }
  },
})

function Index() {
  const { standings, catalog } = Route.useLoaderData()

  return (
    <div className="p-2">
      <h1>Games</h1>
      <div>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Division</TableHead>
              <TableHead>Team</TableHead>
              <TableHead>Wins</TableHead>
              <TableHead>Losses</TableHead>
              <TableHead>Ties</TableHead>
              <TableHead>Win %</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {standings.map((s) => (
              <TableRow key={s.team_id}>
                <TableCell>{s.division_name}</TableCell>
                <TableCell>{s.team_name}</TableCell>
                <TableCell>{s.wins}</TableCell>
                <TableCell>{s.losses}</TableCell>
                <TableCell>{s.ties}</TableCell>
                <TableCell>{s.win_percentage}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <h2 className="mt-8">Game catalog</h2>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Week</TableHead>
            <TableHead>Away</TableHead>
            <TableHead>Home</TableHead>
            <TableHead>Result</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {catalog.map((game) => (
            <TableRow key={game.game_id}>
              <TableCell>{game.week !== null ? `Week ${game.week}` : game.game_id}</TableCell>
              <TableCell>{game.away_name ?? 'TBD'}</TableCell>
              <TableCell>{game.home_name ?? 'TBD'}</TableCell>
              <TableCell>
                {game.result_status === null
                  ? '—'
                  : `${game.home_score}-${game.away_score} · ${game.winning_name ?? 'TIE'}`}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}
