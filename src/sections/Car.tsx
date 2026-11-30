/**
 * Car tab (right panel): range, battery and charging, picture, Departure 1, lock and climate,
 * plus the More, Departure 1 settings and PIN pad sub-views. Data and commands go through the
 * kia_uvo integration; unlocking goes through script.unlock_car, which checks the PIN in HA.
 */
import { useEffect, useRef, useState } from 'react';
import {
  mdiAlertCircleOutline,
  mdiBackspaceOutline,
  mdiCheck,
  mdiBatteryHigh,
  mdiCalendarClock,
  mdiCarDefrostFront,
  mdiCarDoor,
  mdiCarElectric,
  mdiChevronRight,
  mdiClockOutline,
  mdiFan,
  mdiLockOpenVariantOutline,
  mdiLockOutline,
  mdiMapMarkerDistance,
  mdiMapMarkerOutline,
  mdiMinus,
  mdiPlus,
  mdiRefresh,
} from '@mdi/js';
import { Area, Button, Chip, Icon, Strip } from '../ui';
import { PBtn } from '../phone/ui';
import { c, space, tempColour, type Level } from '../tokens';
import { E } from '../entities';
import { useCall, useEntity, useHass, useNumber, useStateValue, type Hass } from '../hass';
import { useConfig, type AlertOptions } from '../config';
import { fmtTemp } from './Weather';

const C = E.car;

/** Car / AC sheets on the wall's right column. */
export type SubView = null | 'ac' | 'carMore' | 'departure' | 'pin';

/* ---------- shared car state ---------- */

export interface CarAlert {
  level: Exclude<Level, 'ok'>;
  text: string;
}

/** 12V battery level: amber/red below the card settings' limits (default 60 % / 40 %). */
function v12LevelOf(v12: number | undefined, a: AlertOptions): Exclude<Level, 'ok'> | undefined {
  return v12 === undefined ? undefined : v12 < a.car_12v_alert ? 'alert' : v12 < a.car_12v_warn ? 'warn' : undefined;
}

/** Car alerts (decisions log → Alert system): unlocked, and the 12V battery getting low. */
export function useCarAlerts(): CarAlert[] {
  const lock = useStateValue(C.lock);
  const v12 = useNumber(C.battery12v);
  const level = v12LevelOf(v12, useConfig().alerts);
  const out: CarAlert[] = [];
  if (level && v12 !== undefined) out.push({ level, text: `12V battery low · ${Math.round(v12)} %` });
  if (lock === 'unlocked') out.push({ level: 'warn', text: 'Car is unlocked' });
  return out;
}

export function ago(iso: string | undefined) {
  if (!iso) return '–';
  const min = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60000));
  if (min < 1) return 'just now';
  if (min < 60) return `${min} min ago`;
  const h = Math.floor(min / 60);
  if (h < 24) return `${h} h ago`;
  return `${Math.floor(h / 24)} d ago`;
}

export function duration(min: number) {
  const h = Math.floor(min / 60);
  const m = Math.round(min % 60);
  return h ? `${h} h ${m} min` : `${m} min`;
}

const DAY_LETTERS = ['S', 'M', 'T', 'W', 'T', 'F', 'S']; // service order: 0 = Sunday
const DAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function parseDays(s: string | undefined): number[] {
  return (s ?? '')
    .split(',')
    .map((x) => parseInt(x.trim(), 10))
    .filter((n) => n >= 0 && n <= 6);
}

/** "1, 2, 3, 4" → "Mon–Thu"; "1, 3" → "Mon, Wed" */
function daysLabel(days: number[]) {
  if (!days.length) return 'No days';
  const order = [1, 2, 3, 4, 5, 6, 0].filter((d) => days.includes(d));
  const idx = order.map((d) => [1, 2, 3, 4, 5, 6, 0].indexOf(d));
  const consecutive = idx.every((v, i) => i === 0 || v === idx[i - 1] + 1);
  if (order.length > 2 && consecutive) return `${DAY_SHORT[order[0]]}–${DAY_SHORT[order[order.length - 1]]}`;
  return order.map((d) => DAY_SHORT[d]).join(', ');
}

