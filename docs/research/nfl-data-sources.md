# NFL data sources research

**Verified sample fetches: 2026-11-17.** URLs below are the primary sources actually fetched; future-dated examples are returned by the sources and are not predictions by this report.

## TL;DR

**Ranked recommendation:** (1) ESPN scoreboard/team JSON for the application sync, (2) nflverse release assets as a static-file fallback and audit source, (3) TheSportsDB only as a last-resort cross-check. ESPN is the only candidate that combines future dates, preseason/regular season/postseason, stable event IDs across scoreboard links, live/final state, and team metadata in one easily consumed JSON response. It is unofficial and has no published API SLA/rate limit, so cache conservatively, retry with backoff, retain the last good snapshot, and keep manual result entry. nflverse is more reproducible and CC BY 4.0, but its schedules release is a maintained static snapshot with no guaranteed latency and team alignment/divisions are not in the schedule rows. TheSportsDB has a useful free JSON shape but its free key is throttled/fragile and its NFL coverage is less authoritative.

## Comparison

| Source               | Schedule/future                                                                           | Scores/status                                               | Team/division alignment                                                        | Usage/licensing risk                                                                                                   | Verdict                    |
| -------------------- | ----------------------------------------------------------------------------------------- | ----------------------------------------------------------- | ------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------- | -------------------------- |
| ESPN unofficial JSON | Yes: date query; verified 2026 regular-season event                                       | Yes: `STATUS_FINAL`, `completed`, scores                    | Team IDs/abbreviations; division not present in fetched team shape             | Unofficial; Disney terms prohibit automated access without permission ([Terms](https://disneytermsofuse.com/english/)) | **Primary, with fallback** |
| nflverse releases    | Historical + published schedule release; future horizon depends on maintainer publication | Scores in `games.csv`; static update latency not verifiable | Schedule has team codes; fetched teams/colors file has branding, not divisions | Repo says CC BY 4.0; maintainer/automation and upstream data risk                                                      | **Static fallback/audit**  |
| TheSportsDB          | Date/event endpoint; verified 2025 NFL day response, not a full future-season contract    | `intHomeScore`, `intAwayScore`, `strStatus: FT`             | Numeric team IDs and names; no division field in sample                        | Free API, but larger limits/V2 are premium; key/rate policy can change                                                 | **Last resort**            |

## 1. ESPN unofficial JSON API

### Endpoints and verified shapes

Scoreboard endpoint (the requested `sports.api.espn.com` host was not fetchable in this environment: certificate/503; the same response was verified at ESPN's older `site.api.espn.com` host):

- `https://sports.api.espn.com/apis/site/v2/sports/football/nfl/scoreboard?dates=YYYYMMDD`
- Verified equivalent: `https://site.api.espn.com/apis/site/v2/sports/football/nfl/scoreboard?dates=20250907`
- Team list: `https://site.api.espn.com/apis/site/v2/sports/football/nfl/teams`

Illustrative regular-season fields from the verified response:

```json
{
  "events": [
    {
      "id": "401772830",
      "uid": "s:20~l:28~e:401772830",
      "date": "2025-09-07T17:00Z",
      "season": { "year": 2025, "type": 2, "slug": "regular-season" },
      "week": { "number": 1 },
      "competitions": [
        {
          "id": "401772830",
          "date": "2025-09-07T17:00Z",
          "competitors": [
            {
              "id": "1",
              "homeAway": "home",
              "team": { "abbreviation": "ATL", "displayName": "Atlanta Falcons" },
              "score": "20",
              "winner": false
            },
            {
              "id": "27",
              "homeAway": "away",
              "team": { "abbreviation": "TB", "displayName": "Tampa Bay Buccaneers" },
              "score": "23",
              "winner": true
            }
          ],
          "status": {
            "type": {
              "name": "STATUS_FINAL",
              "state": "post",
              "completed": true,
              "description": "Final"
            }
          }
        }
      ]
    }
  ]
}
```

The event ID and competition ID are identical in the sample; the event's `links` also use `gameId=401772830`, making that ID the practical cross-endpoint key. Kickoffs are ISO-8601 UTC (`Z`), not epoch; do not parse them as local time. The scoreboard includes `startDate` with the same UTC value. There is no `completionTime` in the fetched shape; finality is represented by `status.type.name`, `state`, `completed`, and `description`.

Preseason edge case: `https://site.api.espn.com/apis/site/v2/sports/football/nfl/scoreboard?dates=20250807` returned `season.type: 1`, `slug: "preseason"`, `week.number: 2`, event `401773001`, kickoff `2025-08-07T23:00Z`, and `STATUS_FINAL`. Playoff edge case: `https://site.api.espn.com/apis/site/v2/sports/football/nfl/scoreboard?dates=20260110` returned `season.type: 3`, `slug: "post-season"`, event `401772979`, note `NFC Wild Card Playoffs`, and final scores 34–31. Future edge case (re-verified 2026-11-17 against the live API): `https://site.api.espn.com/apis/site/v2/sports/football/nfl/scoreboard?dates=20261129` returned 10 scheduled future games, all with `status.type.state: "pre"`, ISO UTC kickoffs (`2026-11-29T18:00Z`), and `week.number: 12` present even pregame. An earlier sample of `dates=20260910` likewise returned event `401872657` at `2026-09-11T00:35Z`. The endpoint is date-addressable and exposes the published future schedule with kickoff times and week numbers, but the exact horizon is publisher-controlled.

Team endpoint sample (same fetched response):

```json
{
  "sports": [
    {
      "id": "20",
      "leagues": [
        {
          "id": "28",
          "abbreviation": "NFL",
          "season": { "year": 2026 },
          "teams": [
            {
              "team": {
                "id": "22",
                "abbreviation": "ARI",
                "displayName": "Arizona Cardinals",
                "uid": "s:20~l:28~t:22",
                "isActive": true
              }
            },
            {
              "team": {
                "id": "1",
                "abbreviation": "ATL",
                "displayName": "Atlanta Falcons",
                "uid": "s:20~l:28~t:1",
                "isActive": true
              }
            }
          ]
        }
      ]
    }
  ]
}
```

This supplies stable ESPN team IDs, abbreviations, names, and UIDs. **The fetched team shape did not contain conference/division fields.** Store a versioned app-owned division map (or manually curate one annually); do not infer division from the event.

### Coverage, updates, posture

The verified league calendar enumerates preseason, regular season weeks 1–18, and postseason (wild card through Super Bowl). A date query can return both completed and future games. **Addressing caveat (verified 2026-11-17):** `dates=YYYYMMDD` reliably selects the target day, but `season=YYYY&seasontype=1|2|3` sweeps returned the identical current-week payload on `site.api.espn.com` (14 events for every variant), so do not depend on phase-sweep parameters; iterate `dates=` windows instead. The samples prove final flags and scores, but **we could not verify a documented publication latency** or a public request quota. ESPN's public consumer terms apply to ESPN products and include restrictions; the terms are not an API license or SLA. Treat this endpoint as unofficial and subject to breaking changes, blocking, or host changes. The old `site.api.espn.com` endpoint worked in the fetch; the requested `sports.api.espn.com` endpoint failed here, so make the host configurable.

## 2. nflverse static datasets

### Real release URLs and shapes

The repository root describes automated releases: [nflverse-data](https://github.com/nflverse/nflverse-data). The schedules release metadata was fetched at [release API](https://api.github.com/repos/nflverse/nflverse-data/releases/tags/schedules), and the CSV was fetched at [games.csv](https://github.com/nflverse/nflverse-data/releases/download/schedules/games.csv). The current release asset is named `games.csv` (not `schedules.csv` or `results.csv`). Its actual header begins:

```csv
game_id,season,game_type,week,gameday,weekday,gametime,away_team,away_score,home_team,home_score,location,result,total,overtime,old_game_id,gsis,nfl_detail_id,pfr,pff,espn,ftn,...,div_game,roof,surface,temp,wind,...
1999_01_MIN_ATL,1999,REG,1,1999-09-12,Sunday,,MIN,17,ATL,14,Home,-3,31,0,1999091210,...
```

The release body says it is “NFL game/schedule data,” is maintained in [nfldata](https://github.com/nflverse/nfldata/blob/master/data/games.rds), and updates automatically when the linked file changes. `game_type` distinguishes regular season (`REG`); the same dataset is intended to contain preseason/postseason rows where available. `gameday` is a date (`YYYY-MM-DD`); `gametime` is a separate local-looking time column and was blank in the illustrative historical rows, so timezone/offset semantics are **not guaranteed by this CSV**. `game_id` is a nflverse composite such as `1999_01_MIN_ATL`; `old_game_id` is another identifier, and `espn` is a separate provider ID column. Do not assume its `game_id` equals ESPN's event ID.

Team release metadata was fetched at [teams release API](https://api.github.com/repos/nflverse/nflverse-data/releases/tags/teams), with CSV asset [teams_colors_logos.csv](https://github.com/nflverse/nflverse-data/releases/download/teams/teams_colors_logos.csv). The release describes “NFL team names, colors, logo urls, and more”; it is a branding/team lookup, not a division source. The fetched release metadata says the repository license is [Creative Commons Attribution 4.0](https://github.com/nflverse/nflverse-data), while no `LICENSE` file exists at the repository root. Preserve attribution and verify the current release terms before redistribution.

### Coverage and risks

Releases are static files, not an operational score API. They cover historical seasons and whatever future schedule the maintainer has published; **I could not verify a guaranteed future horizon or post-game update latency**. Scores are numeric (`away_score`, `home_score`) and a completed game can be recognized by populated scores, but there is no ESPN-style `completed`/`final` status in the shown CSV header. Use release timestamps/ETags and only finalize after a second check or manual confirmation. Static GitHub assets are excellent for a weekly bulk sync and reproducible fallback, but depend on GitHub Actions, upstream data acquisition, and maintainer continuity.

## 3. TheSportsDB

### Real endpoint and shape

Verified free-key endpoint: `https://www.thesportsdb.com/api/v1/json/123/eventsday.php?d=2025-09-07&s=American%20Football`. (The old key `3` returned an explicit “permanently disabled” response; `123` returned data.) The response included NFL events mixed with CFL events; an NFL item was:

```json
{
  "idEvent": "2261189",
  "idAPIfootball": "17316",
  "strTimestamp": "2025-09-07T17:00:00",
  "strLeague": "NFL",
  "strSeason": "2025",
  "strHomeTeam": "Atlanta Falcons",
  "strAwayTeam": "Tampa Bay Buccaneers",
  "intHomeScore": "20",
  "intAwayScore": "23",
  "intRound": "1",
  "dateEvent": "2025-09-07",
  "dateEventLocal": "2025-09-07",
  "strTime": "17:00:00",
  "strTimeLocal": "13:00:00",
  "idHomeTeam": "134942",
  "idAwayTeam": "134945",
  "strStatus": "FT",
  "strPostponed": "no"
}
```

The sample has numeric string IDs, UTC-ish `strTimestamp` without an offset, and separate local time fields. Because the timestamp lacks a timezone and the endpoint mixes leagues, normalize only after selecting `strLeague == "NFL"`; prefer a venue/timezone mapping or treat the UTC contract as unverified. `FT` and populated score fields mark final in this sample. **I could not verify latency, a complete future-season schedule, or a stable cross-endpoint ID contract from the free documentation.** No division field appeared.

### Terms, limits, stability

The official [Free Sports API page](https://www.thesportsdb.com/api.php/) says free JSON access is available, while “larger limits” and V2 (including two-minute livescores) are premium; it does not state a precise free request-per-minute number on the fetched page. The free key has already changed (`3` disabled), demonstrating operational risk. Coverage is community-maintained and NFL event quality (timezone, league filtering, postponements, and future schedule) needs validation each sync. Use it only as a secondary cross-check, not the source of truth.

## Recommendation

1. **Weekly bulk sync:** query ESPN by date for the next 7–14 days plus the previous 7 days; upsert event ID, season/type/week, UTC kickoff, home/away ESPN team IDs and abbreviations. Also walk the calendar with `dates=` windows at season setup (not `season`/`seasontype` sweeps — see addressing caveat above) so the pick'em board has every currently published future game.
2. **Gameday score sync:** poll only dates containing games every 15–30 minutes while games are live and for several hours afterward; set `final` only when `competitions[].status.type.completed == true` (and retain raw status). ESPN's samples show no completion timestamp, so record local `synced_at` rather than inventing one.
3. **Mapping to the current schema** (`pkgs/db/src/db/schema.ts`: `ref_game` today holds only season, week, home/away team ids; scores live in `game_result`):
   - new `ref_game.kickoff_at` ← `event.date` (ISO UTC string)
   - new `ref_game.external_id` ← `event.id` (string, unique per game; also the key for repair re-fetches)
   - `game_result.home_score` / `away_score` ← `competitors[].score` split by `homeAway`; `winning_team_id` ← competitor with `winner: true`
   - season/week ← `season.year` (or `season.type` for phase) and `week.number`
   - Keep a provider column and raw JSON snapshots for repair. Maintain an app-owned team table keyed by ESPN team ID and abbreviation, with division/conference maintained as reviewed reference data.
4. Maintain an app-owned team table keyed by ESPN team ID and abbreviation, with division/conference maintained as reviewed reference data (no division field exists in any surveyed source response).
5. **Fallback:** if ESPN fails or returns a schema mismatch, use the latest nflverse `games.csv` release for schedule/scores and leave uncertain finals for manual entry. TheSportsDB is a cross-check only. Never overwrite a known final with a null/in-progress value; alert on changed kickoff/team pairing.

## Risks & mitigations

- **Unofficial ESPN API breakage/blocking:** configurable host, strict JSON schema checks, cache, exponential backoff, low cadence, raw snapshots, nflverse/manual fallback.
- **Schedule changes:** re-sync previous and next weeks; preserve an audit trail; do not lock picks until kickoff in stored UTC.
- **No ESPN division field:** version an app-owned division map and review annually; use provider IDs, not display names, as keys.
- **nflverse static latency/maintainer risk:** pin release URLs, record release timestamp/hash, test headers, and retain manual entry.
- **TheSportsDB ambiguity/throttling:** filter NFL explicitly, normalize timezone conservatively, respect the free tier, and do not make it authoritative.
- **Licensing/terms:** keep the app private and noncommercial; do not redistribute logos or bulk data unnecessarily; review Disney/ESPN terms and nflverse CC BY attribution before deployment. This report does not constitute legal advice.

## Sources

- [ESPN scoreboard, requested sports host](https://sports.api.espn.com/apis/site/v2/sports/football/nfl/scoreboard?dates=20250907) (requested host; fetch failed here with certificate/503)
- [ESPN scoreboard, verified site host, regular](https://site.api.espn.com/apis/site/v2/sports/football/nfl/scoreboard?dates=20250907)
- [ESPN scoreboard, verified preseason](https://site.api.espn.com/apis/site/v2/sports/football/nfl/scoreboard?dates=20250807)
- [ESPN scoreboard, verified playoffs](https://site.api.espn.com/apis/site/v2/sports/football/nfl/scoreboard?dates=20260110)
- [ESPN scoreboard, verified future](https://site.api.espn.com/apis/site/v2/sports/football/nfl/scoreboard?dates=20260910)
- [ESPN teams](https://site.api.espn.com/apis/site/v2/sports/football/nfl/teams)
- [Disney/ESPN Terms of Use](https://disneytermsofuse.com/english/)
- [nflverse-data repository](https://github.com/nflverse/nflverse-data)
- [nflverse schedules release metadata](https://api.github.com/repos/nflverse/nflverse-data/releases/tags/schedules)
- [nflverse games.csv](https://github.com/nflverse/nflverse-data/releases/download/schedules/games.csv)
- [nflverse teams release metadata](https://api.github.com/repos/nflverse/nflverse-data/releases/tags/teams)
- [nflverse teams_colors_logos.csv](https://github.com/nflverse/nflverse-data/releases/download/teams/teams_colors_logos.csv)
- [nflreadr schedules dictionary](https://nflreadr.nflverse.com/articles/dictionary_schedules.html)
- [TheSportsDB verified NFL eventsday response](https://www.thesportsdb.com/api/v1/json/123/eventsday.php?d=2025-09-07&s=American%20Football)
- [TheSportsDB Free Sports API](https://www.thesportsdb.com/api.php/)
