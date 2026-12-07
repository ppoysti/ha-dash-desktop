/**
 * Wall lights (concept board Main, 30 Nov): one tile per room along the bottom plus "All lights
 * off". The tile's bulb switches the room; the rest of the tile opens the room panel over the
 * calendar, where each light is a row (the phone's: tap the bulb to switch, drag for brightness).
 */
import { mdiChevronRight, mdiLightbulbGroupOutline, mdiPower } from '@mdi/js';
import { HaIcon, Icon } from '../ui';
import { alpha, c } from '../tokens';
import { useConfig } from '../config';
import { useHass } from '../hass';
import { TRANSITION, setPower, toLight, type Light } from '../sections/Lights';
import { LightRow, PRESET_LEVELS } from '../phone/PhoneLights';
import { P, PBtn, PCard } from '../phone/ui';

/** Lights row along the bottom: a tile per room (bulb toggles, tile opens the room panel) + All lights off. */
export function LightsRow({ openRoom, onOpen }: { openRoom: string | null; onOpen: (key: string | null) => void }) {
  const hass = useHass();
  const { lights: rooms, fallback_light } = useConfig();
  const allIds = rooms.flatMap((r) => r.entities.map((x) => (typeof x === 'string' ? x : x.entity)));
  const totalOn = allIds.filter((id) => hass.states[id]?.state === 'on').length;

  return (
    <PCard
      style={{
        flex: 1,
        display: 'grid',
        gridTemplateColumns: `repeat(${rooms.length + 1}, minmax(0, 1fr))`,
        gridTemplateRows: 'minmax(0, 1fr)',
        gap: 10,
        padding: 8, // thinner frame gives the tiles room between badge and name
        minHeight: 0,
        // Own compositing layer: on iPad Safari, buttons elsewhere fading on press (AC controls) made
        // this row flash as WebKit re-layered the page. Isolated, its tiles are painted on their own.
        isolation: 'isolate',
        transform: 'translateZ(0)',
        contain: 'paint',
      }}
    >
      {rooms.map((r) => {
        const ls = r.entities.map((x) => toLight(hass, x));
        const on = ls.filter((l) => l.on).length;
        const open = openRoom === r.key;
        return (
          <div
            key={r.key}
            style={{
              position: 'relative',
              borderRadius: P.tile,
              overflow: 'hidden',
              background: on ? alpha(c.warm, 12) : c.area,
              boxShadow: open ? `inset 0 0 0 2px ${c.selected}` : 'none',
              minWidth: 0,
              transition: 'background-color 150ms ease-out',
            }}
          >
            <button
              onClick={() => onOpen(open ? null : r.key)}
              aria-label={`Open ${r.name} lights`}
              style={{
                position: 'absolute',
                inset: 0,
                background: 'transparent',
                padding: 10,
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                textAlign: 'left',
              }}
            >
              <span
                style={{
                  display: 'flex',
                  justifyContent: 'flex-end',
                  alignItems: 'center',
                  gap: 4,
                  paddingTop: 2,
                  width: '100%',
                }}
              >
                {ls.length <= 4 &&
                  ls.map((l) => (
                    <span
                      key={l.entity}
                      style={{
                        width: 8,
                        height: 8,
                        borderRadius: '50%',
                        background: l.on ? c.warm : c.ring,
                      }}
                    />
                  ))}
                <Icon path={mdiChevronRight} size={16} color={c.label} style={{ marginLeft: 4 }} />
              </span>
              <span style={{ minWidth: 0, width: '100%', lineHeight: 1.2 }}>
                <span
                  className="ellipsis"
                  style={{
                    display: 'block',
                    fontSize: 15,
                    fontWeight: 600,
                    color: on ? c.text : c.textSoft,
                  }}
                >
                  {r.name}
                </span>
                <span
                  style={{
                    display: 'block',
                    fontSize: 12,
                    color: on ? c.warm : c.label,
                  }}
                >
                  {on ? `${on} of ${ls.length} on` : 'Off'}
                </span>
              </span>
            </button>
            <button
              onClick={() =>
                setPower(
                  hass,
                  ls.map((l) => l.entity),
                  on === 0,
                )
              }
              aria-label={`${on ? 'Turn off' : 'Turn on'} ${r.name}`}
              style={{
                position: 'absolute',
                left: 10,
                top: 10,
                width: 36,
                height: 36,
                borderRadius: P.btn,
                background: on ? c.warm : c.controlInArea,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                transition: 'background-color 150ms ease-out',
              }}
            >
              <HaIcon icon={r.icon} fallback={mdiLightbulbGroupOutline} size={20} color={on ? c.onSelected : c.textSoft} />
            </button>
          </div>
        );
      })}
      <button
        onClick={() => {
          if (totalOn) setPower(hass, allIds, false);
          // Already dark: quietly light the fallback light at 50 % / 2700 K
          else if (fallback_light)
            hass.callService(
              'light',
              'turn_on',
              {
                brightness_pct: 50,
                color_temp_kelvin: 2700,
                transition: TRANSITION,
              },
              { entity_id: fallback_light },
            );
        }}
        aria-label="Turn all lights off"
        style={{
          borderRadius: P.tile,
          background: c.area,
          padding: 10,
          minHeight: 0,
          overflow: 'hidden',
          lineHeight: 1.2,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          textAlign: 'left',
          minWidth: 0,
        }}
      >
        <span
          style={{
            width: 36,
            height: 36,
            borderRadius: P.btn,
            background: totalOn ? c.warm : c.controlInArea,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Icon path={mdiPower} size={19} color={totalOn ? c.onSelected : c.textSoft} />
        </span>
        <span>
          <span style={{ display: 'block', fontSize: 15, fontWeight: 700 }}>All lights off</span>
          <span style={{ display: 'block', fontSize: 12, color: c.label }}>{totalOn ? `${totalOn} light${totalOn === 1 ? '' : 's'} on` : 'All off'}</span>
        </span>
      </button>
    </PCard>
  );
}

/** Room panel over the calendar: every light in the room, All on/off and Close. */
function LightBlock({ light }: { light: Light }) {
  const hass = useHass();
  const dimmable = light.pct !== null;
  return (
    <div style={{ background: c.area, borderRadius: P.surface, display: 'flex', flexDirection: 'column' }}>
      <LightRow light={light} tall={!dimmable} />
      {dimmable && (
        <div style={{ display: 'flex', gap: 6, padding: '6px 8px 8px' }}>
          {PRESET_LEVELS.map((v) => {
            const at = light.on && Math.abs((light.pct ?? 100) - v) <= 3;
            return (
              <button
                key={v}
                onClick={() => hass.callService('light', 'turn_on', { brightness_pct: v, transition: 1 }, { entity_id: light.entity }).catch(() => undefined)}
                aria-label={`${light.name} ${v} %`}
                aria-pressed={at}
                style={{ flex: 1, height: 34, borderRadius: 10, fontSize: 14, fontWeight: 600, background: at ? c.warm : c.controlInArea, color: at ? c.onSelected : c.textSoft, fontVariantNumeric: 'tabular-nums' }}
              >
                {v} %
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function RoomPanel({ roomKey, onClose }: { roomKey: string; onClose: () => void }) {
  const hass = useHass();
  const room = useConfig().lights.find((r) => r.key === roomKey);
  if (!room) return null;
  const ls = room.entities.map((x) => toLight(hass, x));
  const on = ls.filter((l) => l.on).length;
  return (
    // Opacity-only fade when the panel opens; switching rooms just swaps the content (no remount).
    // A tap on empty space in the panel (not on a row or button) closes it.
    <PCard
      className="fade"
      style={{ position: 'absolute', inset: 0, zIndex: 5 }}
      onClick={(e) => {
        const t = e.target as HTMLElement;
        if (t === e.currentTarget || t.dataset.empty !== undefined) onClose();
      }}
    >
      <div data-empty style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <div data-empty style={{ flex: 1, minWidth: 0 }}>
          <div data-empty className="ellipsis" style={{ fontSize: 20, fontWeight: 600 }}>
            {room.name}
          </div>
          <div data-empty style={{ fontSize: 13, color: on ? c.warm : c.label }}>{on ? `${on} of ${ls.length} on` : 'All off'}</div>
        </div>
        <PBtn
          warm={on > 0}
          onClick={() =>
            setPower(
              hass,
              ls.map((l) => l.entity),
              on === 0,
            )
          }
          style={{ width: 96, flex: 'none' }}
        >
          {on ? 'All off' : 'All on'}
        </PBtn>
        <PBtn onClick={onClose} style={{ width: 88, flex: 'none' }}>
          Close
        </PBtn>
      </div>
      <div
        data-empty
        className="scroll"
        style={{
          flex: 1,
          minHeight: 0,
          display: 'flex',
          flexDirection: 'column',
          gap: 8,
        }}
      >
        {/* Two columns: each light is a block with its drag bar and, if dimmable, a line of quick levels */}
        <div data-empty style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
          {ls.map((l) => (
            <LightBlock key={l.entity} light={l} />
          ))}
        </div>
      </div>
    </PCard>
  );
}
