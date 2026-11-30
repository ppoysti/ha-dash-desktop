/**
 * Weather helpers: condition names and icons (day/night), fmtTemp() and the wind unit conversion
 * (toMs), used by the wall's Outdoor card (wall/WallLeft.tsx), the phone header and the phone Climate tab.
 */
import * as mdi from '@mdi/js';
import { roundTemp } from '../tokens';

export const CONDITION: Record<string, [string, string, string?]> = {
  // condition: [word, day icon, night icon]
  'clear-night': ['Clear', mdi.mdiWeatherNight],
  sunny: ['Sunny', mdi.mdiWeatherSunny, mdi.mdiWeatherNight],
  partlycloudy: ['Partly cloudy', mdi.mdiWeatherPartlyCloudy, mdi.mdiWeatherNightPartlyCloudy],
  cloudy: ['Cloudy', mdi.mdiWeatherCloudy],
  fog: ['Fog', mdi.mdiWeatherFog],
  hail: ['Hail', mdi.mdiWeatherHail],
  lightning: ['Thunder', mdi.mdiWeatherLightning],
  'lightning-rainy': ['Thunderstorm', mdi.mdiWeatherLightningRainy],
  pouring: ['Heavy rain', mdi.mdiWeatherPouring],
  rainy: ['Rain', mdi.mdiWeatherRainy],
  snowy: ['Snow', mdi.mdiWeatherSnowy],
  'snowy-rainy': ['Sleet', mdi.mdiWeatherSnowyRainy],
  windy: ['Windy', mdi.mdiWeatherWindy],
  'windy-variant': ['Windy', mdi.mdiWeatherWindyVariant],
  exceptional: ['Warning', mdi.mdiAlertCircleOutline],
};

/** Fallback night rule (19–07) when no sunrise/sunset is passed in. */
const isNight = (d: Date) => d.getHours() < 7 || d.getHours() >= 19;
/** Icon for a weather condition; night variants when it is dark at `when`. */
export function conditionIcon(cond: string, when: Date, nightNow?: boolean) {
  const [, day, night] = CONDITION[cond] ?? ['', mdi.mdiWeatherCloudy];
  // nightNow: from sun.sun (useIsNight in src/scene.ts) when the caller has it; else the 07–19 rule
  return night && (nightNow ?? isNight(when)) ? night : day;
}

/** "−5" with a real minus sign. */
export const fmtTemp = (t: number) => {
  const r = roundTemp(t);
  return r < 0 ? `−${Math.abs(r)}` : String(r);
};

/** km/h (HA's unit here) → whole m/s. */
export function toMs(v: number | undefined, unit: string | undefined) {
  if (v === undefined) return undefined;
  return Math.round(unit === 'm/s' ? v : v / 3.6);
}

