import { createContext, useContext } from 'react';

/**
 * Personal settings live in the card's YAML inside Home Assistant, never in this public repo:
 *
 *   type: custom:ha-dash-card
 *   people:
 *     - { entity: person.someone, name: Someone, color: green,
 *         find_my: [device_tracker.someones_iphone] }   # iCloud trackers (phones)
 *   find_my_account: someone@example.com   # Apple Account the iCloud integration signed in with
 *   weather_warnings: sensor.home_warning_level   # FMI Open Data warning-level sensor (optional)
 *   calendars:
 *     - { entity: calendar.someone, person: Someone }
 *     - { entity: calendar.holidays, holiday: true }
 *   lights:                       # tabs in order; switch.* = on/off only
 *     - key: living
 *       name: Living room
 *       icon: mdi:television
 *       entities: [light.a, { entity: light.b, name: Floor lamp, icon: mdi:floor-lamp }]
 *   fallback_light: light.hallway   # "All lights off" when already off → this at 50 %
 *   nordpool: { entry: <Nord Pool config entry id>, area: FI }
 *   car_image: /local/ha-dash/car.png   # optional picture for the car tab
 *   ignore_offline: [Standing Fan, integration:jellyfin]   # never reported offline (device name, entity id or integration:<domain>)
 *   colors:                       # optional; any key from `palette` in src/tokens.ts
 *     green: "#5BD69A"
 *     warm: "#FFB36B"
 *   price: { vat: 25.5, margin: 0.5, green_below: 8, amber_up_to: 15 }   # all optional, defaults shown
 *   alerts: { issue_count: items, battery_warn: 20, battery_alert: 10, car_12v_warn: 60, car_12v_alert: 40,
 *             vacuum_part_hours: 5, ac_filter_warn: 90, backup_days: 3, battery_exclude: [ipad] }
 *   behaviour: { idle_minutes: 2, calendar_days: 7, car_cooldown_seconds: 5 }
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
  /** iCloud device trackers shown in this person's Find My panel (tap the avatar). */
  find_my?: string[];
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
  /** Icon on the room tile (e.g. mdi:television); defaults to the HA area's icon. */
  icon?: string;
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

/** Electricity price: consumer price = spot × (1 + vat/100) + margin, rounded up to whole cents. */
export interface PriceOptions {
  /** VAT in percent. */
  vat: number;
  /** Seller's margin in c/kWh (VAT included). */
  margin: number;
  /** Green below this many c/kWh. */
  green_below: number;
  /** Amber up to and including this many c/kWh; red above. */
  amber_up_to: number;
}

/** When things turn amber/red, and how Maintenance counts issues. */
export interface AlertOptions {
  /** "items": every problem counts (3 offline devices = 3 issues); "categories": one per section. */
  issue_count: 'items' | 'categories';
  /** Device battery % below which it's amber / red. */
  battery_warn: number;
  battery_alert: number;
  /** Car 12V battery % below which it's amber / red. */
  car_12v_warn: number;
  car_12v_alert: number;
  /** Vacuum part hours left below which it's amber (red at 0). */
  vacuum_part_hours: number;
  /** AC filter % used from which it's amber (red at 100). */
  ac_filter_warn: number;
  /** Amber when the last successful automatic backup is older than this many days. */
  backup_days: number;
  /** Battery sensors left out of Maintenance: any entity id containing one of these. */
  battery_exclude: string[];
}

/** Which screen the card draws: the wall layout, the phone layout, or pick by width (phone below 700 px). */
export type Layout = 'auto' | 'wall' | 'phone';

export interface BehaviourOptions {
  /** Minutes without a touch before every section goes back to its default view. */
  idle_minutes: number;
  /** Days shown in the calendar (today included). */
  calendar_days: number;
  /** Seconds a car button stays locked after a command. */
  car_cooldown_seconds: number;
}

