# PROTOTYPE (throwaway): invite and membership screens

Primary-source UI prototype for GitHub issue **Prototype the invite and membership screens** (#22), part of **Wayfinder map: NFL Pick'em app — from hand-tracked picks to a live group app** (#1). Nothing here is production code or connected to a backend.

## Run

```sh
git checkout prototype/membership-screens
bun install
cd apps/nfl-app
bun dev
```

Open:

```text
http://localhost:5173/prototype/membership-screens?variant=D&screen=invite
```

Use the bottom arrows or left/right arrow keys to change variants. The top **Prototype** bar selects a screen, switches the launch/mixed roster, resets in-memory state, and toggles light/dark mode.

## Variants

- **D — Synthesis** (default): Option A's layout in Option C's type-led stone/orange visual language, with light and dark treatments. This is the synthesis requested after the first human review.
- **A — Guided**: focused forms, familiar dialogs, sectioned Owner settings, and a roster table.
- **B — Workflow**: split entry screens, stepped creation, and master/detail roster. Rejected in the first human review; retained only as source material.
- **C — Utility**: type-led entry and dense operations tables. Its styling informed D; both light and dark modes are available.

## Screens

Use `?screen=` with any variant:

- `invite`: fresh personal Invite Link, display name pre-filled and editable.
- `used`: consumed link in a different browser, plus the same-browser straight-in preview.
- `unknown`: unknown token.
- `landing`: zero Leagues; Create a League or ask an Owner for an Invite Link.
- `create`: display name + League name; lands inside as Owner and Player #1.
- `settings`: Owner-only roster, Add Player, Copy link, Re-issue, Remove, Rename, and typed-name Delete League.
- `single`: one League goes straight to its destination without a picker stop.
- `picker`: two or more Leagues; League cards plus a create action.
- `league`: destination with the compact header switcher and Owner-only settings gate.

The launch roster is Vic (Owner, live identity), Jesse, Hector, Kane, and Ale (token-carrying placeholders). The **Roster → 2 entered** control previews mixed invite states. All mutations and the prototype toast are in memory only; **Reset demo** restores the launch world.
