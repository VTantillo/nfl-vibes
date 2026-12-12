# NFL Playoff Seeding & Tiebreaking Rules — Research

- **Ticket:** [nfl-vibes#4](https://github.com/VTantillo/nfl-vibes/issues/4)
- **Scope:** the rule set in force for the current NFL (17-game regular season, 14-team playoff format — 4 division winners + 3 wild cards per conference — adopted for the 2020 postseason).
- **Verified:** October 2026. The tiebreaker ladder below was cross-checked word-for-word across three sources (NFL.com standings page, the 2026 NFL Record & Fact Book, and the archived NFL Football Operations page); all three agree on step order.

## Sources

| #   | Source                                                                                                                                                                                                         | Type                         | URL                                                                                                          |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------- | ------------------------------------------------------------------------------------------------------------ |
| S1  | **NFL.com — "NFL Tiebreaking Procedures"** (page metadata: `dateModified` 2025-02-18; canonical article URL `nfl.com/news/nfl-tiebreaking-procedures`)                                                         | Official, primary            | https://www.nfl.com/standings/tie-breaking-procedures                                                        |
| S2  | **2026 NFL Record & Fact Book**, compiled by the NFL Communications Dept. — "Tie-Breaking Procedures" pp. 31–32; "2026 Postseason Schedule & Site Priorities" p. 9; "Overtime Procedures" p. 309               | Official, primary (PDF)      | https://static.www.nfl.com/league/apps/league-site/media-guides/2026/2026-Record-and-Fact-Book.pdf           |
| S3  | **NFL Football Operations — "NFL Tie-Breaking Procedures"** (live URL now 301s to NFL.com; content read via Internet Archive snapshots of 2021-01-15 and 2023-12-27)                                           | Official, primary (archived) | https://web.archive.org/web/20231227225200/https://operations.nfl.com/the-rules/nfl-tie-breaking-procedures/ |
| S4  | **NFL.com — "Owners approve expanding postseason to 14 teams"** (May 2020) — origin of the current format: 3 wild cards/conference, No. 1 seeds get the only byes, 2-vs-7 / 3-vs-6 / 4-vs-5 wild-card pairings | Official announcement        | https://www.nfl.com/news/owners-approve-expanding-postseason-to-14-teams-0ap3000001107961                    |
| S5  | **NFL.com — "Lions withdraw playoff reseeding proposal at Spring League Meeting"** (May 2025) — confirms seeds 1–4 remain reserved to division winners; a wild card still cannot out-seed a division champ     | Official announcement        | https://www.nfl.com/news/lions-withdraw-playoff-reseeding-proposal-at-spring-league-meeting                  |

Secondary sources checked for agreement on step order (not cited for rules text): nflanalytic.com tiebreaker explainer; Kalshi news tiebreaker explainer; playoffrace.com verbatim reproduction. All match S1/S2.

---

## 1. Format context (what the seeds are)

Per S2 p. 9 (2026 Postseason Schedule & Site Priorities), verbatim-ish:

> The No. 1 seed in each conference will receive the only bye. Using NFL tie-breaking procedures, the remaining division champions in each conference will be seeded 2, 3 and 4, followed by the next three teams per conference seeded 5, 6 and 7. Wild Card games will feature the 2 seed hosting the 7 seed, the 3 seed hosting the 6 seed and the 4 seed hosting the 5 seed. There are no restrictions on intra-division games.

Divisional round site priority (S2 p. 9):

> In each conference, the division champion with the highest won-lost-tied percentage during the regular season will play host to the lowest-seeded Wild Card survivor. The other two Wild Card winners play in the other game, with the team with the higher seed playing host.

Conference Championship (S2 p. 9):

> The home teams will be the surviving playoff winners with the highest seeds. A team that did not win its division cannot play host unless two teams that did not win their divisions are in the game.

Mechanics for the engine:

- **Seeds 1–4 = division winners** (ranked among themselves by record + the Wild Card tiebreaker ladder — see §4), **seeds 5–7 = wild cards** ranked by record + the same ladder. A wild card can never be seeded above a division winner even with a better record (S5: the Lions' 2025 proposal to seed purely by record was withdrawn; format unchanged for 2026).
- **Reseeding:** matchups are _not_ a fixed bracket — after each round the remaining teams are paired strictly by seed (highest remaining vs. lowest remaining, with the division-winner-hosts constraint above). No game-day reseeding by projected strength.
- Only the No. 1 seed gets a bye (since 2020, S4).

---

## 2. Ties within a division (who wins the division)

Preamble (S1): _"If, at the end of the regular season, two or more clubs in the same division finish with identical won-lost-tied percentages, the following steps will be taken until a champion is determined."_

Global note (S1, S2, S3): **"Tie games count as one-half win and one-half loss for both clubs."**

### Two clubs (S1, order verbatim)

1. Head-to-head (best won-lost-tied percentage in games between the clubs).
2. Best won-lost-tied percentage in games played within the division.
3. Best won-lost-tied percentage in common games.
4. Best won-lost-tied percentage in games played within the conference.
5. Strength of victory in all games.
6. Strength of schedule in all games.
7. Best combined ranking among conference teams in points scored and points allowed in all games.
8. Best combined ranking among all teams in points scored and points allowed in all games.
9. Best net points in common games.
10. Best net points in all games.
11. Best net touchdowns in all games.
12. Coin toss.

### Three or more clubs (S1)

Same 12 steps in the same order, with step 1 restated as _"best won-lost-tied percentage in games among the clubs"_, and this note:

> If two clubs remain tied after one-or-more clubs are eliminated during any step, tiebreaker restarts at Step 1 of two-club format. If three clubs remain tied after a fourth club is eliminated during any step, tiebreaker restarts at Step 1 of three-club format.

Worked meaning: you never carry a partial result forward. Each step is applied to the whole tied group; every club that survives the step either advances (division title, in step-by-step elimination — only one club can win each application, §4 rule 1) or sends the _remainder_ back to step 1.

---

## 3. Wild-card ties (seeds 5–7, and 1–4 among division winners)

S1 preamble: _"If it is necessary to break ties to determine the three Wild-Card clubs from each conference, the following steps will be taken."_

**A. If the tied clubs are from the same division, apply the division tiebreaker (§2).**
**B. If the tied clubs are from different divisions, apply:**

### Two clubs (S1, order verbatim)

1. Head-to-head, if applicable.
2. Best won-lost-tied percentage in games played within the conference.
3. Best won-lost-tied percentage in common games, minimum of four.
4. Strength of victory in all games.
5. Strength of schedule in all games.
6. Best combined ranking among conference teams in points scored and points allowed in all games.
7. Best combined ranking among all teams in points scored and points allowed in all games.
8. Best net points in conference games.
9. Best net points in all games.
10. Best net touchdowns in all games.
11. Coin toss.

### Three or more clubs (S1, order verbatim)

Note: _"If two clubs remain tied after one-or-more clubs are eliminated during any step, tiebreaker restarts at Step 1 of two-club format. If three clubs remain tied after a fourth club is eliminated during any step, tiebreaker restarts at Step 2 of three-club format."_ (Step 2, not 1 — step 1 is the per-division pre-trim and has already run.)

1. Apply division tiebreaker to eliminate all but the highest-ranked club in each division prior to proceeding to Step 2. The original seeding within a division upon application of the division tiebreaker remains the same for all subsequent applications of the procedure that are necessary to identify the [three] Wild-Card participants.
2. Head-to-head sweep (applicable only if one club has defeated each of the others or if one club has lost to each of the others).
3. Best won-lost-tied percentage in games played within the conference.
4. Best won-lost-tied percentage in common games, minimum of four.
5. Strength of victory in all games.
6. Strength of schedule in all games.
7. Best combined ranking among conference teams in points scored and points allowed in all games.
8. Best combined ranking among all teams in points scored and points allowed in all games.
9. Best net points in conference games.
10. Best net points in all games.
11. Best net touchdowns in all games.
12. Coin toss.

> [!NOTE] Stale wording on the official pages
> S1 and S2 both still print "…necessary to identify the **two** Wild Card participants" in the three-or-more step 1, and S3 (2023, and the identical 2021 snapshot) says "two wild card clubs from each conference" in the preamble — leftovers from the 12-team era. The operative text elsewhere on the same pages ("the **three** Wild-Card clubs", "repeated to name the second and third Wild Card") confirms the procedure identifies all three wild cards under one iteration scheme: _"When the first Wild Card team has been identified, the procedure is repeated to name the second and third Wild Card (i.e., eliminate all but the highest-ranked club in each division prior to proceeding to Step 2). In situations in which three teams from the same division are involved in the procedure, the original seeding of the teams remains the same for subsequent applications of the tiebreaker if the top-ranked team in that division qualifies for a Wild Card berth."_ (S1, S2)

Same-division seeding note for the engine: within a division, the relative order established by the division tiebreaker (§2) is _sticky_ — it is reused every time those teams are compared again while fighting for wild-card slots.

---

## 4. "Other Tie-Breaking Procedures" — multi-team mechanics (S1/S2, verbatim order)

1. **One club advances per step.** _"Only one club advances to the playoffs in any tie-breaking step. Remaining tied clubs revert to the first step of the applicable division or Wild Card tiebreakers. As an example, if two clubs remain tied in any tiebreaker step after all other clubs have been eliminated, the procedure reverts to Step 1 of the two-club format to determine the winner. When one club wins the tiebreaker, all other clubs revert to Step 1 of the applicable two-club or three-club format."_
2. **Common opponents use percentage, not record:** _"In comparing records against common opponents among tied teams, the best won-lost-tied percentage is the deciding factor, since teams may have played an unequal number of games."_
3. **Seeding division winners 1–4:** _"To determine home-field priority among division winners, apply Wild Card tiebreakers."_ (i.e., the §3 ladder — no division-games step — orders the four champions.)
4. **Ordering wild cards 5–7:** _"To determine home-field priority for Wild Card qualifiers, apply division tiebreakers (if teams are from the same division) or Wild Card tiebreakers (if teams are from different divisions)."_
5. **Combined points ranking (steps 7–8 of both ladders) is defined:** _"add a team's position in the two categories, and the lowest score wins… If two teams are tied for a position, both teams are awarded the ranking as if they held it solely"_ (ties share the better rank; the next team takes the following number — e.g. 1, 1, 3).

---

## 5. Regular season vs. postseason rule differences

From S2 ("Overtime Procedures", p. 309; "2025 Overtime Games", pp. 306–308):

- **Regular-season OT still exists (2026 season).** In 2025, clubs approved a rule aligning regular-season and postseason overtime: both teams get an opportunity to possess the ball even if the first team scores a touchdown, **subject to a single maximum 10-minute period** in the regular season. If still tied after that period, **the game ends in a TIE** — which is why the half-win/half-loss note matters.
- **Postseason games cannot end tied:** all games tied at the end of regulation are "essentially new four-quarter contests" — 15-minute periods until a winner, repeated indefinitely.
- Tiebreakers in §2–4 apply to the **regular-season standings only**. Playoff games are settled on the field; the seed numbers (§1) alone determine postseason pairings.
- (Related but out of scope: a separate ladder orders draft picks, and inter-conference ties use their own list — S1/S2 "Tie-Breaking Procedure for Selection Meeting" and "Interconference" notes.)

---

## 6. Data inputs required per tiebreaker step (projection-engine spec)

Assumption: the engine simulates a **full 17-game outcome graph** for all 32 teams — every game resolved as actual result (already played) or winner of a player's pick (future games; a pick names one winner, and with real NFL rules the sim must also decide ties/OT — see caveat C). Everything below derives from that graph.

| Ladder step                                                              | Inputs needed                                                                                                                                                              | Source of truth in a picks engine                                           |
| ------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| Overall W-L-T (the tie itself)                                           | 17 outcome flags per team + bye                                                                                                                                            | All picks + completed results                                               |
| H2H: head-to-head                                                        | Outcome of the game(s) between tied clubs (same-division: 2 games; cross-division: 0–2)                                                                                    | Winner of those matchups from picks                                         |
| Division games %                                                         | W-L-T vs. the other 3 division clubs (6 games)                                                                                                                             | Picks for those 6 intra-division games                                      |
| Common games %                                                           | Opponents both clubs played (schedule) + outcomes vs each (≥4 for wild-card ladder; percentage comparison)                                                                 | Schedule lookup + picks                                                     |
| Conference games %                                                       | W-L-T vs. same-conference opponents (13–14 games; 13 + potential flex)                                                                                                     | Picks for conference games                                                  |
| Strength of victory (all games)                                          | **Set of defeated opponents** (from picks) × each beaten opponent's **final overall winning %** — circular on simulated standings, so compute after full-league simulation | Picks + all 32 simulated records                                            |
| Strength of schedule (all games)                                         | **Set of opponents** (fixed schedule) × their final overall winning %                                                                                                      | Full simulated league table                                                 |
| Combined ranking, points scored + allowed (conference set, then all set) | Projected points for and points against per team, ranked within conference / league; combined rank = sum of the two ranks, ties share                                      | **Score projections** — winner-only picks do NOT supply these (see A)       |
| Net points in common / conference / all games                            | Projected point differential per team in the specified game subset                                                                                                         | Score projections                                                           |
| Net touchdowns in all games                                              | Projected TD differential per team                                                                                                                                         | Play-level or TD projections — not derivable from picks (see A)             |
| Coin toss                                                                | None                                                                                                                                                                       | Non-deterministic — report as "tie remains" or randomize explicitly (see B) |

### Engine design consequences

**A. Depth limit from winner-only picks.** Steps through _conference record_ and _SOV/SOS_ are computable from win/loss picks alone. The points-based steps (combined ranking PF/PA, net points) need projected **scores or margins**; net TDs need even finer data. Decision needed downstream: either (a) simulate margins too (e.g., Elo-style score projection) so the engine can walk the full ladder, or (b) stop at SOS and surface deeper ties as "tie not resolvable from picks". Coin toss should never be silently auto-resolved in a projection — a projected standings engine should show the tie, since the real NFL would flip a coin only once games end.

**B. Multi-team algorithm.** Implement §4 rule 1 literally: each step is applied to the current tied group; clubs separated drop out in order and any residual subgroup **restarts at step 1 of the applicable format** (two-club, or three-or-more with step-2 restart for the wild-card version). The wild-card procedure **iterates per seat**: name WC #1, then rerun from trimmed step 1 for WC #2, etc., keeping same-division relative order sticky.

**C. Simulated ties.** Because regular-season games can end tied under current OT rules, the pick model needs a tie outcome (picks say "X wins" — a projection that resolves every game with no ties will understate the half-game effects on percentages; acceptable simplification, but document it). Won-lost-**tied** percentage is what every step compares.

**D. Ordering of engine passes.** (1) resolve division ties (§2) → four champs per conference; (2) seed champs 1–4 via the **wild-card** ladder (§4 rule 3); (3) rank remaining teams for seeds 5–7 via §3 (A/B), iterating per seat. Note pass (2) and (3) both use the WC ladder; only pass (1) uses the division ladder.

**E. Live-season semantics.** Most games are already actual results mid-season; only remaining games are simulated, so every input table above mixes actual + projected rows. Clinch/elimination states ("X can no longer be caught in steps 1–2") are the natural UX — the same ladders decide them early.

**F. SOV/SOS computation caveat.** The official pages (S1–S3) never publish the exact arithmetic of strength of victory/schedule. Standard usage (secondary; NFL Research media materials): SOV = average of the winning percentages of the opponents a club defeated; SOS = same across all opponents. League-published worked results exist for verification — e.g. the 2020 NFC West: "L.A. Rams finished ahead of Seattle based on better strength of victory (.441 to Seahawks' .424)" (S2 p. 244, 2020 season in review) — a good regression anchor once the engine computes a full historical season. Whether opponents' percentages exclude games vs. the tied clubs is **not** documented officially; with two tied clubs the exclusion cancels in comparison only if they played each opponent equally — verify the implementation against the .441/.424 anchor before trusting either convention.

---

## 7. Quick reference: the two ladders, aligned

| #   | Division (same div.)           | Wild card (diff. div., 2 clubs) |
| --- | ------------------------------ | ------------------------------- |
| 1   | Head-to-head                   | Head-to-head, if applicable     |
| 2   | Division games                 | Conference games                |
| 3   | Common games                   | Common games (min. 4)           |
| 4   | Conference games               | Strength of victory             |
| 5   | Strength of victory            | Strength of schedule            |
| 6   | Strength of schedule           | Comb. rank PF+PA (conf. teams)  |
| 7   | Comb. rank PF+PA (conf. teams) | Comb. rank PF+PA (all teams)    |
| 8   | Comb. rank PF+PA (all teams)   | Net points, conference          |
| 9   | Net points, common games       | Net points, all games           |
| 10  | Net points, all games          | Net TDs, all games              |
| 11  | Net TDs, all games             | Coin toss                       |
| 12  | Coin toss                      | —                               |

(Same-division wild-card ties skip the right column — division ladder applies.)
