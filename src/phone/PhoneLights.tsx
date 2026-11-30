/**
 * Phone › Lights tab: every room on one scrolling page, no drilling in (decisions log → Phone).
 * Each light is a row: the bulb tile switches it; pressing anywhere else on a dimmable light and
 * dragging sideways sets the brightness (the warm fill is the level). On/off-only lights (switches)
 * toggle on a tap anywhere on the row.
 */
import { useRef, useState } from 'react';
import { mdiLightbulbGroupOutline, mdiLightbulbOutline, mdiPower, mdiPowerPlugOutline } from '@mdi/js';
import { Card, HaIcon, Icon } from '../ui';
import { alpha, c, space } from '../tokens';
import { useConfig } from '../config';
import { useHass } from '../hass';
import { TRANSITION, setPower, toLight, type Light } from '../sections/Lights';

export function PhoneLights() {
  const hass = useHass();
  const { lights: rooms, fallback_light } = useConfig();
  const allIds = rooms.flatMap((r) => r.entities.map((x) => (typeof x === 'string' ? x : x.entity)));
  const totalOn = allIds.filter((id) => hass.states[id]?.state === 'on').length;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: space.gap }}>
      <button
        onClick={() => {
          if (totalOn) setPower(hass, allIds, false);
          // Already dark: quietly light the fallback light at 50 % / 2700 K (same as the wall)
          else if (fallback_light) hass.callService('light', 'turn_on', { brightness_pct: 50, color_temp_kelvin: 2700, transition: TRANSITION }, { entity_id: fallback_light });
        }}
        aria-label="Turn all lights off"
        style={{ display: 'flex', alignItems: 'center', gap: 12, background: c.card, border: `1px solid ${c.hairline}`, borderRadius: 20, padding: space.gap, textAlign: 'left' }}
      >
        <span style={{ width: 44, height: 44, borderRadius: 12, background: totalOn ? c.warm : c.controlInArea, display: 'flex', alignItems: 'center', justifyContent: 'center', flex: 'none' }}>
          <Icon path={mdiPower} size={22} color={totalOn ? c.onSelected : c.textSoft} />
        </span>
        <span style={{ flex: 1, minWidth: 0 }}>
          <span style={{ display: 'block', fontSize: 16, fontWeight: 700 }}>All lights off</span>
          <span style={{ display: 'block', marginTop: 2, fontSize: 13, color: c.label }}>{totalOn ? `${totalOn} light${totalOn === 1 ? '' : 's'} on` : 'All lights are off'}</span>
        </span>
      </button>

      {rooms.map((r) => {
        const ls = r.entities.map((x) => toLight(hass, x));
        const on = ls.filter((l) => l.on).length;
        return (
          <Card key={r.key}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, paddingLeft: 4 }}>
              <HaIcon icon={r.icon} fallback={mdiLightbulbGroupOutline} color={c.icon} />
              <div style={{ flex: 1, minWidth: 0, display: 'flex', alignItems: 'baseline', gap: 8 }}>
                <span className="ellipsis" style={{ fontSize: 16, fontWeight: 600 }}>
                  {r.name}
                </span>
                <span style={{ fontSize: 13, color: c.label, whiteSpace: 'nowrap' }}>{on ? `${on} of ${ls.length} on` : 'Off'}</span>
              </div>
              <button
                onClick={() => setPower(hass, ls.map((l) => l.entity), on === 0)}
                aria-label={`${on ? 'Turn off' : 'Turn on'} all lights in ${r.name}`}
                style={{ height: 36, padding: '0 12px', borderRadius: 10, background: on ? c.warm : c.control, color: on ? c.onSelected : c.textSoft, fontSize: 13, fontWeight: 500, flex: 'none' }}
              >
                {on ? 'All off' : 'All on'}
              </button>
            </div>
            {ls.map((l) => (
              <LightRow key={l.entity} light={l} />
            ))}
          </Card>
        );
      })}
    </div>
  );
}

/**
 * One light. Brightness follows the finger only after a clear sideways move (8 px), so a vertical
 * scroll that starts on a row doesn't change anything: `touch-action: pan-y` lets the browser take
 * vertical drags, and it then cancels our pointer (pointercancel → nothing sent). A plain tap sets
 * the brightness to where you tapped. While dragging, at most one update every ~300 ms is sent,
 * and the final value with a fade — the same rule as the wall's brightness bar.
 */
function LightRow({ light }: { light: Light }) {
  const hass = useHass();
  const dimmable = light.pct !== null;
  const [drag, setDrag] = useState<number | null>(null);
  const start = useRef<{ x: number; moved: boolean } | null>(null);
  const lastSent = useRef(0);
  const pct = drag ?? (light.on ? (light.pct ?? 100) : 0);

  const fromX = (e: React.PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return Math.max(1, Math.min(100, Math.round(((e.clientX - r.left) / r.width) * 100)));
  };
  const send = (v: number, final: boolean) =>
    hass.callService('light', 'turn_on', final ? { brightness_pct: v, transition: TRANSITION } : { brightness_pct: v }, { entity_id: light.entity });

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
    const now = Date.now();
    if (now - lastSent.current > 300) {
      lastSent.current = now;
      send(v, false);
    }
  };
  const onUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dimmable) {
      setPower(hass, [light.entity], !light.on);
      return;
    }
    if (!start.current) return;
    start.current = null;
    const v = fromX(e);
    setDrag(v);
    send(v, true);
    // Keep showing the new value until HA reports the light's state
    setTimeout(() => setDrag(null), 1200);
  };
  const onCancel = () => {
    start.current = null;
    setDrag(null);
  };

  const fallback = light.entity.startsWith('switch.') ? mdiPowerPlugOutline : mdiLightbulbOutline;
  const on = drag !== null || light.on;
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
        height: 52,
        borderRadius: 12,
        background: c.area,
        overflow: 'hidden',
        display: 'flex',
        alignItems: 'center',
        gap: 12,
        padding: '0 12px 0 6px',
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
          width: on ? `${dimmable ? pct : 100}%` : 0,
          background: alpha(c.warm, 14),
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
        style={{ position: 'relative', width: 40, height: 40, borderRadius: 10, background: light.on ? c.warm : c.controlInArea, display: 'flex', alignItems: 'center', justifyContent: 'center', flex: 'none' }}
      >
        <HaIcon icon={light.icon} fallback={fallback} size={20} color={light.on ? c.onSelected : c.textSoft} />
      </button>
      <span className="ellipsis" style={{ position: 'relative', flex: 1, minWidth: 0, fontSize: 15, fontWeight: 500 }}>
        {light.name}
      </span>
      <span style={{ position: 'relative', fontSize: 15, fontWeight: 500, color: on ? c.textSoft : c.label }}>{value}</span>
    </div>
  );
}
