/**
 * The settings form shown by HA's "Edit card": its schema for HA's own <ha-form>, the labels and
 * help texts, and the conversion between the card YAML and the form's data. Plain functions, no
 * DOM — element.ts puts them on screen.
 *
 * Rules kept here:
 * - Only what differs from a default is written back, so the YAML stays short and a default changed
 *   in code later still applies to anything you never touched.
 * - Keys the form doesn't know (e.g. the vacuum floor-plan shapes) are carried over untouched.
 */
import {
  defaultAlerts,
  defaultBehaviour,
  defaultPrice,
  exampleConfig,
  type DashConfig,
  type LightConfig,
  type LightRoomConfig,
  type VacuumRoomConfig,
} from '../config';
import { palette, type PaletteKey } from '../tokens';

/** A field or group in HA's ha-form schema (only the parts used here). */
export type Field =
  | { name: string; selector: Record<string, unknown>; required?: boolean }
  | { type: 'expandable'; name: string; title: string; flatten?: boolean; icon?: string; schema: Field[] }
  | { type: 'grid'; name: string; schema: Field[] };

type Raw = Record<string, any>;

/* ---------- colours shown in the form (the rest stay in the code view) ---------- */

export const FORM_COLOURS: [PaletteKey, string][] = [
  ['green', 'Green — OK status, cheap price, first person'],
  ['amber', 'Amber — warnings'],
  ['red', 'Red — alerts, expensive price, second person'],
  ['blue', 'Blue — below 0 °, holidays'],
  ['lightBlue', 'Light blue — holiday text, rain'],
  ['warm', 'Warm light — lights that are on'],
  ['canvas', 'Background'],
  ['card', 'Section cards'],
  ['area', 'Grey areas inside cards'],
  ['control', 'Buttons'],
  ['label', 'Grey labels'],
];

const COLOR_OPTIONS = [
  { value: 'green', label: 'Green' },
  { value: 'red', label: 'Red' },
  { value: 'amber', label: 'Amber' },
  { value: 'blue', label: 'Blue' },
];

/* ---------- labels and help texts ---------- */

const LABELS: Record<string, string> = {
  layout: 'Layout',
  // people & calendars
  people: 'People',
  entity: 'Entity',
  name: 'Name',
  color: 'Colour',
  calendars: 'Calendars',
  person: 'Whose calendar (person name)',
  holiday: 'Public holidays (shown as a strip at the top of the day)',
  // lights
  lights: 'Rooms (tabs, in order)',
  icon: 'Icon',
  key: 'Id (letters only; leave empty to make one from the name)',
  items: 'Lights in this room',
  fallback_light: 'Light turned on at 50 % when "All lights off" is pressed and everything is already off',
  // electricity
  nordpool_entry: 'Nord Pool integration entry',
  nordpool_area: 'Price area (e.g. FI)',
  vat: 'VAT (%)',
  margin: "Seller's margin (c/kWh, VAT included)",
  green_below: 'Green when the price is below (c/kWh)',
  amber_up_to: 'Amber up to and including (c/kWh) — red above this',
  // alerts
  count_each_item: 'Count every problem separately in "N issues"',
  battery_warn: 'Device battery: amber below (%)',
  battery_alert: 'Device battery: red below (%)',
  car_12v_warn: 'Car 12V battery: amber below (%)',
  car_12v_alert: 'Car 12V battery: red below (%)',
  vacuum_part_hours: 'Vacuum parts: amber below (hours left) — red at 0',
  ac_filter_warn: 'AC filter: amber from (% used) — red at 100',
  backup_days: 'Backup: amber when the last automatic backup is older than (days)',
  battery_exclude: 'Battery sensors to leave out (any entity id containing this text)',
  ignore_offline: 'Never report as offline (device name, entity id, or integration:<name>)',
  // behaviour
  idle_minutes: 'Go back to the default views after no touch for (minutes)',
  calendar_days: 'Days shown in the calendar (today included)',
  car_cooldown_seconds: 'Car buttons: locked after a command for (seconds)',
  // look
  car_image: 'Car picture (path, e.g. /local/ha-dash/car.png)',
  reset_colours: 'Reset all colours to the defaults',
  // vacuum
  sensor: "Room name as the vacuum's current-room sensor reports it",
};

