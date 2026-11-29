/**
 * Every Home Assistant entity the dashboard reads or controls, in one place.
 * Device entities only — nothing personal (see src/config.ts for people, calendars, rooms).
 */
export const E = {
  // People, calendars and vacuum rooms are personal: they come from the card YAML (src/config.ts).

  // Weather & energy
  outdoorTemp: 'sensor.patio_temperature',
  weather: 'weather.openweathermap',
  price: {
    current: 'sensor.nord_pool_current_price', // EUR/kWh spot; hourly data from its attributes
    next: 'sensor.nord_pool_next_price',
    lowest: 'sensor.nord_pool_lowest_price',
    tomorrowAvailable: 'binary_sensor.nord_pool_tomorrow_price_available',
  },

  // Climate
  ac: 'climate.kitchen_air_conditioner',
  acFilter: 'sensor.kitchen_air_conditioner_filter_usage',
  rooms: [
    { key: 'living_room', name: 'Living room', temp: 'sensor.living_room_climate_sensor_temperature', humidity: 'sensor.living_room_climate_sensor_humidity' },
    { key: 'bedroom', name: 'Bedroom', temp: 'sensor.bedroom_climate_sensor_temperature', humidity: 'sensor.bedroom_climate_sensor_humidity' },
  ],

  // Car
  car: {
    range: 'sensor.ioniq_5_ev_range',
    battery: 'sensor.ioniq_5_ev_battery_level',
    battery12v: 'sensor.ioniq_5_car_battery_level',
    charging: 'binary_sensor.ioniq_5_ev_battery_charge',
    plugged: 'binary_sensor.ioniq_5_ev_battery_plug',
    chargeDuration: 'sensor.ioniq_5_estimated_charge_duration',
    lastUpdated: 'sensor.ioniq_5_last_updated_at',
    lock: 'lock.ioniq_5_door_lock',
    unlockScript: 'script.unlock_car', // field `pin`; PIN is checked in HA, never in this bundle
    climate: 'switch.ioniq_5_climate',
    forceRefresh: 'button.ioniq_5_force_refresh',
    location: 'sensor.ioniq_5_geocoded_location',
    tracker: 'device_tracker.ioniq_5_location',
    scheduledCharging: 'switch.ioniq_5_scheduled_charging',
    offPeakStart: 'time.ioniq_5_off_peak_charge_start_time',
    offPeakEnd: 'time.ioniq_5_off_peak_charge_end_time',
    departure2: { enabled: 'switch.ioniq_5_ev_scheduled_departure_2', days: 'sensor.ioniq_5_second_departure_days', time: 'sensor.ioniq_5_second_departure_time' },
    acLimit: 'number.ioniq_5_ac_charging_limit',
    dcLimit: 'number.ioniq_5_dc_charging_limit',
    departure: {
      enabled: 'switch.ioniq_5_ev_scheduled_departure_1',
      days: 'sensor.ioniq_5_first_departure_days',
      time: 'sensor.ioniq_5_first_departure_time',
      temp: 'sensor.ioniq_5_first_departure_climate_temperature',
      climate: 'switch.ioniq_5_first_departure_climate',
      defrost: 'switch.ioniq_5_first_departure_defrost',
    },
  },

  // Vacuum
  vacuum: {
    entity: 'vacuum.roborock_qrevo_s',
    cleanScript: 'script.vacuum_clean_rooms', // fields: areas (tap order), mode
    run: 'input_text.vacuum_run', // "order|done"
    mode: 'select.roborock_qrevo_s_cleaning_mode',
    battery: 'sensor.roborock_qrevo_s_battery',
    currentRoom: 'sensor.roborock_qrevo_s_current_room',
    progress: 'sensor.roborock_qrevo_s_cleaning_progress',
    time: 'sensor.roborock_qrevo_s_cleaning_time',
    area: 'sensor.roborock_qrevo_s_cleaning_area',
    error: 'sensor.roborock_qrevo_s_vacuum_error',
    dockError: 'sensor.roborock_qrevo_s_dock_dock_error',
    waterShortage: 'binary_sensor.roborock_qrevo_s_water_shortage',
    cleanWaterBox: 'binary_sensor.roborock_qrevo_s_dock_clean_water_box',
    dirtyWaterBox: 'binary_sensor.roborock_qrevo_s_dock_dirty_water_box',
    consumables: [
      { id: 'sensor.roborock_qrevo_s_main_brush_time_left', name: 'Main brush' },
      { id: 'sensor.roborock_qrevo_s_side_brush_time_left', name: 'Side brush' },
      { id: 'sensor.roborock_qrevo_s_filter_time_left', name: 'Filter' },
      { id: 'sensor.roborock_qrevo_s_sensor_time_left', name: 'Sensors' },
      { id: 'sensor.roborock_qrevo_s_dock_strainer_time_left', name: 'Dock strainer' },
    ],
  },

  // Safety
  leak: 'binary_sensor.kitchen_leak_sensor_water_leak',
} as const;
