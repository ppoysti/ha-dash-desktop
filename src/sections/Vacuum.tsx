/**
 * Vacuum logic shared by the wall and phone vacuum cards (phone/PhoneVacuum.tsx): useVacuumView()
 * — status, picked rooms, the cleaning mode and the actions. A run started here goes through
 * script.vacuum_clean_rooms; the HA automation vacuum_track_rooms records which rooms are done in
 * input_text.vacuum_run ("order|done"), which this reads.
 */
import { useEffect, useState } from 'react';
import { c, type Level } from '../tokens';
import { E } from '../entities';
import { useCall, useHass, useNumber, useStateValue } from '../hass';
import { useConfig, type VacuumRoomConfig } from '../config';

const V = E.vacuum;
type VState = 'ready' | 'cleaning' | 'paused' | 'error' | 'returning';

const humanize = (s: string) => s.replace(/_/g, ' ').replace(/^\w/, (m) => m.toUpperCase());

/** Vacuum status + alerts, shared with the tab dot. */
export function useVacuumStatus() {
  const hass = useHass();
  const partHours = useConfig().alerts.vacuum_part_hours;
  const st = hass.states[V.entity]?.state;
  const state: VState =
    st === 'cleaning' ? 'cleaning' : st === 'paused' ? 'paused' : st === 'error' ? 'error' : st === 'returning' ? 'returning' : 'ready';
  const alerts: { level: Exclude<Level, 'ok'>; text: string }[] = [];
  const err = hass.states[V.error]?.state;
  if (state === 'error' || (err && err !== 'none' && err !== 'unknown' && err !== 'unavailable'))
    alerts.push({ level: 'alert', text: err && err !== 'none' ? `${humanize(err)} · clear it, then Resume` : 'The vacuum stopped' });
  const dock = hass.states[V.dockError]?.state;
  if (dock && dock !== 'ok' && dock !== 'unknown' && dock !== 'unavailable') alerts.push({ level: 'warn', text: `Dock: ${humanize(dock)}` });
  // These binary sensors are device_class "problem": on = something to fix
  if (hass.states[V.waterShortage]?.state === 'on' || hass.states[V.cleanWaterBox]?.state === 'on')
    alerts.push({ level: 'warn', text: 'Clean water tank empty · refill it' });
  if (hass.states[V.dirtyWaterBox]?.state === 'on') alerts.push({ level: 'warn', text: 'Dirty water tank full · empty it' });
  for (const part of V.consumables) {
    const h = Number(hass.states[part.id]?.state);
    if (Number.isFinite(h) && h < partHours) alerts.push({ level: h <= 0 ? 'alert' : 'warn', text: `${part.name}: ${h <= 0 ? 'replace now' : 'replace soon'}` });
  }
  const dot = state === 'error' || alerts.some((a) => a.level === 'alert') ? c.red : alerts.length ? c.amber : state !== 'ready' ? c.text : undefined;
  return { state, alerts, dot };
}

/** Run stored by the HA script/automation: "order|done" in input_text.vacuum_run. */
function useRun() {
  const s = useStateValue(V.run);
  if (!s || !s.includes('|')) return undefined;
  const [o, d] = s.split('|');
  return { order: o.split(',').filter(Boolean), done: d.split(',').filter(Boolean) };
}

/** How a room looks for the current state: picked/unpicked while idle, or its part in a run. */
export type RoomKind = 'picked' | 'unpicked' | 'current' | 'done' | 'next' | 'out';

/**
 * Everything the vacuum views share: room selection, the run, status texts and actions.
 * The wall draws it as a floor plan (Vacuum below), the phone as room tiles (src/phone/PhoneVacuum).
 */