export const defaultPrice: PriceOptions = { vat: 25.5, margin: 0.5, green_below: 8, amber_up_to: 15 };
export const defaultAlerts: AlertOptions = {
  issue_count: 'items',
  battery_warn: 20,
  battery_alert: 10,
  car_12v_warn: 60,
  car_12v_alert: 40,
  vacuum_part_hours: 5,
  ac_filter_warn: 90,
  backup_days: 3,
  battery_exclude: ['ipad', 'ioniq_5', 'roborock'],
};
export const defaultBehaviour: BehaviourOptions = { idle_minutes: 2, calendar_days: 7, car_cooldown_seconds: 5 };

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
  /** Apple Account of the iCloud integration — needed for icloud.play_sound. */
  find_my_account?: string;
  /** FMI Open Data warning-level sensor; its warnings show on the clock card. */
  weather_warnings?: string;
  vacuum: { viewBox: string; rooms: VacuumRoomConfig[] };
  /** Colour overrides, e.g. { green: '#5BD69A' } — keys from `palette` in src/tokens.ts. */
  colors: Record<string, string>;
  layout: Layout;
  price: PriceOptions;
  alerts: AlertOptions;
  behaviour: BehaviourOptions;
}

export const exampleConfig: DashConfig = {
  find_my_account: 'someone@example.com',
  weather_warnings: 'sensor.home_warning_level',
  colors: {},
  layout: 'auto',
  price: defaultPrice,
  alerts: defaultAlerts,
  behaviour: defaultBehaviour,
  ignore_offline: [],
  people: [
    { entity: 'person.alex', name: 'Alex', color: 'green', find_my: ['device_tracker.alex_iphone'] },
    { entity: 'person.sam', name: 'Sam', color: 'red', find_my: ['device_tracker.sam_iphone'] },
  ],
  calendars: [
    { entity: 'calendar.alex', person: 'Alex' },
    { entity: 'calendar.sam', person: 'Sam' },
    { entity: 'calendar.holidays', holiday: true },
  ],
  lights: [
    { key: 'living', name: 'Living room', entities: ['light.living_room_ceiling_lamp', 'light.living_room_floor_lamp', 'light.living_room_table_lamp'] },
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

/** Keep only finite numbers from `raw`, so an emptied form field falls back to the default. */
function numbers<T extends object>(defaults: T, raw: Partial<T> | undefined): T {
  const out = { ...defaults };
  for (const [k, v] of Object.entries(raw ?? {})) {
    const d = (defaults as Record<string, unknown>)[k];
    if (typeof d === 'number') {
      const n = Number(v);
      if (v !== null && v !== '' && Number.isFinite(n)) (out as Record<string, unknown>)[k] = n;
    } else if (v !== undefined && v !== null) (out as Record<string, unknown>)[k] = v;
  }
  return out;
}

/**
 * Merge the card YAML over the example defaults. Lists and the personal blocks replace the example
 * wholesale; price / alerts / behaviour are merged key by key, so any value left out keeps its default.
 */
export function resolveConfig(raw: Partial<DashConfig> | undefined): DashConfig {
  return {
    people: raw?.people ?? exampleConfig.people,
    calendars: raw?.calendars ?? exampleConfig.calendars,
    lights: raw?.lights ?? exampleConfig.lights,
    fallback_light: raw?.fallback_light ?? exampleConfig.fallback_light,
    nordpool: raw?.nordpool ?? exampleConfig.nordpool,
    car_image: raw?.car_image,
    find_my_account: raw?.find_my_account,
    weather_warnings: raw?.weather_warnings,
    ignore_offline: raw?.ignore_offline ?? [],
    vacuum: raw?.vacuum ?? exampleConfig.vacuum,
    colors: raw?.colors ?? {},
    layout: raw?.layout === 'wall' || raw?.layout === 'phone' ? raw.layout : 'auto',
    price: numbers(defaultPrice, raw?.price),
    alerts: numbers(defaultAlerts, raw?.alerts),
    behaviour: numbers(defaultBehaviour, raw?.behaviour),
  };
}

export const ConfigContext = createContext<DashConfig>(exampleConfig);
/** The resolved card settings (YAML merged over the defaults). */
export const useConfig = () => useContext(ConfigContext);
