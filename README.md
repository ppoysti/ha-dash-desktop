# ha-dash-desktop

Hallway wall dashboard for Home Assistant — a React custom card that fills a panel-mode Lovelace view on a landscape tablet (10" up to 12.9"; designed on an iPad Pro 11").

Design source of truth: the Claude Design mockup "HA Dash – hallway wall iPad" and the decisions log (`claude/dashboard-decisions.md` in the HA Dash project).

## Develop

```sh
npm install
npm run dev          # http://localhost:5173  (mock Home Assistant)
                     # ?size=1080x800 for the smallest 10" target, ?size=1366x1024 for 12.9"
npm run typecheck
```

## Build & install

```sh
npm run build        # → dist/ha-dash.js (one self-contained ES module, Inter font inlined)
```

**Releases.** Bump `version` in `package.json` and push to `main`: the Release workflow builds the card and publishes `ha-dash.js` as GitHub release `v<version>` (pushing a `v*` tag by hand works too). Pushes that don't change the version don't make a release.

**Install / update through the Marketplace (HACS).** Add this repository as a custom repository of type *Dashboard*, install it, and Home Assistant registers the resource and offers each new release as an update (with cache-busting).

Then create a dashboard view in **Panel** mode with one card:

```yaml
type: custom:ha-dash-card
# personal settings: see src/config.ts
```

Kiosk Mode (a separate Marketplace/HACS plugin) hides the HA header and sidebar for the wall user only:

```yaml
kiosk_mode:
  user_settings:
    - users: ["wall-user"]
      kiosk: true
```

**Never put secrets in this bundle** — everything under `/config/www` is publicly readable at `/local/`. The card gets all data through the logged-in user's own connection (`hass`); the car PIN is checked by `script.unlock_car` in Home Assistant.

## Layout of the code

- `src/card.tsx` — the `ha-dash-card` custom element (shadow DOM, receives `hass`)
- `src/App.tsx` — the screen grid
- `src/entities.ts` — device entity ids (nothing personal)
- `src/config.ts` — personal settings schema + neutral defaults
- `src/tokens.ts` — design tokens (colours, spacing, type)
- `src/ui/` — shared building blocks (Card, Area, Header, Button, Segmented, Strip, Chip…)
- `src/sections/` — one folder per dashboard section
- `src/dev/` — dev harness and mock `hass` (not part of the build)