function useDeparture() {
  const hass = useHass();
  const on = hass.states[C.departure.enabled]?.state === 'on';
  const days = parseDays(hass.states[C.departure.days]?.state);
  const time = (hass.states[C.departure.time]?.state ?? '').slice(0, 5);
  const temp = Number(hass.states[C.departure.temp]?.state);
  const climate = hass.states[C.departure.climate]?.state === 'on';
  const defrost = hass.states[C.departure.defrost]?.state === 'on';
  return { on, days, time, temp, climate, defrost };
}

/**
 * Write the whole schedule back: kia_uvo.schedule_charging_and_climate resets anything not passed,
 * so every field is sent with its current value and only the changed ones differ.
 */
function writeSchedule(hass: Hass, change: Partial<{ days: number[]; time: string; temp: number; climate: boolean; defrost: boolean }>) {
  const st = (id: string) => hass.states[id]?.state;
  const days = change.days ?? parseDays(st(C.departure.days));
  const second = parseDays(st(C.departure2.days));
  const data: Record<string, unknown> = {
    charging_enabled: st(C.scheduledCharging) === 'on',
    first_departure_enabled: st(C.departure.enabled) === 'on',
    first_departure_days: days.map(String),
    first_departure_time: `${change.time ?? (st(C.departure.time) ?? '07:30').slice(0, 5)}:00`,
    second_departure_enabled: st(C.departure2.enabled) === 'on',
    ...(second.length ? { second_departure_days: second.map(String) } : {}),
    second_departure_time: st(C.departure2.time) ?? '00:00:00',
    off_peak_start_time: st(C.offPeakStart) ?? '00:00:00',
    off_peak_end_time: st(C.offPeakEnd) ?? '00:00:00',
    climate_enabled: change.climate ?? st(C.departure.climate) === 'on',
    temperature: change.temp ?? Number(st(C.departure.temp) ?? 20),
    temperature_unit: '0',
    defrost: change.defrost ?? st(C.departure.defrost) === 'on',
  };
  return hass.callService('kia_uvo', 'schedule_charging_and_climate', data);
}

/* ---------- command guard ---------- */

/**
 * Every command to the car goes through here: the button is disabled for a few seconds after a press
 * and shows what happened ("Sending…" → "Sent" or "Failed"), so a double tap can't send twice.
 * Kept outside React so switching views doesn't reset it. The lockout length comes from the card
 * settings (behaviour.car_cooldown_seconds, default 5).
 */
type CmdStatus = 'sending' | 'sent' | 'failed';
const cmds = new Map<string, { status: CmdStatus; until: number }>();
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());

/** Hook view of the command store: re-renders on changes and expires finished commands after the lockout. */
export function useCarCommand() {
  const [, force] = useState(0);
  const cooldown = Math.max(0, useConfig().behaviour.car_cooldown_seconds) * 1000;
  useEffect(() => {
    const l = () => force((n) => n + 1);
    listeners.add(l);
    const id = setInterval(() => {
      const now = Date.now();
      let changed = false;
      for (const [k, v] of cmds) if (v.status !== 'sending' && v.until <= now) (cmds.delete(k), (changed = true));
      if (changed) notify();
    }, 250);
    return () => {
      listeners.delete(l);
      clearInterval(id);
    };
  }, []);
  const status = (key: string): CmdStatus | undefined => cmds.get(key)?.status;
  const run = (key: string, fn: () => Promise<unknown>) => {
    if (cmds.has(key)) return;
    cmds.set(key, { status: 'sending', until: Infinity });
    notify();
    fn().then(
      () => cmds.set(key, { status: 'sent', until: Date.now() + cooldown }),
      (e) => {
        console.warn('[ha-dash] car command failed', key, e);
        cmds.set(key, { status: 'failed', until: Date.now() + cooldown });
      },
    ).finally(notify);
  };
  return { status, run, busy: (key: string) => cmds.has(key) };
}

