/**
 * Weather scenes (concept canvas "HA Dash – Sleek concept", board "Weather scenes", 30 Nov).
 * One picture per weather group, day and night; the ground is snowy below 0 °C. Used as the phone
 * header (only the 32 px horizon strip is drawn here; the sky is a CSS fade) and behind the wall
 * clock (360 × 272).
 *
 * Rule: nothing busy behind text. Sky is plain; sun, moon, clouds, rain, snow and lightning go only
 * in the art areas (wall: right of the clock + the landscape; phone: the horizon strip).
 * The markup is built from fixed numbers only (no user data), so it's safe to inject as SVG.
 */
import { useEntity, useNumber } from './hass';
import { E } from './entities';

export type SceneGroup = 'clear' | 'partly' | 'cloudy' | 'fog' | 'rain' | 'snow' | 'storm';

/** HA condition → scene. Same groups as the condition icons; windy → partly, exceptional → cloudy. */
export const SCENE_OF: Record<string, SceneGroup> = {
  sunny: 'clear',
  'clear-night': 'clear',
  partlycloudy: 'partly',
  windy: 'partly',
  'windy-variant': 'partly',
  cloudy: 'cloudy',
  exceptional: 'cloudy',
  fog: 'fog',
  rainy: 'rain',
  pouring: 'rain',
  snowy: 'snow',
  'snowy-rainy': 'snow',
  hail: 'snow',
  lightning: 'storm',
  'lightning-rainy': 'storm',
};

/** The "HA Dash phone" theme's background; the phone now paints the status-bar strip in the scene's sky instead. */
export const SCENE_TOP = '#08110c'; // = the Green canvas; the HA Dash phone theme should use the same

/** Sky colour per scene: [day, night]. Day skies keep white text at 6:1 or better. */
export const SKY: Record<SceneGroup, [string, string]> = {
  clear: ['#36665a', '#0e2418'],
  partly: ['#3c6458', '#10231a'],
  cloudy: ['#47625a', '#13221b'],
  fog: ['#50675f', '#17261e'],
  rain: ['#405c53', '#0e1f17'],
  snow: ['#4b665d', '#13241b'],
  storm: ['#344a42', '#0b1711'],
};

const hex = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
/** Mix two #rrggbb colours: t = 0 → a, 1 → b. */
export const mixHex = (a: string, b: string, t: number) =>
  '#' + hex(a).map((x, i) => Math.round(x + (hex(b)[i] - x) * t).toString(16).padStart(2, '0')).join('');

/** Flat-bottomed cloud, (x, y) = bottom-left. Solid (pre-mixed with the sky) so a sun behind it stays hidden. */
function cloud(sky: string, x: number, y: number, w: number, fill: string, op: number) {
  const h = w * 0.42;
  const f = mixHex(sky, fill, Math.min(op, 1));
  const n = (v: number) => v.toFixed(1);
  return (
    `<g fill="${f}"><rect x="${x}" y="${n(y - h * 0.45)}" width="${w}" height="${n(h * 0.45)}" rx="${n(h * 0.22)}"/>` +
    `<circle cx="${n(x + w * 0.3)}" cy="${n(y - h * 0.45)}" r="${n(w * 0.2)}"/><circle cx="${n(x + w * 0.58)}" cy="${n(y - h * 0.55)}" r="${n(w * 0.26)}"/><circle cx="${n(x + w * 0.8)}" cy="${n(y - h * 0.4)}" r="${n(w * 0.15)}"/></g>`
  );
}

