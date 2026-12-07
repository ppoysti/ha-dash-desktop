/**
 * Phone › Lights tab: every room on one scrolling page, no drilling in (decisions log → Phone).
 * Each light is a row: the bulb tile switches it; pressing anywhere else on a dimmable light and
 * dragging sideways sets the brightness (the warm fill is the level). On/off-only lights (switches)
 * toggle on a tap anywhere on the row.
 */
import { useEffect, useRef, useState } from 'react';
import { mdiLightbulbGroupOutline, mdiLightbulbOutline, mdiPower, mdiPowerPlugOutline } from '@mdi/js';
import { HaIcon, Icon } from '../ui';
import { alpha, c } from '../tokens';
import { Badge, lbl, P, PBtn, PCard } from './ui';
import { useConfig } from '../config';
import { useHass } from '../hass';
import { TRANSITION, setPower, toLight, type Light } from '../sections/Lights';

/** Phone › Lights tab: All lights off, then one card per room. */
export function PhoneLights() {
  const hass = useHass();
  const { lights: rooms, fallback_light } = useConfig();
  const allIds = rooms.flatMap((r) => r.entities.map((x) => (typeof x === 'string' ? x : x.entity)));
  const totalOn = allIds.filter((id) => hass.states[id]?.state === 'on').length;

  return (
    <>
      <button
        onClick={() => {
          if (totalOn) setPower(hass, allIds, false);
          // Already dark: quietly light the fallback light at 50 % / 2700 K (same as the wall)
          else if (fallback_light) hass.callService('light', 'turn_on', { brightness_pct: 50, color_temp_kelvin: 2700, transition: TRANSITION }, { entity_id: fallback_light });
        }}
        aria-label="Turn all lights off"
        style={{ display: 'flex', alignItems: 'center', gap: 12, background: c.card, border: `1px solid ${c.hairline}`, borderRadius: P.card, padding: '12px 16px 12px 12px', textAlign: 'left' }}
      >
        <span style={{ width: P.control, height: P.control, borderRadius: P.btn, background: totalOn ? c.warm : c.area, display: 'flex', alignItems: 'center', justifyContent: 'center', flex: 'none' }}>
          <Icon path={mdiPower} size={22} color={totalOn ? c.onSelected : c.textSoft} />
        </span>
        <span style={{ flex: 1, minWidth: 0 }}>
          <span style={{ display: 'block', fontSize: 16, fontWeight: 600 }}>All lights off</span>
          <span style={{ display: 'block', marginTop: 2, ...lbl }}>{totalOn ? `${totalOn} light${totalOn === 1 ? '' : 's'} on` : 'All lights are off'}</span>
        </span>
      </button>

      {rooms.map((r) => {
        const ls = r.entities.map((x) => toLight(hass, x));
        const on = ls.filter((l) => l.on).length;
        return (
          <PCard key={r.key} style={{ gap: 8 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 4 }}>
              {/* As big as the All on/off button next to it (44) */}
              <Badge size={44} bg={on ? alpha(c.warm, 16) : c.area}>
                <HaIcon icon={r.icon} fallback={mdiLightbulbGroupOutline} size={24} color={on ? c.warm : c.icon} />
              </Badge>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div className="ellipsis" style={{ fontSize: 17, fontWeight: 600 }}>
                  {r.name}
                </div>
                <div style={{ ...lbl, marginTop: 1 }}>{on ? `${on} of ${ls.length} on` : 'All off'}</div>
              </div>
              <PBtn
                onClick={() => setPower(hass, ls.map((l) => l.entity), on === 0)}
                label={`${on ? 'Turn off' : 'Turn on'} all lights in ${r.name}`}
                style={{ height: 44, padding: '0 16px', fontSize: 14, flex: 'none', color: c.textSoft }}
              >
                {on ? 'All off' : 'All on'}
              </PBtn>
            </div>
            {ls.map((l) => (
              <LightRow key={l.entity} light={l} />
            ))}
          </PCard>
        );
      })}
    </>
  );
}

/**
 * One light. Brightness follows the finger only after a clear sideways move (8 px), so a vertical
 * scroll that starts on a row doesn't change anything: `touch-action: pan-y` lets the browser take
 * vertical drags, and it then cancels our pointer (pointercancel → nothing sent). A plain tap sets
 * the brightness to where you tapped.
 *
 * Smoothness (1 Dec): the fill follows the finger exactly (not rounded to whole %). While
 * dragging, a new value goes out as soon as the previous call has finished (at most every 150 ms),
 * each with a short fade as long as the gap, so the light glides between steps instead of
 * jumping. The final value is sent with the normal fade. After letting go the fill keeps the
 * dragged value until HA reports a brightness close to it (or 3 s pass), so late state updates
 * from the drag don't make it jump back.
 */
/** Quick brightness levels under each dimmable light in the wall's room panel. */
export const PRESET_LEVELS = [25, 50, 75, 100];

