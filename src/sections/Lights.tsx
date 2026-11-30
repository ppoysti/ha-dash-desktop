/**
 * Lights section (bottom): Home tab with a tile per room, a tab per room with a tile per light,
 * and the brightness detail view. Rooms, names and icons come from the card YAML (`lights:`).
 */
import { useEffect, useRef, useState } from 'react';
import { mdiChevronLeft, mdiChevronRight, mdiHomeOutline, mdiLightbulbGroupOutline, mdiLightbulbOutline, mdiPower, mdiPowerPlugOutline } from '@mdi/js';
import { Card, Dot, HaIcon, Icon } from '../ui';
import { alpha, c, space } from '../tokens';
import { useConfig, type LightConfig, type LightRoomConfig } from '../config';
import { useHass, type Hass, type HassEntity } from '../hass';

export const TRANSITION = 0.4; // seconds; lights that can't fade just switch

export interface Light {
  entity: string;
  name: string;
  icon?: string;
  e?: HassEntity;
  on: boolean;
  /** Brightness 1–100, or null for on/off-only (switches, onoff lights). */
  pct: number | null;
}

/**
 * Read one configured light. A light counts as dimmable unless it only supports "onoff";
 * switches (e.g. a grow light on a plug) are always on/off-only.
 */
export function toLight(hass: Hass, cfg: string | LightConfig): Light {
  const lc = typeof cfg === 'string' ? { entity: cfg } : cfg;
  const e = hass.states[lc.entity];
  const modes: string[] = e?.attributes.supported_color_modes ?? [];
  const dimmable = lc.entity.startsWith('light.') && (modes.length === 0 || modes.some((m) => m !== 'onoff'));
  const on = e?.state === 'on';
  return {
    entity: lc.entity,
    name: lc.name ?? e?.attributes.friendly_name ?? lc.entity,
    icon: lc.icon ?? e?.attributes.icon,
    e,
    on,
    pct: dimmable ? (on ? Math.max(1, Math.round(((e?.attributes.brightness ?? 255) / 255) * 100)) : 0) : null,
  };
}

/** Turn a set of lights/switches on or off (lights fade with the shared transition). */
export function setPower(hass: Hass, ids: string[], on: boolean) {
  const lights = ids.filter((i) => i.startsWith('light.'));
  const others = ids.filter((i) => !i.startsWith('light.'));
  const svc = on ? 'turn_on' : 'turn_off';
  if (lights.length) hass.callService('light', svc, { transition: TRANSITION }, { entity_id: lights });
  // Switches and other on/off entities have no transition: homeassistant.turn_on/off handles any domain
  if (others.length) hass.callService('homeassistant', svc, {}, { entity_id: others });
}

const lampColours = (on: boolean) => ({ bg: on ? c.warm : c.controlInArea, fg: on ? c.onSelected : c.icon });

