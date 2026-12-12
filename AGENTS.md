# AGENTS.md

## Agent skills

### Issue tracker

Issues live in GitHub Issues on `VTantillo/nfl-vibes`. See `docs/agents/issue-tracker.md`.

### Triage labels

Default triage label vocabulary (`needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`). See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: `GLOSSARY.md` at the repo root, ADRs in `docs/adr/`. See `docs/agents/domain.md`.

### ui-sdk

Before using ui-sdk in `apps/nfl-app`, follow the ui-sdk skill if it's installed, and read `apps/nfl-app/node_modules/@ui-sdk/react/docs/llms.txt`. To build a new component, also search `apps/nfl-app/node_modules/@ui-sdk/react/docs/core.md` by heading, and read `rendering.md` next to it.

### Testing

Test application logic, handlers, and database/query seams only. Skip UI display, SSR markup, DOM, and ui-sdk agent/rendering tests (even when a skill such as `ui-sdk` asks for them); VTantillo verifies UI display directly.

### Commits

Implementing a ticket ends with the work staged and reported to VTantillo for feedback — what changed and how it was verified. The commit lands only after approval, with unrelated in-flight changes kept out of it.