/** Button for a car command: disabled while sending and for the lockout after (5 s by default), with a status label. */
export function CmdButton({
  k,
  cmd,
  onClick,
  icon,
  children,
  kind = 'default',
  inArea,
  style,
  label,
}: {
  k: string;
  cmd: ReturnType<typeof useCarCommand>;
  onClick: () => Promise<unknown>;
  icon?: string;
  children: React.ReactNode;
  kind?: 'default' | 'on';
  inArea?: boolean;
  style?: React.CSSProperties;
  label?: string;
}) {
  const st = cmd.status(k);
  const fg = st === 'failed' ? c.red : kind === 'on' && !st ? c.onSelected : c.textSoft;
  return (
    <Button inArea={inArea} kind={st ? 'default' : kind} disabled={!!st} label={label} onClick={() => cmd.run(k, onClick)} style={{ ...style, ...(st ? { color: fg } : {}) }}>
      {st === 'sent' ? <Icon path={mdiCheck} color={c.green} /> : st === 'failed' ? <Icon path={mdiAlertCircleOutline} color={c.red} /> : icon ? <Icon path={icon} color={fg} /> : null}
      {st === 'sending' ? 'Sending…' : st === 'sent' ? 'Sent' : st === 'failed' ? 'Failed' : children}
    </Button>
  );
}

/* ---------- Car tab ---------- */

/** Departure 1: on/off, summary and the way into its settings (car tab, and the wall's Car › More). */
export function DepartureRow({ onEdit }: { onEdit: () => void }) {
  const call = useCall();
  const cmd = useCarCommand();
  const dep = useDeparture();
  return (
    <Area style={{ height: 64, flex: 'none', display: 'flex', alignItems: 'center', gap: 12, padding: '0 12px' }}>
      <button
        onClick={() => cmd.run('dep', () => call(dep.on ? 'switch.turn_off' : 'switch.turn_on', C.departure.enabled))}
        disabled={cmd.busy('dep')}
        aria-label="Departure"
        aria-pressed={dep.on}
        style={{ width: 44, height: 44, flex: 'none', borderRadius: 12, background: cmd.busy('dep') ? c.controlInArea : dep.on ? c.selected : c.controlInArea, display: 'flex', alignItems: 'center', justifyContent: 'center' }}
      >
        <Icon
          path={cmd.status('dep') === 'sent' ? mdiCheck : cmd.status('dep') === 'failed' ? mdiAlertCircleOutline : mdiCalendarClock}
          size={22}
          color={cmd.status('dep') === 'sent' ? c.green : cmd.status('dep') === 'failed' ? c.red : cmd.busy('dep') ? c.disabled : dep.on ? c.onSelected : c.icon}
        />
      </button>
      <span style={{ flex: 1, minWidth: 0 }}>
        <span style={{ display: 'block', fontSize: 15, fontWeight: 500 }}>Departure</span>
        <span className="ellipsis" style={{ display: 'block', fontSize: 13, color: c.label }}>
          {cmd.status('dep') === 'sending'
            ? 'Sending…'
            : cmd.status('dep') === 'sent'
              ? 'Sent · the car confirms in a moment'
              : cmd.status('dep') === 'failed'
                ? 'Failed to send'
                : dep.on
                  ? `On · ${daysLabel(dep.days)} · ${dep.time}${dep.climate && Number.isFinite(dep.temp) ? ` · ${fmtTemp(dep.temp)} °C` : ''}`
                  : 'Off'}
        </span>
      </span>
      <button
        onClick={onEdit}
        aria-label="Departure settings"
        style={{ width: 44, height: 44, flex: 'none', borderRadius: 12, background: c.controlInArea, display: 'flex', alignItems: 'center', justifyContent: 'center' }}
      >
        <Icon path={mdiChevronRight} size={22} color={c.textSoft} />
      </button>
    </Area>
  );
}

