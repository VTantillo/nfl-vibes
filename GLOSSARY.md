# NFL Vibes

Pick'em for a friend league: everyone predicts NFL game winners each week; the app grades the picks, ranks the league, simulates each player's predicted season into standings and a playoff picture, and lets them predict the postseason too.

## Vocabulary convention

**League** means a player's private pick'em circle, as in fantasy football. The institution is always written **the NFL**, never "the league", so the two never collide in the same sentence.

## Language

**League**:
A private pick'em circle of Players with one leaderboard. Created by an Owner, entered by Invite Link.
_Avoid_: Group, lobby

**Invite Link**:
A per-Player URL issued by the Owner that admits exactly one person — binding the opener's browser to that Player's User — consumed on first open and re-issuable by the Owner.
_Avoid_: Join Code (retired), invite code, claim

**Owner**:
The User who created a League and controls who else belongs to it.
_Avoid_: Admin (a platform capability, not a League role), host

**User**:
A person, recognized by this browser, who joins Leagues and picks in them.
_Avoid_: Account (no accounts exist yet)

**Player**:
A User's standing in one League — how a person appears on that League's leaderboard. One person is a Player in every League they join.
_Avoid_: Member, Participant

**Game**:
A scheduled matchup in a Season, settled by one Game Result. A postseason Game has a stable identity from the creation of its slot through its final result, even before its Teams are known.

**Week**:
A numbered slice of the Season whose Picks share a single Lock.
_Avoid_: Slate (a week's Games are not a single sitting)

**Season**:
One NFL year of Games, regular season through the Super Bowl.

**Pick**:
A Player's prediction of the winning Team of a single Game. No score is picked; replaced or invalidated revisions remain as Pick History.
_Avoid_: Prediction (reserved for the season-outcome views below)

**Current Pick**:
The one revision of a Player's Pick for a Game that has not been invalidated. Only Current Picks feed Projections, Records, and grading.

**Pick History**:
A Player's complete sequence of Current and Invalidated Pick revisions. Every Player in the same League can explore it at any time, including Picks for unlocked Games.

**Absent Pick**:
A Game with no Current Pick for a Player, including a Bracket left blank at the Bracket Lock. It earns no points, it is not a loss, and it is not counted toward that Player's Record.

**Invalidated Pick**:
A retained former Current Pick, timestamped with the reason it stopped applying: replacement by a Player or Administrator, or a Projected Matchup change before the Bracket Lock.

**Grade**:
The assignment of 1 or 0 points to a Pick once its Game's result is known. Season ties on the leaderboard are allowed, not broken.
_Avoid_: Settle, score (as a verb)

**Lock**:
The deadline after which no Player may add or change Picks for that Week's Games. The Week Lock is one instant for the whole Week, not a per-Game deadline: Thursday 1:00 PM ET, or the Week's earliest kickoff when that comes sooner (Thanksgiving Weeks). A passed Lock never reopens and is never moved — a missed Pick is made by the Administrator on the Player's behalf, not by extending the Lock.
_Avoid_: Freeze, cutoff

**Administrator**:
A User who can write into locked Weeks and Brackets — entering or correcting Picks and Game Results for the whole app, not just a League they own.

**Record**:
A Player's correct versus graded Picks, shown weekly and season-cumulative, with accuracy. Absent Picks are excluded, so the leaderboard ranks by points and accuracy reads only over attempted Games.
_Avoid_: Stats

**Game Result**:
The actual final score and winning team of a Game, entered or synced after it is played. A tied Game has no winning team, counts one-half win and one-half loss for both Teams, and every Pick of it scores 0.
_Avoid_: Score (ambiguous with projected scores)

**Backfill**:
Picks entered for Weeks already over, recorded as already graded and frozen on entry, as an Administrator act.
_Avoid_: Import (an implementation detail, not the domain act)

**Projected Standings**:
One player's simulated NFL season standings, built from actual results so far plus that player's Picks for the remaining games. Every player has their own.
_Avoid_: My standings

**Playoff Projection**:
The playoff field and seeding derived from a player's Projected Standings, with NFL tiebreakers applied to the predicted records. Updates live as results arrive.
_Avoid_: Bracket (the bracket is the *picked* postseason; the projection is the *derived* one)

**Projected Matchup**:
The two Teams one Player currently expects to occupy a postseason Game, derived from that Player's Playoff Projection and Bracket Picks until the actual Teams are set.

**Bracket**:
A Player's postseason Picks — Wild Card through Super Bowl — available right away against the current Playoff Projection and re-pickable while the Projection moves before the Bracket Lock.
_Avoid_: Playoffs (as a noun for the feature)

**Bracket Lock**:
The scheduled kickoff of the first Wild Card Game, when the real playoff field is set and every Player's entire Bracket closes to additions and changes. Once passed it never reopens, even after a postponement or correction.
_Avoid_: Round Lock