const HELPERS: Record<string, string> = {
  layout: 'Automatic picks the phone layout below 700 px wide. People, calendars and car settings are not used on the phone.',
  count_each_item: 'On: 3 offline devices and 1 low battery = 4 issues. Off: one issue per section with a problem (= 2 issues).',
  fallback_light: 'Leave empty to do nothing.',
  ignore_offline: 'Example: Standing Fan, or integration:jellyfin for every Jellyfin client.',
  battery_exclude: 'By default the wall iPad, the car and the vacuum, which have their own places.',
  reset_colours: 'Turn on to put every colour back to its default (also the ones only set in the code view).',
};

/** Human label for a form field name (falls back to the name itself). */
export function labelFor(name: string): string {
  if (LABELS[name]) return LABELS[name];
  const colour = FORM_COLOURS.find(([k]) => `colour_${k}` === name);
  if (colour) return colour[1];
  const vac = /^vac_(\d+)_(name|color|sensor|icon)$/.exec(name);
  if (vac) return LABELS[vac[2]];
  return name;
}
/** Optional helper text shown under a form field. */
export const helperFor = (name: string): string | undefined => HELPERS[name];

/* ---------- schema ---------- */

const num = (name: string, min: number, max: number, step = 1, unit?: string): Field => ({
  name,
  selector: { number: { min, max, step, mode: 'box', ...(unit ? { unit_of_measurement: unit } : {}) } },
});

/** The <ha-form> schema for the current settings (list fields grow with the configured items). */
export function buildSchema(cfg: DashConfig): Field[] {
  const personOptions = cfg.people.map((p) => p.name).filter(Boolean);
  return [
    {
      name: 'layout',
      selector: {
        select: {
          mode: 'dropdown',
          options: [
            { value: 'auto', label: 'Automatic — phone layout on narrow screens' },
            { value: 'wall', label: 'Wall (tablet, landscape)' },
            { value: 'phone', label: 'Phone (portrait)' },
          ],
        },
      },
    },
    {
      type: 'expandable',
      name: '',
      flatten: true,
      title: 'People & calendars',
      icon: 'mdi:account-multiple',
      schema: [
        {
          name: 'people',
          selector: {
            object: {
              multiple: true,
              label_field: 'name',
              description_field: 'entity',
              fields: {
                entity: { label: 'Person', required: true, selector: { entity: { filter: { domain: 'person' } } } },
                name: { label: 'Name', required: true, selector: { text: {} } },
                color: { label: 'Colour', required: true, selector: { select: { options: COLOR_OPTIONS, mode: 'dropdown' } } },
              },
            },
          },
        },
        {
          name: 'calendars',
          selector: {
            object: {
              multiple: true,
              label_field: 'entity',
              description_field: 'person',
              fields: {
                entity: { label: 'Calendar', required: true, selector: { entity: { filter: { domain: 'calendar' } } } },
                person: {
                  label: LABELS.person,
                  selector: personOptions.length ? { select: { options: personOptions, mode: 'dropdown', custom_value: true } } : { text: {} },
                },
                holiday: { label: LABELS.holiday, selector: { boolean: {} } },
              },
            },
          },
        },
      ],
    },
    {
      type: 'expandable',
      name: '',
      flatten: true,
      title: 'Lights',
      icon: 'mdi:lightbulb-group-outline',
      schema: [
        {
          name: 'lights',
          selector: {
            object: {
              multiple: true,
              label_field: 'name',
              fields: {
                name: { label: 'Tab name', required: true, selector: { text: {} } },
                icon: { label: 'Tab icon', selector: { icon: {} } },
                items: {
                  label: LABELS.items,
                  selector: {
                    object: {
                      multiple: true,
                      label_field: 'entity',
                      description_field: 'name',
                      fields: {
                        entity: { label: 'Light or switch', required: true, selector: { entity: { filter: [{ domain: 'light' }, { domain: 'switch' }] } } },
                        name: { label: 'Name on the tile (optional)', selector: { text: {} } },
                        icon: { label: 'Icon (optional)', selector: { icon: {} } },
                      },
                    },
                  },
                },
                key: { label: LABELS.key, selector: { text: {} } },
              },
            },
          },
        },
        { name: 'fallback_light', selector: { entity: { filter: { domain: 'light' } } } },
      ],
    },
    {
      type: 'expandable',
      name: '',
      flatten: true,
      title: 'Electricity price',
      icon: 'mdi:lightning-bolt-outline',
      schema: [
        { name: 'nordpool_entry', selector: { config_entry: { integration: 'nordpool' } } },
        { name: 'nordpool_area', selector: { text: {} } },
        {
          type: 'grid',
          name: 'price',
          schema: [num('vat', 0, 100, 0.1, '%'), num('margin', 0, 100, 0.01, 'c/kWh'), num('green_below', 0, 500, 1, 'c/kWh'), num('amber_up_to', 0, 500, 1, 'c/kWh')],
        },
      ],
    },
    {
      type: 'expandable',
      name: 'alerts',
      title: 'Alerts & limits',
      icon: 'mdi:alert-outline',
      schema: [
        { name: 'count_each_item', selector: { boolean: {} } },
        {
          type: 'grid',
          name: '',
          schema: [
            num('battery_warn', 0, 100, 1, '%'),
            num('battery_alert', 0, 100, 1, '%'),
            num('car_12v_warn', 0, 100, 1, '%'),
            num('car_12v_alert', 0, 100, 1, '%'),
            num('vacuum_part_hours', 0, 500, 1, 'h'),
            num('ac_filter_warn', 0, 100, 1, '%'),
            num('backup_days', 1, 60, 1, 'days'),
          ],
        },
        { name: 'battery_exclude', selector: { text: { multiple: true } } },
      ],
    },
    {
      type: 'expandable',
      name: '',
      flatten: true,
      title: 'Offline devices',
      icon: 'mdi:lan-disconnect',
      schema: [{ name: 'ignore_offline', selector: { text: { multiple: true } } }],
    },
    {
      type: 'expandable',
      name: 'behaviour',
      title: 'Behaviour',
      icon: 'mdi:gesture-tap',
      schema: [num('idle_minutes', 0.5, 60, 0.5, 'min'), num('calendar_days', 1, 31, 1, 'days'), num('car_cooldown_seconds', 0, 60, 1, 's')],
    },
    {
      type: 'expandable',
      name: '',
      flatten: true,
      title: 'Look',
      icon: 'mdi:palette-outline',
      schema: [
        { name: 'car_image', selector: { text: {} } },
        { type: 'grid', name: '', schema: FORM_COLOURS.map(([k]) => ({ name: `colour_${k}`, selector: { text: { type: 'color' } } })) },
        { name: 'reset_colours', selector: { boolean: {} } },
      ],
    },
    {
      type: 'expandable',
      name: '',
      flatten: true,
      title: 'Vacuum rooms',
      icon: 'mdi:robot-vacuum',
      schema: cfg.vacuum.rooms.map(
        (r, i): Field => ({
          type: 'expandable',
          name: '',
          flatten: true,
          title: r.name || r.area,
          schema: [
            { name: `vac_${i}_name`, selector: { text: {} } },
            { name: `vac_${i}_color`, selector: { select: { options: COLOR_OPTIONS, mode: 'dropdown' } } },
            { name: `vac_${i}_sensor`, selector: { text: {} } },
            { name: `vac_${i}_icon`, selector: { icon: {} } },
          ],
        }),
      ),
    },
  ];
}

