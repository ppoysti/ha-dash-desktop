# ha-dash-desktop

Hallway wall dashboard for Home Assistant — a React custom card that fills a panel-mode Lovelace view on a landscape tablet (10" up to 12.9"; designed on an iPad Pro 11"). The same card has a phone layout (portrait, 375–440 px wide): lights, climate, vacuum and status behind a bottom tab bar.

Design source of truth: the Claude Design mockup "HA Dash – hallway wall iPad" and the decisions log (`claude/dashboard-decisions.md` in the HA Dash project).

## Develop

```sh
npm install
npm run dev          # http://localhost:5173  (mock Home Assistant)
                     # ?size=1080x800 for the smallest 10" target, ?size=1366x1024 for 12.9"
                     # phone layout: open it in a narrow window (e.g. 393×852 in the browser's device mode)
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
# layout: auto (default: phone layout below 700 px wide) | wall | phone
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
- `src/App.tsx` — the screen grid, plus what spans sections (offline dimming, auto-return, tab dots, leak banner)
- `src/hass.ts` — `hass` typing and hooks for reading entities and calling actions
- `src/data.ts` — data that isn't in `hass.states`: history, forecasts, Nord Pool prices
- `src/entities.ts` — device entity ids (nothing personal)
- `src/config.ts` — personal settings schema + neutral defaults
- `src/tokens.ts` — design tokens (colours, spacing, type)
- `src/ui/` — shared building blocks (Card, Area, Header, Button, Segmented, Strip, Chip…)
- `src/phone/` — the phone layout (tab bar; its own Lights and Climate tabs, the wall's Vacuum and Maintenance)
- `src/sections/` — one file per dashboard section (each starts with a short comment on what it shows)
- `src/editor/` — the settings form HA shows under "Edit card" (schema, labels, YAML ⇄ form conversion)
- `src/dev/` — dev harness and mock `hass` (not part of the build)