export function CarMain({ open }: { open: (v: SubView) => void }) {
  const call = useCall();
  const cmd = useCarCommand();
  const { car_image } = useConfig();
  const range = useNumber(C.range);
  const battery = useNumber(C.battery);
  const charging = useEntity(C.charging)?.state === 'on';
  const plugged = useEntity(C.plugged)?.state === 'on';
  const chargeMin = useNumber(C.chargeDuration);
  const updated = useStateValue(C.lastUpdated);
  const locked = useStateValue(C.lock) !== 'unlocked';
  const climateOn = useEntity(C.climate)?.state === 'on';
  const alerts = useCarAlerts();
  const worst = alerts.some((a) => a.level === 'alert') ? 'alert' : 'warn';

  const chargeLine = charging
    ? { t: `Charging${chargeMin ? ` · ${duration(chargeMin)} left` : ''}`, color: c.textSoft }
    : { t: plugged ? 'Plugged in' : 'Not charging', color: c.label };

  return (
    <div className="appear" style={{ display: 'flex', flexDirection: 'column', gap: space.gap, flex: 1, minHeight: 0 }}>
      <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', gap: space.gap }}>
        <Area style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flex: 'none' }}>
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: space.iconText, fontSize: 13, color: c.label }}>
              <Icon path={mdiMapMarkerDistance} />
              Range
            </div>
            <div style={{ marginTop: 2, fontSize: 32, fontWeight: 600, letterSpacing: -1, lineHeight: 1.1 }}>
              {range === undefined ? '–' : Math.round(range)}
              <span className="unit" style={{ fontSize: 16 }}>
                km
              </span>
            </div>
            {alerts.length > 0 && (
              <div style={{ marginTop: 8 }}>
                <Chip level={worst} onClick={() => open('carMore')} trailing={<Icon path={mdiChevronRight} color="currentColor" />}>
                  {alerts.length} alert{alerts.length === 1 ? '' : 's'}
                </Chip>
              </div>
            )}
          </div>
          <div style={{ textAlign: 'right', display: 'flex', flexDirection: 'column', gap: 2, fontSize: 13, color: c.label }}>
            <div>
              Battery <span style={{ color: c.textSoft }}>{battery === undefined ? '–' : `${Math.round(battery)} %`}</span>
            </div>
            <div style={{ color: chargeLine.color }}>{chargeLine.t}</div>
            <div>
              Updated <span style={{ color: c.textSoft }}>{ago(updated)}</span>
            </div>
          </div>
        </Area>
        <Area style={{ flex: 1, minHeight: 0, position: 'relative', overflow: 'hidden', padding: 0 }}>
          {car_image ? (
            // Centred in its area with an 8 % margin
            <img
              src={car_image}
              alt="Car"
              style={{ position: 'absolute', inset: '8%', width: '84%', height: '84%', objectFit: 'contain', objectPosition: 'center' }}
            />
          ) : (
            <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Icon path={mdiCarElectric} size={96} color={c.ring} />
            </div>
          )}
        </Area>
      </div>
      <DepartureRow onEdit={() => open('departure')} />
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: space.gap, flex: 'none' }}>
        {locked ? (
          // Unlock goes through the PIN pad; the pad itself marks the command as sent
          <Button disabled={cmd.busy('lock')} onClick={() => open('pin')} style={cmd.busy('lock') ? { color: c.textSoft } : undefined}>
            {cmd.status('lock') === 'sent' ? <Icon path={mdiCheck} color={c.green} /> : <Icon path={mdiLockOpenVariantOutline} color={c.textSoft} />}
            {cmd.status('lock') === 'sent' ? 'Sent' : cmd.status('lock') === 'sending' ? 'Sending…' : 'Unlock'}
          </Button>
        ) : (
          <CmdButton k="lock" cmd={cmd} icon={mdiLockOutline} onClick={() => call('lock.lock', C.lock)}>
            Lock
          </CmdButton>
        )}
        <CmdButton k="climate" cmd={cmd} kind={climateOn ? 'on' : 'default'} icon={mdiFan} onClick={() => call(climateOn ? 'switch.turn_off' : 'switch.turn_on', C.climate)}>
          Climate
        </CmdButton>
        <Button onClick={() => open('carMore')} style={{ gap: 2, paddingLeft: 6 }}>
          More
          <Icon path={mdiChevronRight} color={c.textSoft} />
        </Button>
      </div>
    </div>
  );
}

/* ---------- More ---------- */

