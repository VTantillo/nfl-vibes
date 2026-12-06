import { createFileRoute } from '@tanstack/react-router'
import { createServerFn } from '@tanstack/react-start'

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"


import { db } from '@/lib/db'
import getGames from '@/lib/queries/get-scores.sql'

const getSchedule = createServerFn({ method: 'GET' }).handler(async () => {
  const games = await getGames.run(db)
  return games
})

export const Route = createFileRoute('/')({
  component: Index,
  loader: async () => await getSchedule(),
})

function Index() {
  const games = Route.useLoaderData()

  return (
    <div className="p-2">
      <h1>Games</h1>
      <div>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Week</TableHead>
              <TableHead>Away</TableHead>
              <TableHead>Score</TableHead>
              <TableHead>Home</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {games.map((game) => (
              <TableRow key={game.id}>
                <TableCell >{game.week}</TableCell>
                <TableCell>{game.away_team}</TableCell>
                <TableCell>{game.away_score} - {game.home_score}</TableCell>
                <TableCell >{game.home_team}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}