export function useVacuumView(resetKey: number) {
  const call = useCall();
  const { vacuum } = useConfig();
  const rooms = vacuum.rooms;
  const all = () => Object.fromEntries(rooms.map((r) => [r.area, true]));
  const [sel, setSel] = useState<Record<string, boolean>>(all);
  const [order, setOrder] = useState<string[]>(() => rooms.map((r) => r.area));
  const modeEntity = useStateValue(V.mode);
  const [mode, setMode] = useState<'vacuum' | 'vac_and_mop'>(modeEntity === 'vacuum' ? 'vacuum' : 'vac_and_mop');
  const { state, alerts } = useVacuumStatus();
  const run = useRun();
  const battery = useNumber(V.battery);
  const curSensor = useStateValue(V.currentRoom);
  const cleanMin = useNumber(V.time);
  const area = useNumber(V.area);
  const idle = state === 'ready';

  // Default and after auto-return / after a run: all rooms selected (not remembered)
  useEffect(() => {
    setSel(all());
    setOrder(rooms.map((r) => r.area));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resetKey, idle]);

  const toggle = (a: string) => {
    if (!idle) return;
    const on = !sel[a];
    setSel({ ...sel, [a]: on });
    // Newly selected rooms go to the end. The order is passed on to HA, but the Qrevo S picks its
    // own route anyway (seen 30 Nov), so this only decides the order of the list, not the cleaning.
    setOrder((o) => (on ? [...o.filter((x) => x !== a), a] : o));
  };
  const chosen = order.filter((a) => sel[a]);
  const n = chosen.length;

  // The room sensor still names the dock's room for the first minutes of a run, and the robot
  // drives through rooms that aren't in the run. During a dashboard run, only a room that is part
  // of the run counts as "current"; anything else is shown as being on the way.
  const sensed = rooms.find((r) => r.sensor === curSensor);
  const running = state === 'cleaning' || state === 'paused' || state === 'error';
  const current = running && run && sensed && !run.order.includes(sensed.area) ? undefined : sensed;
  const roomName = current?.name;
  const onTheWay = running && !!run && !current;

  /** A room's part in the current state, plus the line shown under its name. */
  const roomKind = (r: VacuumRoomConfig): { kind: RoomKind; sub: string } => {
    const isCur = current?.area === r.area;
    if (state === 'cleaning' || state === 'paused') {
      const word = state === 'cleaning' ? 'Cleaning' : 'Paused';
      if (run) {
        if (isCur) return { kind: 'current', sub: word };
        if (run.done.includes(r.area)) return { kind: 'done', sub: 'Done' };
        if (run.order.includes(r.area)) return { kind: 'next', sub: 'Next' };
        return { kind: 'out', sub: '' };
      }
      return isCur ? { kind: 'current', sub: word } : { kind: 'next', sub: '' }; // started elsewhere: only the current room is known
    }
    if (state === 'error') return isCur ? { kind: 'current', sub: 'Stopped here' } : { kind: 'out', sub: '' };
    if (state === 'returning') return { kind: 'next', sub: '' };
    return { kind: sel[r.area] ? 'picked' : 'unpicked', sub: '' };
  };

  const meta: { t: string; color: string }[] = [{ t: `Battery ${battery === undefined ? '–' : Math.round(battery)} %`, color: c.label }];
  if (state === 'ready') meta.push({ t: 'Docked', color: c.textSoft });
  if (state === 'cleaning') meta.push({ t: roomName ? `In ${roomName}` : onTheWay ? (run!.done.length ? 'Moving to the next room' : 'Heading to the first room') : 'Cleaning', color: c.textSoft });
  if (state === 'paused') meta.push({ t: roomName ? `Paused in ${roomName}` : 'Paused', color: c.textSoft });
  if (state === 'error') meta.push({ t: roomName ? `Stopped in ${roomName}` : 'Stopped', color: c.textSoft });
  if (state === 'returning') meta.push({ t: 'Heading to the dock', color: c.textSoft });
  if ((state === 'cleaning' || state === 'paused') && cleanMin !== undefined)
    meta.push({ t: `${Math.round(cleanMin)} min · ${Math.round(area ?? 0)} m²`, color: c.label });

  const word = { ready: 'Ready', cleaning: 'Cleaning', paused: 'Paused', error: 'Error', returning: 'Returning' }[state];
  const wordColour = state === 'ready' ? c.green : state === 'error' ? c.red : c.text;
  const hint =
    state === 'ready'
      ? 'Tap rooms to choose what to clean'
      : state === 'error'
        ? 'The vacuum stopped'
        : state === 'returning'
          ? 'Returning to the dock'
          : run && run.order.length
            ? `Room ${Math.min(run.done.length + 1, run.order.length)} of ${run.order.length}` // counts finished rooms, not route order
            : 'Cleaning';

  const resume = () => call('vacuum.start', V.entity);
  const dock = () => call('vacuum.return_to_base', V.entity);

  const actions = {
    clean: () => call('script.vacuum_clean_rooms', undefined, { areas: chosen, mode }),
    pause: () => call('vacuum.pause', V.entity),
    resume,
    dock,
    stop: () => call('vacuum.stop', V.entity),
  };
  return { rooms, sel, toggle, chosen, n, state, alerts, idle, roomKind, meta, word, wordColour, hint, mode, setMode, actions };
}

