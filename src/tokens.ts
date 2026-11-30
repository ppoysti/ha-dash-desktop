/**
 * Design tokens — mirror the decisions log (claude/dashboard-decisions.md, "Design system").
 * Change values here, not in components.
 */
/** Default palette. Every key can be overridden from the card YAML (`colors:`). */
export const palette = {
  canvas: '#111111',
  card: '#191919',
  hairline: '#242424',
  area: '#212121', // inner grey areas (readings)
  control: '#2a2a2a', // pressable on section background
  controlInArea: '#333333', // pressable inside a grey area
  ring: '#3a3a3a',
  dim: '#262626',
  avatar: '#2e2e2e',
  zeroBar: '#4a4a4a', // dimmed bar for a 0 ° reading
  selected: '#f2f2f2',
  onSelected: '#111111',
  text: '#ffffff',
  textSoft: '#e6e6e6',
  label: '#a3a3a3',
  icon: '#8f8f8f',
  forecastIcon: '#cfcfcf',
  disabled: '#6b6b6b',
  green: '#5BD69A',
  amber: '#F2C14E',
  red: '#F06A6A',
  blue: '#5B8FD9',
  tempWarm: '#F06A6A', // temperatures above 0 (the phone uses a softer coral)
  tempCold: '#5B8FD9', // temperatures below 0
  lightBlue: '#a9c4ee', // holiday text, precipitation
  warm: '#FFB36B', // lights on, 2700 K
  amberTint: '#2a2414',
  redTint: '#3d1c1c',
  bannerTint: '#2e1616',
} as const;

export type PaletteKey = keyof typeof palette;

/**
 * Phone palette ("Nordic Night", concept canvas "HA Dash – Sleek concept", 30 Nov): neutral
 * green-greys with a soft green accent. Applied as CSS variables on the phone's root, so the wall
 * keeps the default palette; `colors:` from the card YAML still win over both.
 * Surfaces: canvas → card → one grey for everything on a card (areas, buttons, chips, tiles)
 * → one shade lighter for things inside those.
 */
export const phonePalette: Partial<Record<PaletteKey, string>> = {
  // Forest green (30 Nov, Panu): greys tinted toward a muted pine, between the "Green" and "Deeper green" mocks
  canvas: '#09130f',
  card: '#12221c',
  hairline: '#1e332a',
  area: '#1c3127',
  control: '#1c3127',
  controlInArea: '#243c32',
  ring: '#2b4539',
  dim: '#16281f',
  avatar: '#243c32',
  zeroBar: '#466555',
  selected: '#e5efe8',
  onSelected: '#09130f',
  text: '#ebf2ee',
  textSoft: '#c6d4cc',
  label: '#92a99c',
  icon: '#92a99c',
  forecastIcon: '#aec2b6',
  disabled: '#779184',
  green: '#8CD47E',
  amber: '#F2C14E',
  red: '#F06A6A',
  blue: '#7FB2FF',
  tempWarm: '#FF8F73',
  tempCold: '#7FB2FF',
  lightBlue: '#a9c8f0',
  warm: '#FFB36B',
  amberTint: '#2a2414',
  redTint: '#3d1c1c',
  bannerTint: '#2e1616',
};
/** The phone palette as CSS variables (see paletteVars for the YAML overrides on top). */
export const phoneVars = () => Object.fromEntries(Object.entries(phonePalette).map(([k, v]) => [cssVar(k as PaletteKey), v as string]));

/** CSS variable name for a palette key: green → --hd-green */
export const cssVar = (k: PaletteKey) => `--hd-${k.replace(/[A-Z]/g, (m) => '-' + m.toLowerCase())}`;

/**
 * Colours as CSS variables with the defaults as fallback, so components never hard-code a colour.
 * The card sets the variables from `colors:` on its root element.
 */
export const c = Object.fromEntries(Object.entries(palette).map(([k, v]) => [k, `var(${cssVar(k as PaletteKey)}, ${v})`])) as {
  readonly [K in PaletteKey]: string;
};

/** Root style that applies colour overrides from the config. Unknown keys are ignored. */
export function paletteVars(overrides: Partial<Record<string, string>> | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(overrides ?? {})) if (k in palette && typeof v === 'string') out[cssVar(k as PaletteKey)] = v;
  return out;
}

/** A colour at `pct` % strength over transparent (works with CSS variables; iPadOS 16.2+). */
export const alpha = (colour: string, pct: number) => `color-mix(in srgb, ${colour} ${pct}%, transparent)`;

/** Identity colours for people and vacuum rooms (exceptions to "colour = status only"). */
export const identity = { green: c.green, red: c.red, amber: c.amber, blue: c.blue } as const;

export const space = { gap: 8, iconText: 6, inline: 16 } as const;
export const radius = { card: 20, area: 12, control: 12, tile: 10, tabBar: 14, tab: 10 } as const;
export const size = { control: 44, dot: 7, iconInline: 18, iconTile: 22, lightsHeight: 220 } as const;

export const type = {
  key: { fontSize: 32, fontWeight: 600, lineHeight: 1.1 },
  secondary: { fontSize: 22, fontWeight: 500, lineHeight: 1.2 },
  status: { fontSize: 22, fontWeight: 600, lineHeight: 1.2 },
  title: { fontSize: 16, fontWeight: 600 },
  body: { fontSize: 15, fontWeight: 500 },
  event: { fontSize: 14, fontWeight: 400 },
  label: { fontSize: 13, fontWeight: 400, color: c.label },
  axis: { fontSize: 12, color: c.icon },
} as const;

/** Status colour by level. */
export type Level = 'ok' | 'warn' | 'alert';
export const levelColour: Record<Level, string> = { ok: c.green, warn: c.amber, alert: c.red };
export const levelTint: Record<Exclude<Level, 'ok'>, string> = { warn: c.amberTint, alert: c.redTint };

/** Temperature colour: red above 0, blue below, white at 0 (whole degrees). */
export function tempColour(t: number | undefined): string {
  if (t === undefined) return c.text;
  const r = roundTemp(t);
  return r > 0 ? c.tempWarm : r < 0 ? c.tempCold : c.text;
}

/** Whole degrees, half away from zero (−4.5 → −5, 16.8 → 17). */
export function roundTemp(t: number): number {
  return Math.sign(t) * Math.round(Math.abs(t));
}
