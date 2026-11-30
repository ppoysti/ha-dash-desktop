/**
 * Vacuum tab (right panel): status, a floor plan to pick rooms on, the cleaning mode and actions.
 * A run started here goes through script.vacuum_clean_rooms; the HA automation vacuum_track_rooms
 * records which rooms are done in input_text.vacuum_run ("order|done"), which this view reads.
 */
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { mdiHomeImportOutline, mdiPause, mdiPlay, mdiRobotVacuum, mdiStop } from '@mdi/js';
import { Area, Button, Icon, Strip } from '../ui';
import { c, identity, space, type Level } from '../tokens';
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

/** Font size in viewBox units that renders at `px` on screen. */
function useSvgScale(viewBoxWidth: number) {
  const ref = useRef<SVGSVGElement>(null);
  const [scale, setScale] = useState(0.27);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      const r = el.getBoundingClientRect();
      const vb = el.viewBox.baseVal;
      // preserveAspectRatio "meet": the smaller ratio wins
      if (r.width && vb.width) setScale(Math.min(r.width / vb.width, r.height / vb.height));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [viewBoxWidth]);
  return { ref, scale };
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

export function Vacuum({ resetKey }: { resetKey: number }) {
  const { vacuum } = useConfig();
  const { rooms, sel, toggle, n, state, alerts, idle, roomKind, meta, word, wordColour, hint, mode, setMode, actions } = useVacuumView(resetKey);
  const vb = vacuum.viewBox.split(/[ ,]+/).map(Number);
  const { ref, scale } = useSvgScale(vb[2]);

  /** How one room is drawn on the map: fill colour, opacity, text colour and the line under its name. */
  const look = (r: VacuumRoomConfig) => {
    const { kind, sub } = roomKind(r);
    const col = identity[r.color];
    if (kind === 'done') return { fill: c.control, op: 1, fg: c.icon, sub };
    if (kind === 'out') return { fill: c.dim, op: 1, fg: c.disabled, sub };
    if (kind === 'picked' || kind === 'current') return { fill: col, op: 1, fg: c.onSelected, sub };
    return { fill: col, op: 0.35, fg: c.textSoft, sub }; // unpicked, next
  };

  const act = (name: string, icon: string, onClick: () => void, primary = false, span = false) => (
    <Button key={name} kind={primary ? 'primary' : 'default'} onClick={onClick} style={span ? { gridColumn: '1 / -1' } : undefined}>
      <Icon path={icon} size={20} color={primary ? c.onSelected : c.textSoft} />
      {name}
    </Button>
  );
  const { resume, dock } = actions;

  return (
    <div className="appear" style={{ display: 'flex', flexDirection: 'column', gap: space.gap, flex: 1, minHeight: 0 }}>
      <Area style={{ display: 'flex', flexDirection: 'column', gap: space.gap, flex: 'none' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: space.iconText, fontSize: 13, color: c.label }}>
              <Icon path={mdiRobotVacuum} />
              Status
            </div>
            <div style={{ marginTop: 2, fontSize: 32, fontWeight: 600, letterSpacing: -1, lineHeight: 1.1, color: wordColour }}>{word}</div>
          </div>
          <div style={{ textAlign: 'right', display: 'flex', flexDirection: 'column', gap: 2, fontSize: 13 }}>
            {meta.map((m) => (
              <div key={m.t} style={{ color: m.color }}>
                {m.t}
              </div>
            ))}
          </div>
        </div>
        {alerts.map((a) => (
          <Strip key={a.text} level={a.level}>
            {a.text}
          </Strip>
        ))}
      </Area>

      <Area style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', gap: 4 }}>
        <div style={{ fontSize: 13, color: c.label, flex: 'none' }}>{hint}</div>
        <svg ref={ref} viewBox={vacuum.viewBox} preserveAspectRatio="xMidYMid meet" aria-label="Map" style={{ flex: '1 1 0', minHeight: 0, height: 0, width: '100%', display: 'block' }}>
          {rooms.map((r) => {
            const l = look(r);
            const [x, y] = r.label;
            return (
              <g key={r.area} onClick={() => toggle(r.area)} style={{ cursor: idle ? 'pointer' : 'default' }} role="button" aria-pressed={!!sel[r.area]} aria-label={r.name}>
                <polygon
                  points={r.points}
                  fill={l.fill}
                  fillOpacity={l.op}
                  stroke={c.area}
                  strokeWidth={10}
                  strokeLinejoin="round"
                  style={{ transition: 'fill 150ms ease-out, fill-opacity 150ms ease-out' }}
                />
                {/* Names are drawn inside the SVG so they stay on their rooms at any size */}
                <text
                  x={x}
                  y={l.sub ? y - 2 / scale : y + (5 / scale)}
                  textAnchor="middle"
                  fontSize={15 / scale}
                  fontWeight={600}
                  fill={l.fg}
                  style={{ pointerEvents: 'none', transition: 'fill 150ms ease-out' }}
                >
                  {r.name}
                </text>
                {l.sub && (
                  <text x={x} y={y + 15 / scale} textAnchor="middle" fontSize={13 / scale} fill={l.fg} style={{ pointerEvents: 'none' }}>
                    {l.sub}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </Area>

      <div
        role="tablist"
        aria-label="Cleaning mode"
        style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 4, background: c.canvas, borderRadius: 14, padding: 4, flex: 'none', opacity: idle ? 1 : 0.4, pointerEvents: idle ? 'auto' : 'none' }}
      >
        {(
          [
            ['vacuum', 'Vacuum'],
            ['vac_and_mop', 'Vacuum & mop'],
          ] as const
        ).map(([id, name]) => (
          <button
            key={id}
            role="tab"
            aria-selected={mode === id}
            onClick={() => setMode(id)}
            style={{ height: 36, borderRadius: 10, background: mode === id ? c.control : 'transparent', color: mode === id ? c.text : c.icon, fontSize: 15, fontWeight: 500 }}
          >
            {name}
          </button>
        ))}
      </div>

      {idle ? (
        <Button kind="primary" disabled={!n} onClick={actions.clean} style={{ flex: 'none', gap: 4 }}>
          <Icon path={mdiPlay} size={20} color={n ? c.onSelected : c.disabled} />
          {n === rooms.length ? 'Clean all rooms' : n ? `Clean ${n} room${n === 1 ? '' : 's'}` : 'Select rooms to clean'}
        </Button>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: space.gap, flex: 'none' }}>
          {state === 'cleaning' && [act('Pause', mdiPause, actions.pause), act('Dock', mdiHomeImportOutline, dock)]}
          {(state === 'paused' || state === 'error') && [act('Resume', mdiPlay, resume, true), act('Dock', mdiHomeImportOutline, dock)]}
          {state === 'returning' && act('Stop', mdiStop, actions.stop, false, true)}
        </div>
      )}
    </div>
  );
}
