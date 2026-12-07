/**
 * The wall ("Nordic Night", concept board Main, 30 Nov): everything visible at once, charts and
 * details open as sheets over a column. Owns what spans sections — offline dimming, the 2-min
 * auto-return (closes every sheet and panel) and the leak banner.
 */
import { useEffect, useRef, useState } from 'react';
import { mdiChevronRight } from '@mdi/js';
import { c, paletteVars, phoneVars } from './tokens';
import { useConfig } from './config';
import { useHass } from './hass';
import { E } from './entities';
import { Dot, Icon } from './ui';
import { Calendar } from './sections/Calendar';
import { FindMy } from './wall/FindMy';
import { CarMore, DepartureSettings, PinPad, type SubView } from './sections/Car';
import { Maintenance } from './sections/Maintenance';
import { Ac } from './phone/PhoneClimate';
import { PhoneVacuum } from './phone/PhoneVacuum';
import { PBtn, PCard } from './phone/ui';
import { ClimateCard, ElectricityRow, Hero } from './wall/WallLeft';
import { IndoorSheet, OutdoorSheet, PriceSheet } from './wall/WallCharts';
import { AcCard, CarCard, CarSummary } from './wall/WallRight';
import { LightsRow, RoomPanel } from './wall/WallLights';
import { WarningsList } from './wall/Warnings';

/** When the connection to HA drops: clock shows "Offline · N min", everything else dims to 45 %. */
export function useOfflineSince(): number | undefined {
  const connected = useHass().connected !== false;
  const [since, setSince] = useState<number>();
  useEffect(() => {
    setSince((s) => (connected ? undefined : (s ?? Date.now())));
  }, [connected]);
  return since;
}

/** Bumps a counter `idleMs` after the last touch (2 min by default); every section resets to its default when it changes. */
export function useAutoReturn(idleMs: number) {
  const [key, setKey] = useState(0);
  const timer = useRef<ReturnType<typeof setTimeout>>();
  const poke = () => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setKey((k) => k + 1), idleMs);
  };
  useEffect(() => () => clearTimeout(timer.current), []);
  return { resetKey: key, poke };
}

/** "HH:MM" from an ISO timestamp ("–" when missing). */
export const hhmm = (iso?: string) => {
  if (!iso) return '–';
  const d = new Date(iso);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};

const GAP = 14;
const column: React.CSSProperties = {
  position: 'relative',
  display: 'flex',
  flexDirection: 'column',
  gap: GAP,
  minHeight: 0,
  minWidth: 0,
};
const sheet: React.CSSProperties = {
  position: 'absolute',
  inset: 0,
  zIndex: 5,
};

/** A sheet with a title row and Close (none for views that bring their own); the body fills the rest. */
function Sheet({ title, sub, onClose, children }: { title?: string; sub?: React.ReactNode; onClose: () => void; children: React.ReactNode }) {
  return (
    <PCard className="appear" style={sheet}>
      {title && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            flex: 'none',
          }}
        >
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 20, fontWeight: 600 }}>{title}</div>
            {sub && (
              <div className="ellipsis" style={{ fontSize: 13, color: c.label }}>
                {sub}
              </div>
            )}
          </div>
          <PBtn onClick={onClose} style={{ width: 88, flex: 'none' }}>
            Close
          </PBtn>
        </div>
      )}
      <div
        style={{
          flex: 1,
          minHeight: 0,
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        {children}
      </div>
    </PCard>
  );
}

/**
 * Screen grid (concept at 1194 × 834): left 360 | calendar | right 384 over a 140 px lights row.
 * Columns are fractions of the width, so the layout holds from ≈1080×800 to 1366×1024.
 */