/* ---------- YAML ⇄ form data ---------- */

const lower = (s: string) => s.toLowerCase();

/** Card config (as stored, plus defaults) → the flat-ish object ha-form edits. */
export function toForm(cfg: DashConfig): Raw {
  const data: Raw = {
    people: cfg.people.map((p) => ({ ...p })),
    calendars: cfg.calendars.map((c) => ({ ...c })),
    lights: cfg.lights.map((room) => ({
      name: room.name,
      icon: room.icon,
      key: room.key,
      items: room.entities.map((e) => (typeof e === 'string' ? { entity: e } : { ...e })),
    })),
    layout: cfg.layout,
    fallback_light: cfg.fallback_light,
    nordpool_entry: cfg.nordpool.entry,
    nordpool_area: cfg.nordpool.area,
    price: { ...cfg.price },
    alerts: {
      ...cfg.alerts,
      count_each_item: cfg.alerts.issue_count !== 'categories',
      battery_exclude: [...cfg.alerts.battery_exclude],
    },
    ignore_offline: [...cfg.ignore_offline],
    behaviour: { ...cfg.behaviour },
    car_image: cfg.car_image ?? '',
    reset_colours: false,
  };
  for (const [k] of FORM_COLOURS) data[`colour_${k}`] = cfg.colors[k] ?? palette[k];
  cfg.vacuum.rooms.forEach((r, i) => {
    data[`vac_${i}_name`] = r.name;
    data[`vac_${i}_color`] = r.color;
    data[`vac_${i}_sensor`] = r.sensor;
    data[`vac_${i}_icon`] = r.icon ?? '';
  });
  return data;
}

