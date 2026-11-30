/**
 * Light helpers shared by the wall lights row (wall/WallLights.tsx) and the phone Lights tab:
 * toLight() reads an entity into name / on / brightness, setPower() switches lights and switches.
 * Rooms, names and icons come from the card YAML (`lights:`).
 */
import { type LightConfig } from '../config';
import { type Hass, type HassEntity } from '../hass';

export const TRANSITION = 0.4; // seconds; lights that can't fade just switch

export interface Light {
  entity: string;
  name: string;
  icon?: string;
  e?: HassEntity;
  on: boolean;
  /** Brightness 1–100, or null for on/off-only (switches, onoff lights). */
  pct: number | null;
}

/**
 * Read one configured light. A light counts as dimmable unless it only supports "onoff";
 * switches (e.g. a grow light on a plug) are always on/off-only.
 */
export function toLight(hass: Hass, cfg: string | LightConfig): Light {
  const lc = typeof cfg === 'string' ? { entity: cfg } : cfg;
  const e = hass.states[lc.entity];
  const modes: string[] = e?.attributes.supported_color_modes ?? [];
  const dimmable = lc.entity.startsWith('light.') && (modes.length === 0 || modes.some((m) => m !== 'onoff'));
  const on = e?.state === 'on';
  return {
    entity: lc.entity,
    name: lc.name ?? e?.attributes.friendly_name ?? lc.entity,
    icon: lc.icon ?? e?.attributes.icon,
    e,
    on,
    pct: dimmable ? (on ? Math.max(1, Math.round(((e?.attributes.brightness ?? 255) / 255) * 100)) : 0) : null,
  };
}

/** Turn a set of lights/switches on or off (lights fade with the shared transition). */
export function setPower(hass: Hass, ids: string[], on: boolean) {
  const lights = ids.filter((i) => i.startsWith('light.'));
  const others = ids.filter((i) => !i.startsWith('light.'));
  const svc = on ? 'turn_on' : 'turn_off';
  if (lights.length) hass.callService('light', svc, { transition: TRANSITION }, { entity_id: lights });
  // Switches and other on/off entities have no transition: homeassistant.turn_on/off handles any domain
  if (others.length) hass.callService('homeassistant', svc, {}, { entity_id: others });
}

