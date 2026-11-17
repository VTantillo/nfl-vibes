import { createFileRoute } from '@tanstack/react-router'
import { createServerFn } from '@tanstack/react-start'

import { useNflDevtoolsSchedule } from '@/components/devtools/use-nfl-devtools'
import { db } from '@/lib/db'
import getScores from '@/lib/queries/get-week-scores.sql'

const getSchedule = createServerFn({ method: 'GET' }).handler(async () => {
  const scores = await getScores.run(db)
  return scores
})

export const Route = createFileRoute('/')({
  component: Index,
  loader: async () => await getSchedule(),
})

function Index() {
  const weeks = Route.useLoaderData()
  useNflDevtoolsSchedule(weeks)

  return (
    <div className="p-2">
      <h1>Scores</h1>
      <div>
        {weeks.map((w) => (
          <div key={w.week} className="space-y-3">
            <h2>Week {w.week}</h2>
            <div className="grid grid-cols-8 gap-3">
              {w.games.map((g) => (
                <div key={g.gameId} className="flex">
                  <div>
                    <p>{g.homeTeam}</p>
                    <p>{g.homeScore}</p>
                  </div>
                  <p>vs</p>
                  <div>
                    <p>{g.awayTeam}</p>
                    <p>{g.awayScore}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
