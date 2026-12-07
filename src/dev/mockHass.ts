import type { Hass, HassEntity } from '../hass';

/** Dev-only fake Home Assistant. Example values only. Never bundled. */
const now = new Date().toISOString();
const ent = (entity_id: string, state: string, attributes: Record<string, any> = {}): HassEntity => ({
  entity_id,
  state,
  attributes,
  last_changed: now,
  last_updated: now,
});

const initial: HassEntity[] = [
  ent('person.alex', 'home', { friendly_name: 'Alex', entity_picture: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10" fill="%23557799"/><circle cx="5" cy="4" r="2" fill="%23ddd"/></svg>' }),
  ent('person.sam', 'not_home', { friendly_name: 'Sam' }),
  // ?temp=8 → outdoor temperature (snowy ground below 0 °C)
  ent('sensor.patio_temperature', new URLSearchParams(location.search).get('temp') ?? '-4.5', { unit_of_measurement: '°C' }),
  // ?sun=day|night → sun.sun for the weather scenes (default: sun up 08:30–15:30 today)
  (() => {
    const q = new URLSearchParams(location.search).get('sun');
    const now = Date.now();
    const iso = (t: number) => new Date(t).toISOString();
    if (q === 'day') return ent('sun.sun', 'above_horizon', { next_setting: iso(now + 3600_000), next_rising: iso(now + 18 * 3600_000) });
    if (q === 'night') return ent('sun.sun', 'below_horizon', { next_rising: iso(now + 3600_000), next_setting: iso(now + 8 * 3600_000) });
    const d = new Date();
    const at = (h: number, m: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), h, m).getTime();
    let rise = at(8, 30);
    let set = at(15, 30);
    if (now >= set) (rise += 86400_000), (set += 86400_000);
    else if (now >= rise) rise += 86400_000;
    return ent('sun.sun', now >= at(8, 30) && now < at(15, 30) ? 'above_horizon' : 'below_horizon', { next_rising: iso(rise), next_setting: iso(set) });
  })(),
  // ?wx=<HA condition> → weather condition for the scenes
  ent('weather.openweathermap', new URLSearchParams(location.search).get('wx') ?? 'cloudy', { temperature: -4, apparent_temperature: -9, wind_speed: 4, wind_gust_speed: 8 }),
  ent('sensor.nord_pool_current_price', '0.04999', { unit_of_measurement: 'EUR/kWh' }),
  ent('sensor.nord_pool_next_price', '0.05210'),
  ent('sensor.nord_pool_lowest_price', '0.03991'),
  ent('climate.kitchen_air_conditioner', 'heat', { temperature: 21, fan_mode: 'auto', swing_mode: 'vertical', preset_mode: 'none' }),
  ent('sensor.living_room_climate_sensor_temperature', '21.4'),
  ent('sensor.living_room_climate_sensor_humidity', '38'),
  ent('sensor.bedroom_climate_sensor_temperature', '19.8'),
  ent('sensor.bedroom_climate_sensor_humidity', '41'),
  ent('light.living_room_ceiling_lamp', 'off', { friendly_name: 'Ceiling lamp' }),
  ent('light.living_room_floor_lamp', 'on', { friendly_name: 'Floor lamp', brightness: 153 }),
  ent('light.living_room_table_lamp', 'on', { friendly_name: 'Table lamp', brightness: 102 }),
  ent('light.kitchen_dining_ceiling_lamp', 'off', { friendly_name: 'Dining ceiling lamp' }),
  ent('light.kitchen_showcase_lights', 'on', { friendly_name: 'Showcase lights', supported_color_modes: ['onoff'] }),
  ent('switch.kitchen_grow_light', 'on', { friendly_name: 'Grow light' }),
  ent('light.bedroom_lamp_1', 'off', { friendly_name: 'Lamp 1' }),
  ent('light.bedroom_lamp_2', 'off', { friendly_name: 'Lamp 2' }),
  ent('light.hallway_light', 'on', { friendly_name: 'Hallway light', brightness: 128 }),
  ent('switch.patio_lights', 'off', { friendly_name: 'Patio lights' }),
  ent('sensor.ioniq_5_ev_range', '247.0'),
  ent('sensor.ioniq_5_ev_battery_level', '70'),
  ent('sensor.ioniq_5_car_battery_level', '86'),
  ent('lock.ioniq_5_door_lock', 'locked'),
  ent('sensor.ioniq_5_last_updated_at', new Date(Date.now() - 12 * 60000).toISOString()),
  ent('binary_sensor.ioniq_5_ev_battery_charge', 'on'),
  ent('binary_sensor.ioniq_5_ev_battery_plug', 'on'),
  ent('sensor.ioniq_5_estimated_charge_duration', '225'),
  ent('switch.ioniq_5_climate', 'off'),
  ent('device_tracker.ioniq_5_location', 'home'),
  // iCloud trackers (Find My panel)
  ent('device_tracker.alex_iphone', 'home', { friendly_name: 'Alex’s iPhone', device_name: 'iPhone 17 Pro', device_status: 'pending', battery: 69, battery_status: 'NotCharging', source_type: 'gps' }),
  ent('device_tracker.alex_airpods', 'home', { friendly_name: 'Alex’s AirPods Pro', device_name: 'AirPods Pro (3rd generation)', device_status: 'online', battery_status: 'Unknown', source_type: 'gps' }),
  ent('device_tracker.sam_iphone', 'not_home', { friendly_name: 'Sam’s iPhone', device_name: 'iPhone 16', device_status: 'online', battery: 23, battery_status: 'Charging', source_type: 'gps' }),
  ent('device_tracker.sam_airpods', 'not_home', { friendly_name: 'Sam’s AirPods Pro', device_name: 'AirPods Pro (2nd generation)', device_status: 'offline', battery_status: 'Unknown', source_type: 'gps' }),
  ent('number.ioniq_5_ac_charging_limit', '80'),
  ent('number.ioniq_5_dc_charging_limit', '90'),
  ent('switch.ioniq_5_ev_scheduled_departure_1', 'on'),
  ent('sensor.ioniq_5_first_departure_days', '1, 2, 3, 4'),
  ent('sensor.ioniq_5_first_departure_time', '07:30:00'),
  ent('sensor.ioniq_5_first_departure_climate_temperature', '20.0'),
  ent('switch.ioniq_5_first_departure_climate', 'on'),
  ent('switch.ioniq_5_first_departure_defrost', 'on'),
  ent('vacuum.roborock_qrevo_s', 'docked'),
  ent('sensor.roborock_qrevo_s_battery', '100'),
  ent('input_text.vacuum_run', ''),
  ent('select.roborock_qrevo_s_cleaning_mode', 'vac_and_mop'),
  ent('sensor.roborock_qrevo_s_current_room', 'Kitchen'),
  ent('sensor.roborock_qrevo_s_cleaning_time', '14'),
  ent('sensor.roborock_qrevo_s_cleaning_area', '18'),
  ent('sensor.roborock_qrevo_s_vacuum_error', 'none'),
  ent('sensor.roborock_qrevo_s_dock_dock_error', 'ok'),
  ent('binary_sensor.roborock_qrevo_s_water_shortage', 'off'),
  ent('binary_sensor.roborock_qrevo_s_dock_clean_water_box', 'off'),
  ent('binary_sensor.roborock_qrevo_s_dock_dirty_water_box', 'off'),
  // ?warn=now (one in force + one upcoming), ?warn=soon (upcoming only)
  (() => {
    const q = new URLSearchParams(location.search).get('warn');
    const h = (n: number) => new Date(Date.now() + n * 3600000).toISOString();
    const wind = { id: 'w1', type: 'wind', level: 'yellow', event: 'Wind warning for land areas', headline: 'Wind warning for land areas: gusts of 20 m/s from the evening on', impacts: 'Fallen trees may cut power and block roads.', onset: h(q === 'now' ? -2 : 20), expires: h(q === 'now' ? 6 : 30) };
    const road = { id: 'w2', type: 'trafficWeather', level: 'orange', event: 'Traffic weather warning', headline: 'Traffic weather warning: very bad road conditions because of snow', impacts: 'Driving will be very difficult.', onset: h(26), expires: h(38) };
    const list = q === 'now' ? [wind, road] : q === 'soon' ? [wind] : [];
    return ent('sensor.home_warning_level', q === 'now' ? 'yellow' : 'none', { warnings: list, active_warnings: q === 'now' ? 1 : 0 });
  })(),
  ent('binary_sensor.kitchen_leak_sensor_water_leak', new URLSearchParams(location.search).get('leak') ? 'on' : 'off'),
  ent('sensor.backup_last_successful_automatic_backup', new Date(Date.now() - 18 * 3600_000).toISOString()),
  ent('sensor.hallway_motion_sensor_battery', '55', { device_class: 'battery', friendly_name: 'Hallway motion sensor battery' }),
  ent('sensor.kitchen_leak_sensor_battery', '100', { device_class: 'battery', friendly_name: 'Kitchen leak sensor battery' }),
  ent('sensor.bedroom_climate_sensor_battery', '100', { device_class: 'battery', friendly_name: 'Bedroom climate sensor battery' }),
  ent('sensor.living_room_luminosity_sensor_battery', '18', { device_class: 'battery', friendly_name: 'Living room luminosity sensor battery' }),
  ent('update.example_firmware', 'on', { title: 'Zigbee coordinator firmware', installed_version: '2.9.1', latest_version: '2.9.3' }),
  ent('sensor.roborock_qrevo_s_main_brush_time_left', '198'),
  ent('sensor.roborock_qrevo_s_side_brush_time_left', '98'),
  ent('sensor.roborock_qrevo_s_filter_time_left', '105'),
  ent('sensor.roborock_qrevo_s_sensor_time_left', '24'),
  ent('sensor.roborock_qrevo_s_dock_strainer_time_left', '149'),
  ent('sensor.kitchen_air_conditioner_filter_usage', '42'),
];

export function createMockHass(onChange: (h: Hass) => void): Hass {
  // ?vac=cleaning|paused|error|returning|alert → demo vacuum states
  const vac = new URLSearchParams(location.search).get('vac');
  if (vac) {
    const i = initial.findIndex((e) => e.entity_id === 'vacuum.roborock_qrevo_s');
    initial[i] = ent('vacuum.roborock_qrevo_s', vac === 'alert' ? 'docked' : vac);
    if (vac !== 'alert') initial[initial.findIndex((e) => e.entity_id === 'input_text.vacuum_run')] = ent('input_text.vacuum_run', 'living_room,kitchen,bedroom|living_room');
    if (vac === 'error') initial[initial.findIndex((e) => e.entity_id === 'sensor.roborock_qrevo_s_vacuum_error')] = ent('sensor.roborock_qrevo_s_vacuum_error', 'main_brush_jammed');
    if (vac === 'alert') initial[initial.findIndex((e) => e.entity_id === 'binary_sensor.roborock_qrevo_s_dock_clean_water_box')] = ent('binary_sensor.roborock_qrevo_s_dock_clean_water_box', 'on');
  }
  let states: Record<string, HassEntity> = Object.fromEntries(initial.map((e) => [e.entity_id, e]));

  const set = (id: string, state: string, attrs: Record<string, any> = {}) => {
    const prev = states[id];
    if (!prev) return;
    const t = new Date().toISOString();
    states = { ...states, [id]: { ...prev, state, attributes: { ...prev.attributes, ...attrs }, last_changed: t, last_updated: t } };
  };

  const hass: Hass = {
    get states() {
      return states;
    },
    connected: true,
    config: { version: '2026.11.3' },
    areas: {
      living_room: { area_id: 'living_room', name: 'Living room', icon: 'mdi:sofa-outline' },
      kitchen: { area_id: 'kitchen', name: 'Kitchen', icon: 'mdi:silverware-fork-knife' },
      bedroom: { area_id: 'bedroom', name: 'Bedroom', icon: 'mdi:bed-king-outline' },
      hallway: { area_id: 'hallway', name: 'Hallway', icon: 'mdi:door-open' },
    },
    user: { name: 'ha-ipad', is_admin: false },
    // iCloud: each tracker's device has a Play sound button (Find My presses it); Sam's AirPods have none (fallback path)
    entities: Object.fromEntries(
      ['alex_iphone', 'alex_airpods', 'sam_iphone', 'sam_airpods'].flatMap((d) => [
        [`device_tracker.${d}`, { entity_id: `device_tracker.${d}`, device_id: `dev_${d}`, platform: 'icloud' }],
        ...(d === 'sam_airpods' ? [] : [[`button.${d}_play_sound`, { entity_id: `button.${d}_play_sound`, device_id: `dev_${d}`, platform: 'icloud' }]]),
      ]),
    ),
    async callService(domain, service, data, target) {
      console.info('[mock] callService', `${domain}.${service}`, data ?? {}, target ?? {});
      if (domain === 'script' && service === 'unlock_car') {
        if (data?.pin !== '1234') throw new Error('Wrong PIN');
        set('lock.ioniq_5_door_lock', 'unlocked');
      }
      const ids = ([] as string[]).concat(target?.entity_id ?? []);
      for (const id of ids) {
        if (service === 'turn_on') set(id, 'on', data?.brightness_pct ? { brightness: Math.round((Number(data.brightness_pct) / 100) * 255) } : {});
        if (service === 'turn_off') set(id, 'off');
        if (service === 'lock') set(id, 'locked');
        if (service === 'toggle') set(id, states[id]?.state === 'on' ? 'off' : 'on');
      }
      onChange({ ...hass, states } as Hass);
      await new Promise((r) => setTimeout(r, 400));
      return undefined;
    },
    async callWS(msg: any) {
      const H = 3600_000;
      const hourNow = Math.floor(Date.now() / H) * H;
      if (msg.type === 'history/history_during_period') {
        const id = msg.entity_ids[0];
        const base = Number(states[id]?.state ?? -5) || 0;
        const amp = id.includes('humidity') ? 5 : 0.8; // humidity swings more than temperature
        const pts = Array.from({ length: 12 }, (_, i) => ({ s: String(base - 0.5 + Math.sin(i / 2 + (amp > 1 ? 1.5 : 0)) * amp), lu: (hourNow - (11 - i) * H + 600_000) / 1000 }));
        return { [id]: pts } as any;
      }
      if (msg.type === 'call_service' && msg.domain === 'weather') {
        if (msg.service_data?.type === 'daily') {
          const d0 = new Date(); d0.setHours(12, 0, 0, 0);
          const forecast = Array.from({ length: 5 }, (_, i) => ({ datetime: new Date(d0.getTime() + i * 86400_000).toISOString(), condition: 'snowy', temperature: -2 - i, templow: -6 - i }));
          return { response: { [msg.target.entity_id]: { forecast } } } as any;
        }
        const conds = ['clear-night', 'clear-night', 'snowy', 'snowy', 'cloudy', 'cloudy'];
        const forecast = Array.from({ length: 24 }, (_, i) => ({
          datetime: new Date(hourNow + (i + 1) * H).toISOString(),
          condition: conds[i % conds.length],
          temperature: -5 - i * 0.3,
          precipitation: conds[i % conds.length] === 'snowy' ? 0.2 : 0,
        }));
        return { response: { [msg.target.entity_id]: { forecast } } } as any;
      }
      if (msg.type === 'call_service' && msg.domain === 'nordpool') {
        const [y, m, d] = msg.service_data.date.split('-').map(Number);
        const dayStart = new Date(y, m - 1, d).getTime();
        const spot = [21.7, 19.5, 16, 12.8, 10.4, 8.6, 6.1, 4.9, 4.2, 3.8, 3.9, 4.6, 7.8, 11.9, 14.2, 12, 9.5, 7.9, 6.4, 5.8, 6.9, 9.8, 14.5, 18.7];
        return { response: { FI: spot.map((c, h) => ({ start: new Date(dayStart + h * H).toISOString(), price: c * 10 })) } } as any;
      }
      if (msg.type === 'call_service' && msg.domain === 'calendar') {
        const d0 = new Date(); d0.setHours(0, 0, 0, 0);
        const at = (day: number, h: number, m = 0) => new Date(d0.getTime() + day * 86400_000 + (h * 60 + m) * 60_000).toISOString();
        const date = (day: number) => { const d = new Date(d0.getTime() + day * 86400_000); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
        const ev = (start: string, end: string, summary: string) => ({ start, end, summary });
        return { response: {
          'calendar.alex': { events: [ev(at(0, 16), at(0, 17), 'Dentist'), ev(at(0, 19), at(0, 21), 'Dinner with friends'), ev(at(0, 23, 30), at(1, 0, 30), 'A long event title that wraps onto a second line and is then cut off'), ev(date(1), date(2), 'Work trip'), ev(at(2, 12), at(2, 13), 'Lunch'), ev(at(4, 18), at(4, 19), 'Gym')] },
          'calendar.sam': { events: [ev(at(0, 17, 30), at(0, 18), 'Call'), ev(at(0, 19), at(0, 21), 'Dinner with friends'), ev(at(1, 18), at(1, 19), 'Yoga'), ev(at(5, 17), at(5, 18), 'Haircut')] },
          'calendar.holidays': { events: [ev(date(6), date(7), 'Independence Day')] },
        } } as any;
      }
      console.info('[mock] callWS', msg);
      return undefined as any;
    },
  };
  return hass;
}