/** Values that differ from the defaults (numbers compared as numbers, lists as lists). */
function changed<T extends object>(defaults: T, value: Raw): Partial<T> | undefined {
  const out: Raw = {};
  for (const k of Object.keys(defaults)) {
    const d = (defaults as Raw)[k];
    const v = value[k];
    if (v === undefined || v === null || v === '') continue;
    if (Array.isArray(d)) {
      const list = (v as unknown[]).map(String).filter((x) => x.trim());
      if (JSON.stringify(list) !== JSON.stringify(d)) out[k] = list;
    } else if (typeof d === 'number') {
      const n = Number(v);
      if (Number.isFinite(n) && n !== d) out[k] = n;
    } else if (v !== d) out[k] = v;
  }
  return Object.keys(out).length ? (out as Partial<T>) : undefined;
}

/** Room key from its name: "Living room" → "living_room". */
const keyFrom = (name: string, i: number) => lower(name).replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || `room_${i + 1}`;

/** Drop empty optional fields so the YAML doesn't fill up with `name: ""`. */
function clean<T extends Raw>(o: T): T {
  const out: Raw = {};
  for (const [k, v] of Object.entries(o)) if (v !== undefined && v !== null && v !== '') out[k] = v;
  return out as T;
}

/**
 * Form data → card YAML. Starts from the stored YAML (`raw`) so unknown keys survive, then writes
 * each block the form owns. `resolved` is the config the form was built from (for the vacuum shapes).
 */
export function fromForm(data: Raw, raw: Raw, resolved: DashConfig): Raw {
  const out: Raw = { ...raw };

  out.people = (data.people ?? []).map((p: Raw) => clean({ entity: p.entity, name: p.name, color: p.color ?? 'green' }));
  out.calendars = (data.calendars ?? []).map((c: Raw) =>
    c.holiday ? { entity: c.entity, holiday: true } : clean({ entity: c.entity, person: c.person }),
  );

  out.lights = (data.lights ?? []).map((room: Raw, i: number): LightRoomConfig => {
    const entities = (room.items ?? [])
      .filter((it: Raw) => it?.entity)
      .map((it: Raw): string | LightConfig => (it.name || it.icon ? clean({ entity: it.entity, name: it.name, icon: it.icon }) : it.entity));
    return clean({ key: room.key || keyFrom(room.name ?? '', i), name: room.name ?? '', icon: room.icon, entities }) as LightRoomConfig;
  });
  if (data.fallback_light) out.fallback_light = data.fallback_light;
  else delete out.fallback_light;

  if (data.layout && data.layout !== 'auto') out.layout = data.layout;
  else delete out.layout;
  out.nordpool = { entry: data.nordpool_entry ?? resolved.nordpool.entry, area: data.nordpool_area || 'FI' };

  const set = (key: string, v: unknown) => (v === undefined ? delete out[key] : (out[key] = v));
  set('price', changed(defaultPrice, data.price ?? {}));
  const a = data.alerts ?? {};
  set('alerts', changed(defaultAlerts, { ...a, issue_count: a.count_each_item === false ? 'categories' : 'items' }));
  set('behaviour', changed(defaultBehaviour, data.behaviour ?? {}));

  const ignore = (data.ignore_offline ?? []).map(String).filter((x: string) => x.trim());
  set('ignore_offline', ignore.length ? ignore : undefined);
  set('car_image', data.car_image ? String(data.car_image) : undefined);

  // Colours: keep overrides only where the picked colour differs from the default
  let colors: Raw = data.reset_colours ? {} : { ...(raw.colors ?? {}) };
  if (!data.reset_colours)
    for (const [k] of FORM_COLOURS) {
      const v = data[`colour_${k}`];
      if (typeof v !== 'string' || !v) continue;
      if (lower(v) === lower(palette[k])) delete colors[k];
      else colors[k] = v;
    }
  set('colors', Object.keys(colors).length ? colors : undefined);

  // Vacuum: only names, colours and sensor values are edited; shapes come from the stored YAML
  if (raw.vacuum || resolved.vacuum !== exampleConfig.vacuum) {
    const rooms = resolved.vacuum.rooms.map(
      (r, i): VacuumRoomConfig => ({
        ...r,
        name: data[`vac_${i}_name`] || r.name,
        color: data[`vac_${i}_color`] || r.color,
        sensor: data[`vac_${i}_sensor`] || r.sensor,
        // Empty icon = use the HA area's icon (key left out)
        icon: data[`vac_${i}_icon`] || undefined,
      }),
    );
    out.vacuum = { ...resolved.vacuum, rooms };
  }
  return out;
}
