# NFL Vibes

Pick'em for a friend group: everyone predicts NFL game winners each week; the app grades the picks, ranks the group, simulates each player's predicted season into standings and a playoff picture, and lets them predict the postseason too.

## Language

**Group**:
A shared pick'em circle of players with one leaderboard. Created by an owner, joined via a join code.
_Avoid_: League (reserved for the NFL itself), lobby

**Player**:
A person who belongs to a Group and submits Picks for it. One person can play in several Groups.
_Avoid_: User, member (as a domain noun)

**Pick**:
A player's prediction of the winning team of a single Game. No score is picked. An absent Pick counts as wrong.
_Avoid_: Prediction (reserved for the season-outcome views below)

**Grade**:
The assignment of 1 or 0 points to a Pick once its Game's result is known. Season ties on the leaderboard are allowed, not broken.
_Avoid_: Settle, score (as a verb)

**Lock**:
The deadline after which no player may change or add picks for games already underway. All picks lock at 10:00 AM Sunday of each NFL week.
_Avoid_: Freeze, cutoff

**Record**:
A player's correct-graded versus total-graded picks, shown weekly and season-cumulative, with accuracy.
_Avoid_: Stats

**Game Result**:
The actual final score and winning team of a Game, entered or synced after it is played.
_Avoid_: Score (ambiguous with projected scores)

**Backfill**:
Picks entered for weeks already over, recorded as already graded and frozen on entry.
_Avoid_: Import (an implementation detail, not the domain act)

**Projected Standings**:
One player's simulated NFL season standings, built from actual results so far plus that player's Picks for the remaining games. Every player has their own.
_Avoid_: My standings

**Playoff Projection**:
The playoff field and seeding derived from a player's Projected Standings, with NFL tiebreakers applied to the predicted records. Updates live as results arrive.
_Avoid_: Bracket (the bracket is the *picked* postseason; the projection is the *derived* one)

**Bracket**:
A player's postseason picks — wild card through Super Bowl — available right away against the current Playoff Projection and re-pickable while the projection moves.
_Avoid_: Playoffs (as a noun for the feature)