function doorsAndWarnings(hass: Hass): { text: string; level?: Level } {
  const open = [
    ['front_left_door', 'Door'],
    ['front_right_door', 'Door'],
    ['back_left_door', 'Door'],
    ['back_right_door', 'Door'],
    ['trunk', 'Trunk'],
    ['hood', 'Hood'],
  ]
    .filter(([k]) => hass.states[`binary_sensor.ioniq_5_${k}`]?.state === 'on')
    .map(([, n]) => n);
  const warn = [
    ['tire_pressure_all', 'Tyre pressure'],
    ['washer_fluid_warning', 'Washer fluid'],
    ['brake_fluid_warning', 'Brake fluid'],
    ['smart_key_battery_warning', 'Key battery'],
  ]
    .filter(([k]) => hass.states[`binary_sensor.ioniq_5_${k}`]?.state === 'on')
    .map(([, n]) => n);
  const parts = [...new Set(open)].map((n) => `${n} open`).concat(warn);
  return parts.length ? { text: parts.join(', '), level: 'warn' } : { text: 'All OK' };
}

function location(hass: Hass) {
  const tracker = hass.states[C.tracker]?.state;
  if (tracker === 'home') return 'Home';
  if (tracker && tracker !== 'not_home' && tracker !== 'unknown') return tracker;
  const geo = (hass.states[C.location]?.state ?? '').split(',').map((s) => s.trim());
  return geo.length >= 2 ? `${geo[1]} ${geo[0]}` : geo[0] || '–';
}

export function CarMore({ onDeparture }: { onBack?: () => void; onDeparture?: () => void }) {
  const hass = useHass();
  const call = useCall();
  const cmd = useCarCommand();
  // Limit taps are collected and sent once, 1.5 s after the last tap
  const [pendingLimit, setPendingLimit] = useState<Record<string, number>>({});
  useEffect(() => {
    const ids = Object.keys(pendingLimit);
    if (!ids.length) return;
    const t = setTimeout(() => {
      for (const id of ids) cmd.run(id, () => call('number.set_value', id, { value: pendingLimit[id] }));
      setPendingLimit({});
    }, 1500);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [JSON.stringify(pendingLimit)]);
  // Closing the sheet within those 1.5 s must not drop the change: send what's pending right away
  const pendingLimitRef = useRef(pendingLimit);
  pendingLimitRef.current = pendingLimit;
  useEffect(
    () => () => {
      for (const [id, value] of Object.entries(pendingLimitRef.current)) cmd.run(id, () => call('number.set_value', id, { value }));
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );
  const alerts = useCarAlerts();
  const updated = useStateValue(C.lastUpdated);
  const v12 = useNumber(C.battery12v);
  const dw = doorsAndWarnings(hass);
  const v12Level = v12LevelOf(v12, useConfig().alerts);
  const levelC = (l?: Level) => (l === 'alert' ? c.red : l === 'warn' ? c.amber : c.text);
  const stats = [
    { k: 'Updated', icon: mdiClockOutline, v: ago(updated) },
    { k: 'Location', icon: mdiMapMarkerOutline, v: location(hass) },
    { k: 'Doors & warnings', icon: mdiCarDoor, v: dw.text, color: levelC(dw.level) },
    { k: '12V', icon: mdiBatteryHigh, v: v12 === undefined ? '–' : `${Math.round(v12)} %`, color: levelC(v12Level) },
  ];
  const limits = [
    { name: 'AC limit', id: C.acLimit },
    { name: 'DC limit', id: C.dcLimit },
  ];
  return (
    <div className="appear" style={{ display: 'flex', flexDirection: 'column', gap: space.gap, flex: 1, minHeight: 0 }}>
      <div className="scroll" style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', gap: space.gap }}>
        {alerts.map((a) => (
          <Strip key={a.text} level={a.level}>
            {a.text}
          </Strip>
        ))}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: space.gap, flex: 'none' }}>
          {stats.map((s) => (
            <Area key={s.k} style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 4 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                {/* The Updated tile's icon slot is the refresh button */}
                {s.k === 'Updated' ? <RefreshButton cmd={cmd} onClick={() => call('button.press', C.forceRefresh)} /> : <Icon path={s.icon} />}
                <span style={{ fontSize: 13, color: c.label }}>{s.k}</span>
              </div>
              <div className="ellipsis" style={{ fontSize: 22, fontWeight: 500, lineHeight: 1.2, color: s.color ?? c.text }}>
                {s.v}
              </div>
            </Area>
          ))}
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: space.gap, flex: 'none' }}>
          {limits.map((l) => {
            const v = pendingLimit[l.id] ?? Number(hass.states[l.id]?.state);
            const st = cmd.status(l.id);
            const set = (d: number) => Number.isFinite(v) && !st && setPendingLimit((p) => ({ ...p, [l.id]: Math.min(100, Math.max(50, v + d * 10)) }));
            return (
              <Area key={l.id} style={{ height: 64, display: 'flex', alignItems: 'center', gap: 6, padding: '0 12px' }}>
                <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
                  <span style={{ fontSize: 13, color: st === 'failed' ? c.red : st === 'sent' ? c.green : c.label }}>
                    {l.name}
                    {pendingLimit[l.id] !== undefined ? ' · saving…' : st === 'sending' ? ' · sending…' : st === 'sent' ? ' · sent' : st === 'failed' ? ' · failed' : ''}
                  </span>
                  <span style={{ fontSize: 22, fontWeight: 500, lineHeight: 1.2 }}>
                    {Number.isFinite(v) ? v : '–'}
                    <span className="unit">%</span>
                  </span>
                </span>
                <Button inArea disabled={!!st} label={`Lower ${l.name}`} onClick={() => set(-1)} style={{ width: 40 }}>
                  <Icon path={mdiMinus} color={c.textSoft} />
                </Button>
                <Button inArea disabled={!!st} label={`Raise ${l.name}`} onClick={() => set(1)} style={{ width: 40 }}>
                  <Icon path={mdiPlus} color={c.textSoft} />
                </Button>
              </Area>
            );
          })}
        </div>
        {onDeparture && <DepartureRow onEdit={onDeparture} />}
      </div>
    </div>
  );
}

