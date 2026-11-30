/**
 * AC state shared by the wall's AC card (wall/WallRight.tsx) and the phone/wall AC controls
 * (phone/PhoneClimate.tsx): useAc() and the option lists that map HA's values to the labels shown.
 */
import { c } from '../tokens';
import { E } from '../entities';
import { useEntity } from '../hass';

export const MODES: [string, string][] = [
  ['heat', 'Heat'],
  ['cool', 'Cool'],
  ['auto', 'Auto'],
  ['dry', 'Dry'],
  ['fan_only', 'Fan'],
];
export const FANS: [string, string][] = [
  ['auto', 'Auto'],
  ['low', 'Low'],
  ['medium', 'Medium'],
  ['high', 'High'],
  ['turbo', 'Turbo'],
];
export const SWINGS: [string, string][] = [
  ['off', 'Off'],
  ['vertical', 'Vertical'],
  ['both', 'Both'],
];
export const PRESETS: [string, string][] = [
  ['none', 'None'],
  ['sleep', 'Sleep'],
  ['quiet', 'Quiet'],
  ['smart', 'Smart'],
  ['speed', 'Speed'],
];
const label = (list: [string, string][], v: string | undefined) => list.find(([k]) => k === v)?.[1] ?? v ?? '';

/** AC state plus the meta lines for its header (mode, fan, swing, preset — or just "Off"). */
export function useAc() {
  const e = useEntity(E.ac);
  const on = !!e && e.state !== 'off' && e.state !== 'unavailable';
  const a = e?.attributes ?? {};
  const meta = on
    ? [
        { t: label(MODES, e!.state), color: c.textSoft },
        { t: `Fan ${label(FANS, a.fan_mode).toLowerCase()}`, color: c.label },
        { t: `Swing ${label(SWINGS, a.swing_mode).toLowerCase()}`, color: c.label },
        ...(a.preset_mode && a.preset_mode !== 'none' ? [{ t: label(PRESETS, a.preset_mode), color: c.label }] : []),
      ]
    : [{ t: 'Off', color: c.label }];
  // For the card headers: "Heating" etc. and "Fan auto · Swing vertical" (also shown while off, so the header keeps its height)
  const STATE: Record<string, string> = { heat: 'Heating', cool: 'Cooling', auto: 'Auto', heat_cool: 'Auto', dry: 'Drying', fan_only: 'Fan only' };
  const stateWord = on ? (STATE[e!.state] ?? 'On') : 'Off';
  const stateColour = !on ? c.label : e!.state === 'heat' ? c.tempWarm : e!.state === 'cool' ? c.tempCold : c.text;
  const settings = [a.fan_mode && `Fan ${label(FANS, a.fan_mode).toLowerCase()}`, a.swing_mode && `Swing ${label(SWINGS, a.swing_mode).toLowerCase()}`].filter(Boolean).join(' · ');
  return { e, on, a, meta, mode: on ? e!.state : undefined, stateWord, stateColour, settings };
}