export function App() {
  const hass = useHass();
  const offlineSince = useOfflineSince();
  const { colors, behaviour } = useConfig();
  const { resetKey, poke } = useAutoReturn(Math.max(0.5, behaviour.idle_minutes) * 60_000);
  const leak = hass.states[E.leak];
  const [left, setLeft] = useState<null | 'price' | 'maint' | 'outdoor' | 'indoor' | 'warn'>(null);
  const [room, setRoom] = useState<string | null>(null);
  const [findMy, setFindMy] = useState<string | null>(null);
  const [right, setRight] = useState<SubView>(null);
  const dim = {
    opacity: offlineSince ? 0.45 : 1,
    transition: 'opacity 150ms ease-out',
  };

  // Auto-return: every sheet and panel closes
  useEffect(() => {
    setLeft(null);
    setRoom(null);
    setFindMy(null);
    setRight(null);
  }, [resetKey]);

  return (
    <div
      className="screen"
      onPointerDown={poke} // any touch restarts the 2-min idle timer
      style={{
        position: 'relative',
        height: '100%',
        minHeight: 600,
        padding: 16,
        // The leak banner gets its own space at the top, so it never covers a sheet's Close button
        paddingTop: leak?.state === 'on' ? 76 : 16,
        display: 'grid',
        gridTemplateColumns: 'minmax(0, 360fr) minmax(0, 390fr) minmax(372px, 384fr)',
        gridTemplateRows: 'minmax(0, 1fr) clamp(120px, calc(100% - 680px), 140px)',
        gap: GAP,
        overflow: 'hidden',
        background: c.canvas,
        // Same palette as the phone, then the YAML colour overrides on top
        ...phoneVars(),
        ...paletteVars(colors),
      }}
    >
      {/* Left: clock on the weather picture, outdoor, indoor + electricity.
          Columns are placed explicitly, so the room panel can span 2–3 without pushing them around. */}
      <div style={{ ...column, gridColumn: 1, gridRow: 1 }}>
        <Hero offlineSince={offlineSince} onStatus={() => setLeft(left === 'maint' ? null : 'maint')} onWarnings={() => setLeft(left === 'warn' ? null : 'warn')} />
        {/* One card for outdoor + indoor, electricity as a strip below.
            Can shrink (and clips) if the card is ever shorter than planned. */}
        <div style={{ ...column, flex: '1 0.01 auto', overflow: 'hidden', justifyContent: 'space-between', ...dim }}>
          <ClimateCard onOutdoor={() => setLeft('outdoor')} onIndoor={() => setLeft('indoor')} />
          <ElectricityRow onOpen={() => setLeft('price')} />
        </div>
        {/* Chart sheets cover the whole left column (clock too), so the charts get the full height */}
        {left === 'price' && <PriceSheet onClose={() => setLeft(null)} />}
        {left === 'outdoor' && <OutdoorSheet onClose={() => setLeft(null)} />}
        {left === 'indoor' && <IndoorSheet onClose={() => setLeft(null)} />}
        {left === 'warn' && (
          <Sheet title="Weather warnings" onClose={() => setLeft(null)}>
            <WarningsList />
          </Sheet>
        )}
        {left === 'maint' && (
          <Sheet title="System status" onClose={() => setLeft(null)}>
            <Maintenance />
          </Sheet>
        )}
      </div>

      {/* Middle: the week */}
      <div style={{ ...column, gridColumn: 2, gridRow: 1, ...dim }}>
        <Calendar onPerson={setFindMy} />
        {findMy && !room && <FindMy person={findMy} onClose={() => setFindMy(null)} />}
      </div>

      {/* Right: car, AC, vacuum */}
      <div style={{ ...column, gridColumn: 3, gridRow: 1, overflow: 'hidden', ...dim }}>
        <CarCard open={setRight} />
        <AcCard onMore={() => setRight('ac')} />
        <PhoneVacuum wall resetKey={resetKey} style={{ flex: '1 1 0', minHeight: 160 }} />
        {right === 'ac' && <Ac onClose={() => setRight(null)} style={{ ...sheet, overflow: 'auto' }} />}
        {/* One sheet for Car › More and Departure, so moving between them swaps the content without the card fading in again */}
        {(right === 'carMore' || right === 'departure') && (
          <Sheet title={right === 'carMore' ? 'Car' : undefined} sub={<CarSummary />} onClose={() => setRight(null)}>
            {right === 'carMore' ? <CarMore onDeparture={() => setRight('departure')} /> : <DepartureSettings onBack={() => setRight('carMore')} />}
          </Sheet>
        )}
        {right === 'pin' && (
          <Sheet onClose={() => setRight(null)}>
            <PinPad onDone={() => setRight(null)} />
          </Sheet>
        )}
      </div>

      {/* A light room opens over the week and the right column, so each light has room for its quick levels */}
      {room && (
        <div style={{ gridColumn: '2 / 4', gridRow: 1, position: 'relative', zIndex: 5, minHeight: 0, ...dim }}>
          <RoomPanel roomKey={room} onClose={() => setRoom(null)} />
        </div>
      )}

      {/* Lights along the bottom */}
      <div style={{ gridColumn: '1 / -1', gridRow: 2, display: 'flex', minHeight: 0, ...dim }}>
        <LightsRow openRoom={room} onOpen={setRoom} />
      </div>

      {/* Critical: kitchen leak. Stays until the sensor is dry; not dismissable. */}
      {leak?.state === 'on' && (
        <div
          role="alert"
          className="appear"
          style={{
            position: 'absolute',
            top: 8,
            left: 8,
            right: 8,
            zIndex: 20,
            background: c.bannerTint,
            borderRadius: 18,
            padding: '8px 8px 8px 18px',
            display: 'flex',
            alignItems: 'center',
            gap: 12,
            boxShadow: '0 8px 30px rgba(0,0,0,0.5)',
          }}
        >
          <Dot color={c.red} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 16, fontWeight: 600, color: '#ffb3b3' }}>Water leak in the kitchen</div>
            <div className="ellipsis" style={{ fontSize: 13, color: '#e8a0a0' }}>
              Kitchen leak sensor · wet since {hhmm(leak.last_changed)}
            </div>
          </div>
          <PBtn
            onClick={() => setLeft('maint')}
            style={{
              width: 96,
              flex: 'none',
              background: '#4a2222',
              color: '#ffb3b3',
            }}
          >
            More
            <Icon path={mdiChevronRight} size={14} color="#ffb3b3" />
          </PBtn>
        </div>
      )}
    </div>
  );
}