/** Small icon button that asks the car for fresh data (Car › More, in the Updated tile): ✓ / ! after, locked out like other car commands. */
function RefreshButton({ cmd, onClick }: { cmd: ReturnType<typeof useCarCommand>; onClick: () => Promise<unknown> }) {
  const st = cmd.status('refresh');
  return (
    <button
      onClick={() => cmd.run('refresh', onClick)}
      disabled={!!st}
      aria-label="Refresh car data"
      style={{ width: 32, height: 32, margin: '-6px 0 -6px -6px', flex: 'none', borderRadius: 10, background: c.controlInArea, display: 'flex', alignItems: 'center', justifyContent: 'center' }}
    >
      <Icon
        path={st === 'sent' ? mdiCheck : st === 'failed' ? mdiAlertCircleOutline : mdiRefresh}
        size={20}
        color={st === 'sent' ? c.green : st === 'failed' ? c.red : st === 'sending' ? c.disabled : c.textSoft}
        style={st === 'sending' ? { animation: 'spin 1s linear infinite' } : undefined}
      />
    </button>
  );
}

/* ---------- PIN pad ---------- */

// Kept across opens of the pad so closing it doesn't reset the cooldown
let wrongTries = 0;
let lockedUntil = 0;

export function PinPad({ onDone }: { onDone: () => void }) {
  const hass = useHass();
  const cmd = useCarCommand();
  const [pin, setPin] = useState('');
  const [msg, setMsg] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(id);
  }, []);
  const coolLeft = Math.max(0, Math.ceil((lockedUntil - now) / 1000));

  const submit = async (p: string) => {
    setBusy(true);
    try {
      // The PIN is checked by script.unlock_car in Home Assistant — never in this bundle
      await hass.callService('script', 'unlock_car', { pin: p });
      wrongTries = 0;
      cmd.run('lock', () => Promise.resolve()); // show "Sent" on the Unlock button and block it for the lockout
      onDone();
    } catch {
      wrongTries += 1;
      if (wrongTries >= 3) {
        lockedUntil = Date.now() + 30_000;
        wrongTries = 0;
        setMsg('Too many tries · wait 30 s');
      } else setMsg(`Wrong PIN · ${3 - wrongTries} ${3 - wrongTries === 1 ? 'try' : 'tries'} left`);
      setPin('');
    } finally {
      setBusy(false);
    }
  };
  const press = (k: string) => {
    if (busy || coolLeft) return;
    if (k === 'del') return setPin((p) => p.slice(0, -1));
    const p = (pin + k).slice(0, 4);
    setPin(p);
    setMsg(undefined);
    if (p.length === 4) submit(p);
  };
  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'del'];
  const sub = coolLeft ? `Too many tries · wait ${coolLeft} s` : (msg ?? 'Enter the PIN · locking needs none');

  return (
    <div className="appear" style={{ display: 'flex', flexDirection: 'column', gap: space.gap, flex: 1, minHeight: 0 }}>
      {/* Title row like every other sheet (concept: "Unlock car" + Close), the PIN dots centred under it */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flex: 'none' }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 20, fontWeight: 600 }}>Unlock car</div>
          <div className="ellipsis" style={{ fontSize: 13, color: msg || coolLeft ? c.amber : c.label }}>{sub}</div>
        </div>
        <PBtn onClick={onDone} style={{ width: 88, flex: 'none' }}>
          Close
        </PBtn>
      </div>
      <div role="img" aria-label={`${pin.length} of 4 digits entered`} style={{ display: 'flex', justifyContent: 'center', gap: 16, padding: '4px 0', flex: 'none' }}>
        {[0, 1, 2, 3].map((i) => (
          <i key={i} style={{ width: 14, height: 14, borderRadius: '50%', border: `1.5px solid ${c.icon}`, background: i < pin.length ? c.text : 'transparent' }} />
        ))}
      </div>
      <Area
        style={{ flex: 1, minHeight: 0, display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gridAutoRows: 'minmax(44px, 1fr)', gap: space.gap, opacity: coolLeft || busy ? 0.4 : 1 }}
      >
        {keys.map((k, i) => (
          <button
            key={i}
            onClick={() => press(k)}
            aria-label={k === 'del' ? 'Delete' : k}
            disabled={!k || busy || !!coolLeft}
            style={{ borderRadius: 12, background: c.controlInArea, fontSize: 22, fontWeight: 500, lineHeight: 1.2, display: 'flex', alignItems: 'center', justifyContent: 'center', visibility: k ? 'visible' : 'hidden' }}
          >
            {k === 'del' ? <Icon path={mdiBackspaceOutline} size={22} color={c.textSoft} /> : k}
          </button>
        ))}
      </Area>
    </div>
  );
}

