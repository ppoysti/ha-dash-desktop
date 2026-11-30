import { createContext, useContext } from 'react';

/**
 * Personal settings live in the card's YAML inside Home Assistant, never in this public repo:
 *
 *   type: custom:ha-dash-card
 *   people:
 *     - { entity: person.someone, name: Someone, color: green }
 *   calendars:
 *     - { entity: calendar.someone, person: Someone }
 *     - { entity: calendar.holidays, holiday: true }
 *   lights:                       # tabs in order; switch.* = on/off only
 *     - key: living
 *       name: Living
 *       icon: mdi:television
 *       entities: [light.a, { entity: light.b, name: Floor lamp, icon: mdi:floor-lamp }]
 *   fallback_light: light.hallway   # "All lights off" when already off → this at 50 %
 *   nordpool: { entry: <Nord Pool config entry id>, area: FI }
 *   car_image: /local/ha-dash/car.png   # optional picture for the car tab
 *   ignore_offline: [Standing Fan, integration:jellyfin]   # never reported offline (device name, entity id or integration:<domain>)
 *   colors:                       # optional; any key from `palette` in src/tokens.ts
 *     green: "#5BD69A"
 *     warm: "#FFB36B"
 *   vacuum:
 *     viewBox: "0 0 1000 800"
 *     rooms:
 *       - { area: living_room, name: Living room, sensor: Living room, color: green,
 *           points: "0,0 500,0 500,400 0,400", label: [250, 200] }
 *
 * The defaults below are neutral examples used by the dev harness.
 */
export type ColorName = 'green' | 'red' | 'amber' | 'blue';

export interface PersonConfig {
  entity: string;
  name: string;
  color: ColorName;
}

export interface CalendarConfig {
  entity: string;
  /** Name of the person (from `people`) whose calendar this is. */
  person?: string;
  /** Public-holiday calendar: shown as an outlined strip at the top of the day. */
  holiday?: boolean;
}

export interface VacuumRoomConfig {
  /** Home Assistant area id (used with vacuum.clean_area). */
  area: string;
  /** Name shown on the map. */
  name: string;
  /** Value of the vacuum's current-room sensor for this room. */
  sensor: string;
  color: ColorName;
  /** SVG polygon points in the map's viewBox. */
  points: string;
  /** Centre of the room name, in viewBox units. */
  label: [number, number];
}

export interface LightConfig {
  entity: string;
  /** Short name on the tile (default: the entity's friendly name). */
  name?: string;
  /** MDI icon, e.g. "mdi:floor-lamp" (default: the entity's icon, else a bulb). */
  icon?: string;
}

export interface LightRoomConfig {
  key: string;
  /** Tab label. */
  name: string;
  /** Tab / room tile icon, e.g. "mdi:television". */
  icon?: string;
  /** Entity ids or { entity, name, icon }. switch.* and on/off-only lights toggle on tap. */
  entities: (string | LightConfig)[];
}

export interface DashConfig {
  people: PersonConfig[];
  calendars: CalendarConfig[];
  lights: LightRoomConfig[];
  fallback_light: string;
  nordpool: { entry: string; area: string };
  /**
   * Devices Maintenance should never report as offline (e.g. a fan unplugged for the winter).
   * Each item is a device name as shown in HA, any entity id of that device, or `integration:<domain>`
   * for every device of an integration (e.g. `integration:jellyfin`, whose client devices come and go).
   */
  ignore_offline: string[];
  /** Picture for the car tab (e.g. /local/ha-dash/car.png); a car icon is shown without it. */
  car_image?: string;
  vacuum: { viewBox: string; rooms: VacuumRoomConfig[] };
  /** Colour overrides, e.g. { green: '#5BD69A' } — keys from `palette` in src/tokens.ts. */
  colors: Record<string, string>;
}

export const exampleConfig: DashConfig = {
  colors: {},
  ignore_offline: [],
  people: [
    { entity: 'person.alex', name: 'Alex', color: 'green' },
    { entity: 'person.sam', name: 'Sam', color: 'red' },
  ],
  calendars: [
    { entity: 'calendar.alex', person: 'Alex' },
    { entity: 'calendar.sam', person: 'Sam' },
    { entity: 'calendar.holidays', holiday: true },
  ],
  lights: [
    { key: 'living', name: 'Living', entities: ['light.living_room_ceiling_lamp', 'light.living_room_floor_lamp', 'light.living_room_table_lamp'] },
    { key: 'kitchen', name: 'Kitchen', entities: ['light.kitchen_dining_ceiling_lamp', 'light.kitchen_showcase_lights', 'switch.kitchen_grow_light'] },
    { key: 'bedroom', name: 'Bedroom', entities: ['light.bedroom_lamp_1', 'light.bedroom_lamp_2'] },
    { key: 'hallway', name: 'Hallway', entities: ['light.hallway_light'] },
    { key: 'patio', name: 'Patio', entities: ['switch.patio_lights'] },
  ],
  fallback_light: 'light.hallway_light',
  nordpool: { entry: 'example', area: 'FI' },
  vacuum: {
    viewBox: '0 0 1000 700',
    rooms: [
      { area: 'living_room', name: 'Living room', sensor: 'Living room', color: 'green', points: '10,10 480,10 480,420 10,420', label: [245, 215] },
      { area: 'kitchen', name: 'Kitchen', sensor: 'Kitchen', color: 'amber', points: '10,420 480,420 480,690 10,690', label: [245, 555] },
      { area: 'bedroom', name: 'Bedroom', sensor: 'Bedroom', color: 'red', points: '520,10 990,10 990,420 520,420', label: [755, 215] },
      { area: 'hallway', name: 'Hall', sensor: 'Hall', color: 'blue', points: '480,420 990,420 990,560 480,560', label: [735, 490] },
    ],
  },
};

/** Merge the card YAML over the example defaults (top-level keys replace, not merge). */
export function resolveConfig(raw: Partial<DashConfig> | undefined): DashConfig {
  return {
    people: raw?.people ?? exampleConfig.people,
    calendars: raw?.calendars ?? exampleConfig.calendars,
    lights: raw?.lights ?? exampleConfig.lights,
    fallback_light: raw?.fallback_light ?? exampleConfig.fallback_light,
    nordpool: raw?.nordpool ?? exampleConfig.nordpool,
    car_image: raw?.car_image,
    ignore_offline: raw?.ignore_offline ?? [],
    vacuum: raw?.vacuum ?? exampleConfig.vacuum,
    colors: raw?.colors ?? {},
  };
}

export const ConfigContext = createContext<DashConfig>(exampleConfig);
export const useConfig = () => useContext(ConfigContext);