export function Lights({ resetKey }: { resetKey: number }) {
  const hass = useHass();
  const { lights: rooms, fallback_light } = useConfig();
  const [tab, setTab] = useState<string>('home');
  const [detail, setDetail] = useState<string | null>(null);

  // Auto-return / external reset → Home, detail closed
  useEffect(() => {
    setTab('home');
    setDetail(null);
  }, [resetKey]);

  const roomLights = (r: LightRoomConfig) => r.entities.map((x) => toLight(hass, x));
  const allIds = rooms.flatMap((r) => r.entities.map((x) => (typeof x === 'string' ? x : x.entity)));
  const totalOn = allIds.filter((id) => hass.states[id]?.state === 'on').length;
  const cur = rooms.find((r) => r.key === tab);

  const pick = (key: string) => {
    setTab(tab === key ? 'home' : key); // re-tap returns to Home
    setDetail(null);
  };

  const tabs = [{ key: 'home', name: 'Home', icon: undefined as string | undefined, fallback: mdiHomeOutline, on: false }].concat(
    rooms.map((r) => ({ key: r.key, name: r.name, icon: r.icon, fallback: mdiLightbulbGroupOutline, on: roomLights(r).some((l) => l.on) })),
  );

  return (
    <Card style={{ minHeight: 0 }}>
      <div role="tablist" style={{ display: 'grid', gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))`, gap: 4, background: c.canvas, borderRadius: 14, padding: 4, flex: 'none' }}>
        {tabs.map((t) => {
          const active = tab === t.key;
          const fg = active ? c.text : c.icon;
          return (
            <button
              key={t.key}
              role="tab"
              aria-selected={active}
              onClick={() => pick(t.key)}
              style={{ height: 40, borderRadius: 10, background: active ? c.control : 'transparent', color: fg, fontSize: 15, fontWeight: 500, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 7, minWidth: 0 }}
            >
              <HaIcon icon={t.icon} fallback={t.fallback} color={fg} />
              <span className="ellipsis">{t.name}</span>
              {t.on && <Dot color={c.text} />}
            </button>
          );
        })}
      </div>

      {tab === 'home' && (
        <div className="appear" style={{ display: 'flex', gap: space.gap, flex: 1, minHeight: 0 }}>
          <TileGrid>
            {rooms.map((r) => {
              const ls = roomLights(r);
              const on = ls.filter((l) => l.on).length;
              return (
                <Tile
                  key={r.key}
                  name={r.name}
                  sub={on ? `${on} of ${ls.length} on` : 'Off'}
                  icon={<HaIcon icon={r.icon} fallback={mdiLightbulbGroupOutline} size={22} color={lampColours(on > 0).fg} />}
                  on={on > 0}
                  chevron
                  onToggle={() => setPower(hass, ls.map((l) => l.entity), on === 0)}
                  toggleLabel={`${on ? 'Turn off' : 'Turn on'} ${r.name}`}
                  onOpen={() => pick(r.key)}
                  openLabel={`Open ${r.name}`}
                />
              );
            })}
          </TileGrid>
          <SideButton
            label="All lights off"
            sub={totalOn ? `${totalOn} light${totalOn === 1 ? '' : 's'} on` : 'All lights are off'}
            on={totalOn > 0}
            onClick={() => {
              if (totalOn) setPower(hass, allIds, false);
              // Already dark: quietly light the hallway at 50 % / 2700 K
              else hass.callService('light', 'turn_on', { brightness_pct: 50, color_temp_kelvin: 2700, transition: TRANSITION }, { entity_id: fallback_light });
            }}
            aria="Turn all lights off"
          />
        </div>
      )}

      {cur && !detail && (
        <RoomGrid key={cur.key} lights={roomLights(cur)} onDetail={setDetail} roomName={cur.name} />
      )}

      {cur && detail && (() => {
        const l = roomLights(cur).find((x) => x.entity === detail);
        return l ? <Detail key={l.entity} light={l} onBack={() => setDetail(null)} /> : null;
      })()}
    </Card>
  );
}

function RoomGrid({ lights, onDetail, roomName }: { lights: Light[]; onDetail: (id: string) => void; roomName: string }) {
  const hass = useHass();
  const on = lights.filter((l) => l.on).length;
  return (
    <div className="appear" style={{ display: 'flex', gap: space.gap, flex: 1, minHeight: 0 }}>
      <TileGrid>
        {lights.map((l) => {
          const fallback = l.entity.startsWith('switch.') ? mdiPowerPlugOutline : mdiLightbulbOutline;
          const toggle = () => setPower(hass, [l.entity], !l.on);
          return (
            <Tile
              key={l.entity}
              name={l.name}
              sub={l.on ? (l.pct === null ? 'On' : `${l.pct} %`) : 'Off'}
              icon={<HaIcon icon={l.icon} fallback={fallback} size={22} color={lampColours(l.on).fg} />}
              on={l.on}
              fill={l.on ? (l.pct ?? 100) : 0}
              chevron={l.pct !== null}
              onToggle={toggle}
              toggleLabel={`${l.on ? 'Turn off' : 'Turn on'} ${l.name}`}
              // On/off-only lights toggle anywhere on the tile; dimmable ones open the detail view
              onOpen={l.pct === null ? toggle : () => onDetail(l.entity)}
              openLabel={l.pct === null ? `${l.on ? 'Turn off' : 'Turn on'} ${l.name}` : `Open ${l.name}`}
            />
          );
        })}
      </TileGrid>
      <SideButton
        label={on ? 'All off' : 'All on'}
        sub={`${on} of ${lights.length} on`}
        on={on > 0}
        onClick={() => setPower(hass, lights.map((l) => l.entity), on === 0)}
        aria={`${roomName}: all lights ${on ? 'off' : 'on'}`}
      />
    </div>
  );
}

function TileGrid({ children }: { children: React.ReactNode }) {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, minmax(0, 1fr))', gridTemplateRows: 'minmax(0, 1fr)', gap: space.gap, flex: 1, minWidth: 0, minHeight: 0 }}>
      {children}
    </div>
  );
}

function Tile(p: {
  name: string;
  sub: string;
  icon: React.ReactNode;
  on: boolean;
  fill?: number;
  chevron?: boolean;
  onToggle: () => void;
  toggleLabel: string;
  onOpen: () => void;
  openLabel: string;
}) {
  const { bg } = lampColours(p.on);
  return (
    <div style={{ position: 'relative', overflow: 'hidden', borderRadius: 12, background: c.control, minWidth: 0, minHeight: 0 }}>
      {p.fill !== undefined && (
        <span style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: `${p.fill}%`, background: alpha(c.warm, 14), pointerEvents: 'none', transition: 'height 150ms ease-out' }} />
      )}
      <button
        onClick={p.onOpen}
        aria-label={p.openLabel}
        style={{ position: 'absolute', inset: 0, background: 'transparent', display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', alignItems: 'flex-start', padding: 10, textAlign: 'left' }}
      >
        <span className="clamp2" style={{ fontSize: 15, fontWeight: 500, lineHeight: 1.25 }}>
          {p.name}
        </span>
        <span style={{ display: 'block', fontSize: 13, color: c.label, marginTop: 2, whiteSpace: 'nowrap' }}>{p.sub}</span>
      </button>
      {p.chevron && <Icon path={mdiChevronRight} size={20} style={{ position: 'absolute', top: 22, right: 8, pointerEvents: 'none' }} />}
      <button
        onClick={p.onToggle}
        aria-label={p.toggleLabel}
        style={{ position: 'absolute', top: 10, left: 10, width: 44, height: 44, borderRadius: 10, background: bg, display: 'flex', alignItems: 'center', justifyContent: 'center' }}
      >
        {p.icon}
      </button>
    </div>
  );
}

function SideButton({ label, sub, on, onClick, aria }: { label: string; sub: string; on: boolean; onClick: () => void; aria: string }) {
  const { bg, fg } = lampColours(on);
  return (
    <button
      onClick={onClick}
      aria-label={aria}
      style={{ width: 120, flex: 'none', position: 'relative', borderRadius: 12, background: c.control, display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', alignItems: 'flex-start', padding: 10, textAlign: 'left' }}
    >
      <span style={{ position: 'absolute', top: 10, left: 10, width: 44, height: 44, borderRadius: 10, background: bg, display: 'flex', alignItems: 'center', justifyContent: 'center', transition: 'background-color 150ms ease-out' }}>
        <Icon path={mdiPower} size={22} color={fg} />
      </span>
      <span style={{ fontSize: 15, fontWeight: 700, lineHeight: 1.25 }}>{label}</span>
      <span style={{ display: 'block', fontSize: 13, color: c.label, marginTop: 2 }}>{sub}</span>
    </button>
  );
}

function Detail({ light, onBack }: { light: Light; onBack: () => void }) {
  const hass = useHass();
  const [dragPct, setDragPct] = useState<number | null>(null);
  const lastSent = useRef(0);
  const pct = dragPct ?? (light.on ? (light.pct ?? 100) : 0);

  const send = (v: number, final: boolean) => {
    hass.callService('light', 'turn_on', final ? { brightness_pct: v, transition: TRANSITION } : { brightness_pct: v }, { entity_id: light.entity });
  };
  const fromEvent = (e: React.PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return Math.max(1, Math.min(100, Math.round(((e.clientX - r.left) / r.width) * 100)));
  };
  const onDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragPct(fromEvent(e));
  };
  const onMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragPct === null) return;
    const v = fromEvent(e);
    setDragPct(v);
    // While dragging: at most every ~300 ms, without transition, so the light keeps up with the finger
    const now = Date.now();
    if (now - lastSent.current > 300) {
      lastSent.current = now;
      send(v, false);
    }
  };
  const onUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragPct === null) return;
    const v = fromEvent(e);
    send(v, true);
    // Keep showing the dragged value until HA reports the new state
    setTimeout(() => setDragPct(null), 1200);
  };
  const { bg, fg } = { bg: light.on ? c.warm : c.control, fg: light.on ? c.onSelected : c.textSoft };
  const fallback = light.entity.startsWith('switch.') ? mdiPowerPlugOutline : mdiLightbulbOutline;

  return (
    <div className="appear" style={{ display: 'flex', gap: space.gap, flex: 1, minHeight: 0 }}>
      <button onClick={onBack} aria-label="Back to room" style={{ width: 44, flex: 'none', borderRadius: 12, background: c.control, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <Icon path={mdiChevronLeft} size={22} color={c.textSoft} />
      </button>
      <button
        onClick={() => setPower(hass, [light.entity], !light.on)}
        aria-label={`${light.on ? 'Turn off' : 'Turn on'} ${light.name}`}
        style={{ width: 160, flex: 'none', borderRadius: 12, background: bg, color: fg, display: 'flex', flexDirection: 'column', alignItems: 'flex-start', justifyContent: 'space-between', padding: 12, textAlign: 'left' }}
      >
        <HaIcon icon={light.icon} fallback={fallback} size={28} color={fg} />
        <span>
          <span className="clamp2" style={{ fontSize: 15, fontWeight: 500, lineHeight: 1.25 }}>
            {light.name}
          </span>
          <span style={{ display: 'block', fontSize: 13, opacity: 0.7, marginTop: 2 }}>{light.on ? 'On' : 'Off'}</span>
        </span>
      </button>
      <div style={{ flex: 1, minWidth: 0, background: c.area, borderRadius: 12, padding: space.gap, display: 'flex', flexDirection: 'column', gap: space.gap }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <span style={{ fontSize: 13, color: c.label }}>Brightness</span>
          <span style={{ fontSize: 22, fontWeight: 500, lineHeight: 1.2 }}>
            {pct}
            <span className="unit">%</span>
          </span>
        </div>
        <div
          role="slider"
          aria-label="Brightness"
          aria-valuenow={pct}
          aria-valuemin={0}
          aria-valuemax={100}
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={onUp}
          style={{ flex: 1, minHeight: 44, borderRadius: 12, background: c.controlInArea, position: 'relative', overflow: 'hidden', touchAction: 'none', cursor: 'pointer' }}
        >
          <div style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: `${pct}%`, background: c.warm, transition: dragPct === null ? 'width 150ms ease-out' : 'none' }} />
          <div
            style={{ position: 'absolute', top: '50%', left: `${pct}%`, width: 4, height: '40%', marginLeft: -12, transform: 'translateY(-50%)', borderRadius: 2, background: c.canvas, opacity: pct > 6 ? 0.5 : 0 }}
          />
          <div style={{ position: 'absolute', left: 0, right: 0, bottom: 8, textAlign: 'center', fontSize: 13, color: c.icon, mixBlendMode: 'difference', pointerEvents: 'none' }}>
            Drag or tap to set
          </div>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: space.gap, flex: 'none' }}>
          {[25, 50, 75, 100].map((v) => (
            // Presets are one-tap actions: never highlighted (always #333); the bar shows the level
            <button key={v} onClick={() => send(v, true)} style={{ height: 44, borderRadius: 12, background: c.controlInArea, color: c.textSoft, fontSize: 15, fontWeight: 500 }}>
              {v} %
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
