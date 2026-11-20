# Grades derived on read, no grading ledger

Picks and Game Results are the only scorekeeping state we keep: a Grade is computed when a leaderboard, Record, Projected Standings or Playoff Projection is read, by joining a Player's Current Picks against the winning team of each Game. Invalidated Pick revisions remain as history but never enter a Grade. We chose this over storing a grade row per Pick per Game because corrected results and late-synced scores then re-grade themselves with nothing to repair, it matches the Week freeze (a closed Week cannot hold a stale verdict), and the data volume — at most ~290 Current Picks per Player per Season, with retained revisions adding modest history for a friend League — makes the join trivial.

## Considered Options

- **Stored grade rows** (`pick_grade` written at grading time, like `game_result` rows today): rejected — every Game Result correction, late entry or reschedule would need the ledger rewritten in the same transaction, and the app would carry a grading job whose only output is a cache.
- **A `week` table holding lock and grade state**: rejected — the Week is derivable from the Games in it, and the League's `current_season`, `current_week` and `locks_at` carry the pointer.
- **A `source` marker separating backfilled from live Picks**: rejected — Backfill is an Administrator act on closed Weeks, so history grades the same way no matter when a Pick was written, and nothing downstream would branch on the flag.

## Consequences

- The Record denominator is the Games a Player actually picked: an **absent Pick** scores 0 and is excluded from accuracy, so the leaderboard ranks by points, not percentage. Skipping a Week costs the points and nothing else.
- Only Current Picks (`invalidated_at IS NULL`) enter Record, Projection, and Grade queries. An Invalidated Pick remains visible as history; if it has no replacement, its Game is Absent.
- A tied Game has no winning team, so every Pick of it scores 0 while still counting as an attempt; Team records carry it as one-half win and one-half loss, held as integers (`wins`, `losses`, `ties`), never a fractional column.
- Grading cost lands on the read path: any view that answers "who is where" runs the join rather than reading a table, so those queries are where performance work belongs.
- Week and Bracket freezes are application-layer rules (`now` versus `league.locks_at` or `league.bracket_locks_at`), not database constraints, and an Administrator is allowed past them by design.