/* ---------- Departure 1 ---------- */

export function DepartureSettings({ onBack }: { onBack: () => void }) {
  const hass = useHass();
  const call = useCall();
  const cmd = useCarCommand();
  const dep = useDeparture();
  const [pending, setPending] = useState<{ days?: number[]; time?: string; temp?: number }>({});
  const days = pending.days ?? dep.days;
  const time = pending.time ?? dep.time;
  const temp = pending.temp ?? dep.temp;

  // Changes are batched and written ~1.5 s after the last tap (each write wakes the car's cloud)
  useEffect(() => {
    if (!Object.keys(pending).length) return;
    const id = setTimeout(() => {
      cmd.run('schedule', () => writeSchedule(hass, pending).finally(() => setPending({})));
    }, 1500);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [JSON.stringify(pending)]);
  // Leaving the sheet within those 1.5 s must not drop the change: write it right away
  const latest = useRef({ hass, pending });
  latest.current = { hass, pending };
  useEffect(
    () => () => {
      const { hass: h, pending: p } = latest.current;
      if (Object.keys(p).length) cmd.run('schedule', () => writeSchedule(h, p));
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const stepTime = (d: number) => {
    const [h, m] = (time || '07:30').split(':').map(Number);
    const t = (((h * 60 + m + d * 10) % 1440) + 1440) % 1440; // kia_uvo accepts 10-minute steps only
    setPending((p) => ({ ...p, time: `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}` }));
  };
  const toggleDay = (d: number) => {
    const next = days.includes(d) ? days.filter((x) => x !== d) : [...days, d];
    if (next.length) setPending((p) => ({ ...p, days: next.sort() })); // can't be empty
  };
  const stepTemp = (d: number) => Number.isFinite(temp) && setPending((p) => ({ ...p, temp: Math.min(27, Math.max(17, temp + d * 0.5)) }));

  const onOff = (on: boolean) => ({ kind: (on ? 'on' : 'default') as 'on' | 'default', fg: on ? c.onSelected : c.textSoft });
  const cl = onOff(dep.climate);
  const df = onOff(dep.defrost);
  return (
    <div className="appear" style={{ display: 'flex', flexDirection: 'column', gap: space.gap, flex: 1, minHeight: 0 }}>
      <div style={{ flex: 'none', display: 'flex', alignItems: 'center', gap: 8 }}>
        <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 20, fontWeight: 600 }}>Departure</div>
        <div className="ellipsis" style={{ fontSize: 13, color: c.label }}>
          {dep.on ? 'On' : 'Off'} · {daysLabel(days)} · {time}
          {Object.keys(pending).length
            ? ' · saving…'
            : cmd.status('schedule') === 'sent'
              ? ' · sent'
              : cmd.status('schedule') === 'failed'
                ? ' · failed to send'
                : ''}
        </div>
        </div>
        <PBtn onClick={onBack} style={{ width: 88, flex: 'none' }}>
          Close
        </PBtn>
      </div>
      <div className="scroll" style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', gap: space.gap }}>
        {/* On/off for the whole departure (concept: full-width toggle at the top) */}
        <CmdButton k="dep" cmd={cmd} kind={dep.on ? 'on' : 'default'} icon={mdiCalendarClock} onClick={() => call(dep.on ? 'switch.turn_off' : 'switch.turn_on', C.departure.enabled)} style={{ flex: 'none' }}>
          {dep.on ? 'Departure on' : 'Departure off'}
        </CmdButton>
        <Area style={{ display: 'flex', flexDirection: 'column', gap: space.gap, flex: 'none' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: space.iconText, fontSize: 13, color: c.label }}>
            <Icon path={mdiCalendarClock} />
            Days
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', gap: 6 }}>
            {[1, 2, 3, 4, 5, 6, 0].map((d) => (
              <Button key={d} inArea disabled={cmd.busy('schedule')} kind={days.includes(d) ? 'on' : 'default'} onClick={() => toggleDay(d)} label={DAY_SHORT[d]}>
                {DAY_LETTERS[d]}
              </Button>
            ))}
          </div>
        </Area>
        <Area style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: space.gap, alignItems: 'center', flex: 'none' }}>
          <Button inArea disabled={cmd.busy('schedule')} label="Earlier" onClick={() => stepTime(-1)}>
            <Icon path={mdiMinus} size={20} color={c.textSoft} />
          </Button>
          <div style={{ gridColumn: 'span 2', textAlign: 'center' }}>
            <span style={{ fontSize: 22, fontWeight: 500, lineHeight: 1.2 }}>{time}</span>
            <span className="unit">departure</span>
          </div>
          <Button inArea disabled={cmd.busy('schedule')} label="Later" onClick={() => stepTime(1)}>
            <Icon path={mdiPlus} size={20} color={c.textSoft} />
          </Button>
        </Area>
        <Area style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: space.gap, alignItems: 'center', flex: 'none' }}>
          <CmdButton k="depClimate" cmd={cmd} inArea kind={cl.kind} icon={mdiFan} onClick={() => call(dep.climate ? 'switch.turn_off' : 'switch.turn_on', C.departure.climate)} style={{ gridColumn: 'span 2' }}>
            Cabin climate
          </CmdButton>
          <CmdButton k="depDefrost" cmd={cmd} inArea kind={df.kind} icon={mdiCarDefrostFront} onClick={() => call(dep.defrost ? 'switch.turn_off' : 'switch.turn_on', C.departure.defrost)} style={{ gridColumn: 'span 2' }}>
            Defrost
          </CmdButton>
          <Button inArea disabled={cmd.busy('schedule')} label="Lower cabin temperature" onClick={() => stepTemp(-1)}>
            <Icon path={mdiMinus} size={20} color={c.textSoft} />
          </Button>
          <div style={{ gridColumn: 'span 2', textAlign: 'center' }}>
            <span style={{ fontSize: 22, fontWeight: 500, lineHeight: 1.2, color: tempColour(temp) }}>{Number.isFinite(temp) ? temp : '–'}</span>
            <span className="unit">°C cabin</span>
          </div>
          <Button inArea disabled={cmd.busy('schedule')} label="Raise cabin temperature" onClick={() => stepTemp(1)}>
            <Icon path={mdiPlus} size={20} color={c.textSoft} />
          </Button>
        </Area>
      </div>
    </div>
  );
}
