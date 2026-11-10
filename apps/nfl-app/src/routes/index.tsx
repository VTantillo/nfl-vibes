import { createFileRoute } from '@tanstack/react-router'
import { createServerFn } from '@tanstack/react-start'

import { db } from '@/lib/db'
import getScores from '@/lib/queries/get_scores.sql'

const getSchedule = createServerFn({ method: 'GET' }).handler(async () => {
  const scores = await getScores.run(db)
  return scores
})

export const Route = createFileRoute('/')({
  component: Index,
  loader: async () => await getSchedule(),
})

function Index() {
  const scores = Route.useLoaderData()

  console.log(scores)

  return (
    <div className="p-2">
      <h1>Scores</h1>
      <div>
        {scores.map((s) => (
          <div key={s.score_line}>
            {s.week} - {s.score_line} - {s.winner} - {s.season}
          </div>
        ))}
      </div>
    </div>
  )
}
