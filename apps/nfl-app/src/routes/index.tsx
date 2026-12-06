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

const getDivStandings = createServerFn({ method: 'GET' }).handler(async () => {
  return await getStandings.run(db)
})

export const Route = createFileRoute('/')({
  component: Index,
  loader: async () => await getDivStandings(),
})

function Index() {
  const standings = Route.useLoaderData()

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
    </div>
  )
}
