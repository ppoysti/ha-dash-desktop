/**
 * Fetching data that isn't in `hass.states`: history, forecasts, Nord Pool prices.
 * Everything goes through the logged-in user's own websocket connection (no tokens here).
 */
import { useEffect, useRef, useState } from 'react';
import { useHass, type Hass } from './hass';

// Last result per cache key, so a sheet that mounts later (e.g. the wall's price chart) draws at once instead of fetching first
const polledCache = new Map<string, { v: unknown; at: number }>();

/**
 * Run `load` now and every `everyMs`, keeping the last good value; `deps` restart it. With a
 * `cacheKey`, the result is shared between instances so a view mounted later draws at once.
 * A failed load is retried after 30 s (not a whole interval). When the screen wakes up or HA
 * reconnects, anything older than a minute is loaded again straight away — iOS pauses timers
 * while the screen is off, so an interval alone would leave stale or missing data on screen.
 */
export function usePolled<T>(load: (hass: Hass) => Promise<T>, everyMs: number, deps: unknown[] = [], cacheKey?: string): T | undefined {
  const hass = useHass();
  // `hass` is a new object on every state change; read the latest one through a ref so the
  // timer isn't restarted (and the data re-fetched) every time any entity updates.
  const hassRef = useRef(hass);
  hassRef.current = hass;
  const key = cacheKey && `${cacheKey}|${JSON.stringify(deps)}`;
  const [value, setValue] = useState<T | undefined>(() => (key ? (polledCache.get(key)?.v as T | undefined) : undefined));
  const kick = useRef<() => void>(() => {});
  useEffect(() => {
    let alive = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let lastOk = 0;
    let busy = false;
    const schedule = (ms: number) => {
      clearTimeout(timer);
      timer = setTimeout(run, ms);
    };
    function run() {
      if (busy) return;
      busy = true;
      load(hassRef.current)
        .then((v) => {
          lastOk = Date.now();
          if (key) polledCache.set(key, { v, at: lastOk });
          if (alive) setValue(v);
          schedule(everyMs);
        })
        .catch((e) => {
          console.warn('[ha-dash]', e);
          schedule(30_000);
        })
        .finally(() => (busy = false));
    }
    // Woken up / reconnected: refresh if the data is older than a minute
    kick.current = () => alive && Date.now() - lastOk > 60_000 && run();
    const onVisible = () => document.visibilityState === 'visible' && kick.current();
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('online', onVisible);
    const cached = key ? polledCache.get(key) : undefined;
    if (cached && Date.now() - cached.at < everyMs) {
      lastOk = cached.at;
      setValue(cached.v as T);
      schedule(everyMs - (Date.now() - cached.at));
    } else run();
    return () => {
      alive = false;
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('online', onVisible);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  // HA's websocket came back (e.g. after the iPad slept): refresh
  const connected = (hass as { connected?: boolean }).connected;
  useEffect(() => {
    if (connected) kick.current();
  }, [connected]);
  return value;
}

/** Call an action that returns data (e.g. weather.get_forecasts). Works for non-admin users. */
export async function callWithResponse<T>(
  hass: Hass,
  domain: string,
  service: string,
  data: Record<string, unknown>,
  entityId?: string | string[],
): Promise<T> {
  const r = await hass.callWS<{ response: T }>({
    type: 'call_service',
    domain,
    service,
    service_data: data,
    ...(entityId ? { target: { entity_id: entityId } } : {}),
    return_response: true,
  });
  return r.response;
}

const HOUR = 3600_000;

/**
 * Hourly means of a numeric sensor for the last `hours` hours (oldest first).
 * The last value is the current state ("Now"). Missing hours carry the previous value.
 */
export function useHourlyHistory(entityId: string, hours = 12): { t: number; v: number }[] | undefined {
  const hass = useHass();
  const current = Number(hass.states[entityId]?.state);
  const hist = usePolled(
    async (h) => {
      const end = Date.now();
      const start = end - hours * HOUR;
      const r = await h.callWS<Record<string, { s: string; lu: number }[]>>({
        type: 'history/history_during_period',
        start_time: new Date(start).toISOString(),
        end_time: new Date(end).toISOString(),
        entity_ids: [entityId],
        minimal_response: true,
        no_attributes: true,
      });
      return r[entityId] ?? [];
    },
    10 * 60_000,
    [entityId, hours],
  );
  if (!hist) return undefined;
  // Bucket the raw state changes into clock hours and average each bucket. An hour with no changes
  // keeps the previous hour's value (a sensor that didn't change still had that value).
  const nowHour = Math.floor(Date.now() / HOUR) * HOUR;
  const out: { t: number; v: number }[] = [];
  let carry = NaN;
  for (let i = hours - 1; i >= 0; i--) {
    const t0 = nowHour - i * HOUR;
    const vals = hist.filter((p) => p.lu * 1000 >= t0 && p.lu * 1000 < t0 + HOUR).map((p) => Number(p.s)).filter(Number.isFinite);
    if (vals.length) carry = vals.reduce((a, b) => a + b, 0) / vals.length;
    else if (Number.isNaN(carry)) {
      const before = hist.filter((p) => p.lu * 1000 < t0).map((p) => Number(p.s)).filter(Number.isFinite);
      if (before.length) carry = before[before.length - 1];
    }
    out.push({ t: t0, v: carry });
  }
  if (Number.isFinite(current) && out.length) out[out.length - 1].v = current;
  return out.filter((p) => Number.isFinite(p.v));
}

export interface ForecastHour {
  datetime: string;
  condition: string;
  temperature: number;
  precipitation?: number;
}

/** Hourly forecast (weather.get_forecasts), refreshed every 15 min. */
export function useHourlyForecast(entityId: string): ForecastHour[] | undefined {
  return usePolled(
    async (h) => {
      const r = await callWithResponse<Record<string, { forecast: ForecastHour[] }>>(h, 'weather', 'get_forecasts', { type: 'hourly' }, entityId);
      return r[entityId]?.forecast ?? [];
    },
    15 * 60_000,
    [entityId],
  );
}

export interface ForecastDay {
  datetime: string;
  condition: string;
  /** High. */
  temperature: number;
  /** Low. */
  templow?: number;
}

/** Daily forecast (weather.get_forecasts, type daily), refreshed every hour. Used for "Tomorrow" on the phone. */
export function useDailyForecast(entityId: string): ForecastDay[] | undefined {
  return usePolled(
    async (h) => {
      const r = await callWithResponse<Record<string, { forecast: ForecastDay[] }>>(h, 'weather', 'get_forecasts', { type: 'daily' }, entityId);
      return r[entityId]?.forecast ?? [];
    },
    60 * 60_000,
    [entityId],
  );
}

export interface PricePoint {
  start: number; // ms
  /** Nord Pool spot price in €/MWh (VAT 0). */
  spot: number;
}

/**
 * Spot €/MWh → consumer c/kWh incl. VAT + margin, rounded up to whole cents (decisions log → Price).
 * The tiny epsilon keeps an exact whole number (e.g. 9.0000000001 from float maths) from rounding up.
 */
export const toCents = (eurPerMwh: number, vatPct: number, marginCents: number) =>
  Math.ceil((eurPerMwh / 10) * (1 + vatPct / 100) + marginCents - 1e-9);

/** Hourly Nord Pool prices for yesterday, today and tomorrow (tomorrow appears ~14:00 CET). */
export function useHourlyPrices(configEntry: string, area = 'FI'): PricePoint[] | undefined {
  return usePolled(
    async (h) => {
      const day = (offset: number) => {
        const d = new Date(Date.now() + offset * 86400_000);
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      };
      const get = (date: string) =>
        callWithResponse<Record<string, { start: string; price: number }[]>>(h, 'nordpool', 'get_price_indices_for_date', {
          config_entry: configEntry,
          date,
          resolution: '60',
          areas: [area],
        })
          .then((r) => r[area] ?? []);
      // Nord Pool days are CET delivery days: the first Finnish hour of a day (00–01) belongs to the
      // previous CET date, so fetch yesterday too or "Now" is missing right after midnight.
      // Yesterday and tomorrow may simply not exist yet (tomorrow before ~14:00 CET): those may fail.
      // Today must load — if it doesn't (e.g. HA still reconnecting), fail so usePolled retries soon
      // and keeps the last good prices instead of caching an empty list.
      const opt = (p: Promise<{ start: string; price: number }[]>) => p.catch(() => []);
      const days = await Promise.all([opt(get(day(-1))), get(day(0)), opt(get(day(1)))]);
      const nowHour = Math.floor(Date.now() / 3600_000) * 3600_000;
      if (!days.flat().some((p) => Date.parse(p.start) <= nowHour && nowHour < Date.parse(p.start) + 3600_000)) throw new Error('Nord Pool: no price for the current hour yet');
      const seen = new Set<string>();
      // Days overlap at their edges; keep each hour once
      return days.flat().filter((p) => !seen.has(p.start) && (seen.add(p.start), true)).map((p) => ({ start: Date.parse(p.start), spot: p.price }));
    },
    15 * 60_000,
    [configEntry, area],
    'nordpool',
  );
}
