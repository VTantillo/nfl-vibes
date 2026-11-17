# NFL Vibes

- I want to build an application to track my pick the winners of the NFL games throughout the season
- I want to see given my picks who will be in the play-offs and come up with the play-off bracket so I can predict that too.
  - That means needing to keep track of the divisions for each team and figuring out who the wild card teams will be.
- At the end of every week, I should get the opportunity to update my picks.
- It should keep track of my record overall and week to week.
- Would be cool to have the ability to track my friends predictions as well

## Structure

```
nfl-vibes/
├─ apps/
│  └─ nfl-app/            # Tanstack Start Application
├─ pkgs/
│  └─ db/                 # Database schema & migrations (Drizzle ORM, SQLite)
├─ GLOSSARY.md            # Domain vocabulary
├─ docs/adr/              # Architecture decision records
└─ local.env
```

## Tech stack

- Bun for managing TS dependencies
- Database
  - SQLite (see [ADR 0001](docs/adr/0001-sqlite.md))
  - Drizzle ORM + reylo (typed SQL queries)
- Front-end
  - Tanstack start
  - Tanstack query, form, table as well
  - ShadcnUI + Tailwind
  - Jotai