/** Hills, trees and the front ground (snowy when cold). */
function ground(W: number, H: number, y0: number, day: boolean, cold: boolean, phone: boolean) {
  const far = day ? '#4b7655' : '#183524';
  const tree = day ? '#28493a' : '#0a1a10';
  const front = cold ? (day ? '#e3eee4' : '#a6b9aa') : day ? '#5c8c58' : '#1c3d26';
  let s = `<path d="M0 ${y0 + 10} C ${W * 0.2} ${y0 - 6}, ${W * 0.38} ${y0 + 8}, ${W * 0.55} ${y0 + 2} S ${W * 0.85} ${y0 - 6}, ${W} ${y0 + 6} L${W} ${H} L0 ${H}Z" fill="${far}"/>`;
  const sc = phone ? 0.55 : 1;
  const trees: [number, number][] = [
    [W * 0.68, y0 + 6],
    [W * 0.73, y0 + 8],
    [W * 0.16, y0 + 10],
    [W * 0.21, y0 + 12],
  ];
  s += `<g fill="${tree}">` + trees.map(([x, y]) => `<path d="M${x.toFixed(0)} ${y} l${(9 * sc).toFixed(1)} ${(-32 * sc).toFixed(1)} l${(9 * sc).toFixed(1)} ${(32 * sc).toFixed(1)}z"/>`).join('') + '</g>';
  const fy = y0 + (phone ? 14 : 44);
  s += `<path d="M0 ${fy + 6} C ${W * 0.25} ${fy - 6}, ${W * 0.47} ${fy + 6}, ${W * 0.7} ${fy} S ${W * 0.92} ${fy - 2}, ${W} ${fy + 3} L${W} ${H} L0 ${H}Z" fill="${front}"/>`;
  return s;
}

const SUN = '#F2C14E';
const PALE_SUN = '#f6e2a6';
const MOON = '#eef2ec';
const RAIN = '#7FB2FF';

/**
 * Phone horizon strip: 393 × 32 (the header's bottom 32 px). Drawn in the 393 × 136 header space and
 * shifted up by 104, so it lines up with the concept board.
 */
export function phoneStrip(g: SceneGroup, day: boolean, cold: boolean) {
  const sky = SKY[g][day ? 0 : 1];
  const W = 393;
  const H = 136;
  const y0 = 118;
  const cl = day ? '#dfe5e1' : '#5f6964';
  const hint = day ? `<circle cx="362" cy="${y0 - 6}" r="8" fill="${PALE_SUN}" opacity=".55"/>` : `<circle cx="362" cy="${y0 - 6}" r="7" fill="${MOON}" opacity=".28"/>`;
  const storm = day ? '#a9b2ad' : '#4d5650';
  let art = '';
  if (g === 'clear') {
    art += day ? `<circle cx="352" cy="${y0}" r="10" fill="${SUN}"/>` : `<circle cx="352" cy="${y0 - 2}" r="8" fill="${MOON}"/><circle cx="355.5" cy="${y0 - 4.5}" r="7" fill="${sky}"/>`;
    if (!day) art += `<path d="M-10 ${y0 + 2} C 90 104, 190 120, 280 108 S 370 104, 410 104 L410 114 C 320 118, 250 126, 170 124 S 40 128,-10 130Z" fill="#8CD47E" opacity=".14"/>`;
  } else if (g === 'partly') {
    art += day ? `<circle cx="356" cy="${y0 - 4}" r="9" fill="${SUN}"/>` : `<circle cx="356" cy="${y0 - 4}" r="7" fill="${MOON}"/><circle cx="359" cy="${y0 - 6.5}" r="6" fill="${sky}"/>`;
    art += cloud(sky, 322, y0 + 4, 38, cl, 0.55);
  } else if (g === 'cloudy') {
    art += hint + cloud(sky, 300, y0 + 2, 34, cl, 0.45) + cloud(sky, 332, y0 + 6, 44, cl, 0.55);
  } else if (g === 'fog') {
    art += hint;
  } else {
    art += hint + cloud(sky, 318, y0 + 2, 46, g === 'storm' ? storm : cl, 0.55);
    if (g === 'storm') art += `<path d="M346 ${y0 + 2} l-5 9 h5 l-3 9 l10 -13 h-5 l3 -5z" fill="${SUN}"/>`;
  }
  let over = '';
  const xs = Array.from({ length: 10 }, (_, i) => 24 + i * 28);
  if (g === 'fog') over = `<g fill="${MOON}" opacity="${day ? 0.24 : 0.14}"><rect x="-10" y="${y0 - 2}" width="413" height="7" rx="3.5"/><rect x="40" y="${y0 + 9}" width="360" height="6" rx="3"/></g>`;
  if (g === 'rain' || g === 'storm') over = `<g stroke="${RAIN}" stroke-width="1.4" stroke-linecap="round" opacity=".4">` + xs.map((x, i) => `<path d="M${x} ${y0 + 2 + (i % 2) * 4} l-2 6"/>`).join('') + '</g>';
  if (g === 'snow') over = `<g fill="${MOON}" opacity=".65">` + Array.from({ length: 11 }, (_, i) => `<circle cx="${20 + i * 26}" cy="${y0 + (i % 3) * 4}" r="1.4"/>`).join('') + '</g>';
  return `<g transform="translate(0 -104)">${art}${ground(W, H, y0, day, cold, true)}${over}</g>`;
}