/** `tall`: fill the height it's given (an on/off light next to a light that has presets). */
export function LightRow({ light, tall }: { light: Light; tall?: boolean }) {
  const hass = useHass();
  const dimmable = light.pct !== null;
  // Dragged position in % (fractional, for the fill); null when not dragging / settled
  const [drag, setDrag] = useState<number | null>(null);
  const start = useRef<{ x: number; moved: boolean } | null>(null);
  const inFlight = useRef(false);
  const lastSent = useRef(0);
  const queued = useRef<number | null>(null);
  // After release: the value let go on. Shown as long as HA's brightness stays within 3 % of it, so the
  // bar doesn't wiggle while the light fades and reports values a point or two either side.
  const [hold, setHold] = useState<number | null>(null);
  const reached = useRef(false);
  const haPct = light.on ? (light.pct ?? 100) : 0;
  const pct = drag !== null ? Math.round(drag) : hold !== null ? hold : haPct;

  useEffect(() => {
    if (hold === null) return;
    const near = light.on && light.pct !== null && Math.abs(light.pct - hold) <= 3;
    if (near) reached.current = true;
    else if (reached.current) setHold(null); // changed elsewhere after it got there: show HA again
    // Never got there (failed / limited light): give up after 5 s
    const t = setTimeout(() => !reached.current && setHold(null), 5000);
    return () => clearTimeout(t);
  }, [hold, light.pct, light.on]);

  const fromX = (e: React.PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return Math.max(1, Math.min(100, ((e.clientX - r.left) / r.width) * 100));
  };
  const send = (v: number, transition: number) => {
    inFlight.current = true;
    lastSent.current = Date.now();
    hass
      .callService('light', 'turn_on', { brightness_pct: Math.round(v), transition }, { entity_id: light.entity })
      .catch(() => undefined)
      .finally(() => {
        inFlight.current = false;
        // A newer position arrived meanwhile: send it now (only while still dragging)
        const q = queued.current;
        queued.current = null;
        if (q !== null && start.current) pump(q);
      });
  };
  /** While dragging: send now if the line is free and 150 ms have passed, otherwise keep the latest value. */
  const pump = (v: number) => {
    const gap = Date.now() - lastSent.current;
    if (inFlight.current || gap < 150) {
      queued.current = v;
      if (!inFlight.current) setTimeout(() => queued.current !== null && start.current && !inFlight.current && pump(queued.current), 150 - gap);
      return;
    }
    queued.current = null;
    send(v, 0.2);
  };

  const onDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dimmable) return;
    start.current = { x: e.clientX, moved: false };
  };
  const onMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const s = start.current;
    if (!s) return;
    if (!s.moved) {
      if (Math.abs(e.clientX - s.x) < 8) return;
      s.moved = true;
      e.currentTarget.setPointerCapture(e.pointerId);
    }
    const v = fromX(e);
    setDrag(v);
    pump(v);
  };
  const onUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dimmable) {
      setPower(hass, [light.entity], !light.on);
      return;
    }
    if (!start.current) return;
    start.current = null;
    queued.current = null;
    const v = Math.round(fromX(e));
    reached.current = false;
    setHold(v);
    setDrag(null);
    send(v, TRANSITION);
  };
  const onCancel = () => {
    start.current = null;
    setDrag(null);
  };

  const fallback = light.entity.startsWith('switch.') ? mdiPowerPlugOutline : mdiLightbulbOutline;
  const on = drag !== null || hold !== null || light.on;
  const value = !on ? 'Off' : dimmable ? `${pct} %` : 'On';

  return (
    <div
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={onUp}
      onPointerCancel={onCancel}
      role={dimmable ? 'slider' : 'button'}
      aria-label={dimmable ? `${light.name} brightness` : `${light.on ? 'Turn off' : 'Turn on'} ${light.name}`}
      aria-valuemin={dimmable ? 0 : undefined}
      aria-valuemax={dimmable ? 100 : undefined}
      aria-valuenow={dimmable ? pct : undefined}
      style={{
        position: 'relative',
        height: tall ? undefined : 56,
        minHeight: 56,
        flex: tall ? 1 : undefined,
        borderRadius: P.surface,
        background: c.area,
        overflow: 'hidden',
        display: 'flex',
        alignItems: 'center',
        gap: 12,
        padding: '0 14px 0 8px',
        touchAction: 'pan-y',
        cursor: dimmable ? 'ew-resize' : 'pointer',
      }}
    >
      <div
        style={{
          position: 'absolute',
          left: 0,
          top: 0,
          bottom: 0,
          width: on ? `${dimmable ? (drag ?? pct) : 100}%` : 0,
          background: alpha(c.warm, 20),
          transition: drag === null ? 'width 150ms ease-out' : 'none',
          pointerEvents: 'none',
        }}
      />
      <button
        // The bulb tile is its own control: it must not start a brightness drag
        onPointerDown={(e) => e.stopPropagation()}
        onPointerUp={(e) => e.stopPropagation()}
        onClick={() => setPower(hass, [light.entity], !light.on)}
        aria-label={`${light.on ? 'Turn off' : 'Turn on'} ${light.name}`}
        style={{ position: 'relative', width: 40, height: 40, borderRadius: 12, background: light.on ? c.warm : c.controlInArea, display: 'flex', alignItems: 'center', justifyContent: 'center', flex: 'none' }}
      >
        <HaIcon icon={light.icon} fallback={fallback} size={20} color={light.on ? c.onSelected : c.textSoft} />
      </button>
      <span className="ellipsis" style={{ position: 'relative', flex: 1, minWidth: 0, fontSize: 15, fontWeight: 500 }}>
        {light.name}
      </span>
      <span style={{ position: 'relative', fontSize: 15, fontWeight: 500, color: on ? c.textSoft : c.label, fontVariantNumeric: 'tabular-nums' }}>{value}</span>
    </div>
  );
}
