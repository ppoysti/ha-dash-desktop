/**
 * Typing for Home Assistant's `hass` object and small hooks for reading entities and calling actions.
 * HassContext is filled by the custom element in card.tsx (or by the mock in dev).
 */
import { createContext, useContext } from 'react';

/** The parts of Home Assistant's frontend `hass` object the dashboard uses. */
export interface HassEntity {
  entity_id: string;
  state: string;
  attributes: Record<string, any>;
  last_changed: string;
  last_updated: string;
  /** Last time the integration reported the state, even if nothing changed (HA 2024.3+). */
  last_reported?: string;
}

export interface Hass {
  states: Record<string, HassEntity>;
  callService(
    domain: string,
    service: string,
    data?: Record<string, unknown>,
    target?: { entity_id?: string | string[]; area_id?: string | string[] },
  ): Promise<unknown>;
  callWS<T = unknown>(msg: Record<string, unknown>): Promise<T>;
  connected?: boolean;
  user?: { name: string; is_admin: boolean };
  config?: { version: string };
  /** Frontend entity registry (display entries). */
  entities?: Record<string, { entity_id: string; device_id?: string | null; entity_category?: string | null; hidden?: boolean; platform?: string }>;
  /** Frontend area registry (name and icon per area id). */
  areas?: Record<string, { area_id: string; name: string; icon?: string | null }>;
  /** Frontend device registry. */
  devices?: Record<string, { id: string; name?: string | null; name_by_user?: string | null; model?: string | null }>;
}

export const HassContext = createContext<Hass | null>(null);

/** The current `hass` object (re-renders on every state change). */
export function useHass(): Hass {
  const hass = useContext(HassContext);
  if (!hass) throw new Error('useHass used outside HassContext');
  return hass;
}

/** One entity, or undefined if it doesn't exist (yet). */
export function useEntity(entityId: string): HassEntity | undefined {
  return useHass().states[entityId];
}

const DEAD = new Set(['unknown', 'unavailable', '']);

/** Entity state, or undefined when missing / unknown / unavailable. */
export function useStateValue(entityId: string): string | undefined {
  const s = useEntity(entityId)?.state;
  return s === undefined || DEAD.has(s) ? undefined : s;
}

/** Numeric entity state, or undefined. */
export function useNumber(entityId: string): number | undefined {
  const s = useStateValue(entityId);
  if (s === undefined) return undefined;
  const n = Number(s);
  return Number.isFinite(n) ? n : undefined;
}

/** Shorthand for hass.callService with an entity target. */
export function useCall() {
  const hass = useHass();
  return (service: `${string}.${string}`, entityId?: string | string[], data?: Record<string, unknown>) => {
    const [domain, name] = service.split('.');
    return hass.callService(domain, name, data, entityId ? { entity_id: entityId } : undefined);
  };
}
