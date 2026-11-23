# Backfill data — Season 2026, Weeks 8–11

Transcribed from VTantillo's hand-tracked notebook per [ticket #8](https://github.com/VTantillo/nfl-vibes/issues/8). The notebook covers Weeks 8–11 — the five Players' whole pick history — so that is the collected scope (the ticket body's "weeks 1–3" was a mismatch with the actual notes; its title, "the last 3 weeks," matches the recent Weeks the backfill decision targets). These Weeks are already over or in flight and their Game Results are the notebook's own, so Picks here enter the app as already graded and frozen — Backfill is an Administrator act, with no source marker and nothing distinguishing them from live Picks.

## Files

- `season-2026-players.csv` — `display_name,display_order`, one row per Player, in notebook column order. `display_name` is exactly the value used in the picks file's `player` column.
- `season-2026-weeks-8-11-games.csv` — `week,game,home,away`, all 56 Games of Weeks 8–11, generated from `pkgs/db/src/scripts/seed.ts`. `game` is the Game natural key `<season>:<home_abbr>:<away_abbr>`; Teams are keyed by abbreviation; Weeks by number.
- `season-2026-picks-weeks-8-11.csv` — `player,week,game,picked`, one row per Pick: 280 rows, 5 Players × 56 Games. The notebook shows no gaps — every Player picked every Game, so there are no Absent Picks in this data.
- `season-2026-weeks-8-11-results.csv` — `week,game,winner`, the notebook's Result column, one row per played Game (55 rows). Source material for results sync ([ticket #9](https://github.com/VTantillo/nfl-vibes/issues/9)), not applied data.

## Rules

- `picked` and `winner` are Team abbreviations, one of the two Teams on that game row.
- An unpicked Game is an Absent Pick: the row is simply omitted. (None occur in this notebook.)
- The `player` column will resolve to `player.id = <league_id>:<user_id>` when the schema lands; no ids are recorded here.

## Grading derivability (as of transcription)

- Weeks 8–9: Game Results already in `seed.ts`, except `2026:MIN:BUF` (Week 9) — the notebook has it (BUF won) and the results CSV records it.
- Weeks 10–11: no Game Results in `seed.ts`; the results CSV is the only in-repo record.
- `2026:WAS:CIN` (Week 11) was unplayed at transcription: Picks are collected, grading waits for its result.