/** Wall clock card picture, 360 × 272 (for the wall restyle). */
/**
 * The sun / moon / clouds / rain etc. of the wall scene, in the 360 × 272 coordinates (art area x 262–352,
 * y 60–150). The Hero draws it in its own layer pinned under the status pill, so it never slides up
 * behind the pill when the card is wide and short (the landscape layer is cropped from the top then).
 */
export function wallArt(g: SceneGroup, day: boolean) {
  return sceneParts(g, day).art;
}

/** The landscape layer: sky, the clear-night glow, ground, fog bands, rain/snow over the ground. Art is drawn separately (wallArt). */
export function wallScene(g: SceneGroup, day: boolean, cold: boolean) {
  return sceneParts(g, day, cold).land;
}

function sceneParts(g: SceneGroup, day: boolean, cold = false) {
  const sky = SKY[g][day ? 0 : 1];
  const W = 360;
  const H = 272;
  const top = day ? mixHex(sky, SCENE_TOP, 0.3) : mixHex(SCENE_TOP, sky, 0.35);
  const id = `hd-sky-${g}-${day ? 'd' : 'n'}`;
  let s = `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${top}"/><stop offset=".6" stop-color="${sky}"/></linearGradient></defs><rect width="${W}" height="${H}" fill="url(#${id})"/>`;
  // Art area A: x 262–352, y 60–150 (right of the clock). Landscape: y ≥ 160.
  const cx = 314;
  const cy = 96;
  const cl = day ? '#dfe5e1' : '#5f6964';
  const cop = day ? 0.45 : 0.38;
  const hint = day
    ? `<circle cx="${cx + 10}" cy="${cy - 12}" r="26" fill="${SUN}" opacity=".16"/><circle cx="${cx + 10}" cy="${cy - 12}" r="14" fill="${PALE_SUN}" opacity=".55"/>`
    : `<circle cx="${cx + 10}" cy="${cy - 12}" r="24" fill="${MOON}" opacity=".07"/><circle cx="${cx + 10}" cy="${cy - 12}" r="11" fill="${MOON}" opacity=".28"/>`;
  const dots = (pts: [number, number][], r: number) => pts.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="${r}"/>`).join('');
  const stars = `<g fill="${MOON}" opacity=".6">${dots([[276, 70], [344, 140], [282, 146], [270, 110]], 1.1)}</g>`;
  let art = '';
  if (g === 'clear') {
    if (day) art += `<circle cx="${cx}" cy="${cy}" r="30" fill="${SUN}" opacity=".10"/><circle cx="${cx}" cy="${cy}" r="17" fill="${SUN}"/>`;
    else
      art +=
        `<circle cx="${cx}" cy="${cy}" r="14" fill="${MOON}"/><circle cx="${cx + 6}" cy="${cy - 4}" r="12" fill="${sky}"/>` +
        `<g fill="${MOON}" opacity=".6">${dots([[276, 70], [344, 128], [282, 140], [340, 64]], 1.1)}</g>`;
    // faint glow on the horizon belongs to the landscape
    s +=
        `<path d="M-10 180 C 80 164, 170 182, 250 168 S 340 162, 380 160 L380 174 C 300 180, 240 190, 160 188 S 40 194,-10 198Z" fill="#8CD47E" opacity=".14"/>`;
  } else if (g === 'partly') {
    art += day ? `<circle cx="${cx + 8}" cy="${cy - 10}" r="16" fill="${SUN}"/>` : `${stars}<circle cx="${cx + 8}" cy="${cy - 10}" r="12" fill="${MOON}"/><circle cx="${cx + 13}" cy="${cy - 13}" r="10" fill="${sky}"/>`;
    art += cloud(sky, 272, cy + 30, 72, cl, cop + 0.25);
  } else if (g === 'cloudy') {
    art += hint + cloud(sky, 282, cy - 4, 62, cl, cop) + cloud(sky, 268, cy + 34, 80, cl, cop + 0.15);
  } else if (g === 'fog') {
    art += day
      ? `<circle cx="${cx}" cy="${cy}" r="28" fill="${SUN}" opacity=".12"/><circle cx="${cx}" cy="${cy}" r="15" fill="${PALE_SUN}" opacity=".6"/>`
      : `<circle cx="${cx}" cy="${cy}" r="22" fill="${MOON}" opacity=".06"/><circle cx="${cx}" cy="${cy}" r="12" fill="${MOON}" opacity=".3"/>`;
  } else {
    art += hint + cloud(sky, 268, cy + 8, 80, g === 'storm' ? (day ? '#a9b2ad' : '#4d5650') : cl, cop + 0.2);
    const streaks = (pts: [number, number][], w: number, op: number) =>
      `<g stroke="${RAIN}" stroke-width="${w}" stroke-linecap="round" opacity="${op}">` + pts.map(([x, y]) => `<path d="M${x} ${y} l-3 9"/>`).join('') + '</g>';
    if (g === 'rain') art += streaks([[284, 116], [300, 124], [316, 114], [332, 122], [292, 138], [324, 140]], 2, 0.55);
    if (g === 'snow') art += `<g fill="${MOON}" opacity=".75">${dots([[284, 118], [300, 128], [318, 116], [334, 126], [292, 142], [326, 144], [310, 136]], 2)}</g>`;
    if (g === 'storm') art += `<path d="M314 112 l-8 16 h9 l-6 16 l16 -22 h-9 l6 -10z" fill="${SUN}"/>`;
  }
  s += ground(W, H, 182, day, cold, false);
  if (g === 'fog')
    s += `<g fill="${MOON}" opacity="${day ? 0.22 : 0.12}"><rect x="-10" y="176" width="380" height="14" rx="7"/><rect x="30" y="198" width="340" height="12" rx="6"/><rect x="-10" y="220" width="300" height="12" rx="6"/></g>`;
  if (g === 'rain' || g === 'storm')
    s +=
      `<g stroke="${RAIN}" stroke-width="1.6" stroke-linecap="round" opacity=".35">` +
      ([[30, 196], [80, 210], [130, 192], [180, 214], [230, 200], [275, 212], [330, 196], [55, 236], [155, 240], [255, 236]] as const).map(([x, y]) => `<path d="M${x} ${y} l-3 9"/>`).join('') +
      '</g>';
  if (g === 'snow') s += `<g fill="${MOON}" opacity=".6">${dots([[30, 196], [80, 212], [130, 190], [180, 214], [230, 200], [275, 210], [340, 196], [105, 232]], 1.8)}</g>`;
  return { land: s, art };
}

/**
 * Day or night at a moment, from sun.sun (sunrise/sunset), falling back to 07–19 when the sun
 * entity is missing. Works for "now" and the next ~24 h (forecast hours).
 */
export function useIsNight(): (when: Date) => boolean {
  const sun = useEntity('sun.sun');
  return (when: Date) => {
    const rise = Date.parse(sun?.attributes.next_rising ?? '');
    const set = Date.parse(sun?.attributes.next_setting ?? '');
    if (!sun || !Number.isFinite(rise) || !Number.isFinite(set)) return when.getHours() < 7 || when.getHours() >= 19;
    const t = when.getTime();
    // Sun up now: night from the next sunset until the sunrise after it (~ next_rising). Sun down: night until next_rising.
    return set < rise ? t >= set && t < rise : t < rise || t >= set;
  };
}

/** The scene for right now: weather group, day/night and snowy ground (outdoor below 0 °C). */
export function useScene() {
  const cond = useEntity(E.weather)?.state ?? '';
  const outdoor = useNumber(E.outdoorTemp);
  const isNight = useIsNight();
  const group = SCENE_OF[cond] ?? 'cloudy';
  const day = !isNight(new Date());
  const cold = outdoor !== undefined && outdoor < 0;
  return { cond, group, day, cold, sky: SKY[group][day ? 0 : 1] };
}
