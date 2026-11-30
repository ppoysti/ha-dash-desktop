/**
 * The whole screen: lays out the sections, and owns the things that span sections —
 * offline dimming, the 2-min auto-return, tab dots and the leak banner.
 */
import { useEffect, useRef, useState } from 'react';
import { mdiChevronRight } from '@mdi/js';
import { c, paletteVars, size, space } from './tokens';
import { useConfig } from './config';
import { useHass } from './hass';
import { E } from './entities';
import { Dot, Icon } from './ui';
import { Clock } from './sections/Clock';
import { Weather } from './sections/Weather';
import { Price } from './sections/Price';
import { Calendar } from './sections/Calendar';
import { Lights } from './sections/Lights';
import { RightPanel } from './sections/RightPanel';
import { useCarAlerts } from './sections/Car';
import { useVacuumStatus } from './sections/Vacuum';
import { useMaintenance } from './sections/Maintenance';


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
function useAutoReturn(idleMs: number) {
  const [key, setKey] = useState(0);
  const timer = useRef<ReturnType<typeof setTimeout>>();
  const poke = () => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setKey((k) => k + 1), idleMs);
  };
  useEffect(() => () => clearTimeout(timer.current), []);
  return { resetKey: key, poke };
}

/** One dot per tab, red > amber > white (white = active: car charging, vacuum running). */
function useTabDots() {
  const hass = useHass();
  const car = useCarAlerts();
  const charging = hass.states[E.car.charging]?.state === 'on';
  const vac = useVacuumStatus();
  const maint = useMaintenance();
  return {
    car: car.some((a) => a.level === 'alert') ? c.red : car.length ? c.amber : charging ? c.text : undefined,
    vacuum: vac.dot,
    maint: maint.overall === 'alert' ? c.red : maint.overall === 'warn' ? c.amber : undefined,
  };
}

export const hhmm = (iso?: string) => {
  if (!iso) return '–';
  const d = new Date(iso);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};

/**
 * Screen grid (decisions log → Layout, Stack → Responsive):
 *   left column | (calendar | right panel) over Lights (220 px)
 * Columns are fractions of the width (mockup at 1194 px: 340 | 360 | rest),
 * so the layout holds from ≈1080×800 to 1366×1024.
 */
export function App() {
  const hass = useHass();
  const offlineSince = useOfflineSince();
  const { colors, behaviour } = useConfig();
  const { resetKey, poke } = useAutoReturn(Math.max(0.5, behaviour.idle_minutes) * 60_000);
  const dots = useTabDots();
  const leak = hass.states[E.leak];
  // Bumped by the leak banner's More button; RightPanel opens Maintenance whenever it changes
  const [openMaintKey, setOpenMaintKey] = useState(0);
  const dim = { opacity: offlineSince ? 0.45 : 1, transition: 'opacity 150ms ease-out' };

  return (
    <div
      className="screen"
      onPointerDown={poke} // any touch restarts the 2-min idle timer
      style={{
        position: 'relative',
        height: '100%',
        minHeight: 600,
        padding: space.gap,
        display: 'grid',
        gridTemplateColumns: 'minmax(0, 340fr) minmax(0, 838fr)',
        gridTemplateRows: 'minmax(0, 1fr)',
        gap: space.gap,
        overflow: 'hidden',
        background: c.canvas,
        ...paletteVars(colors),
      }}
    >
      {/* Left column: clock, weather, price */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: space.gap, minHeight: 0 }}>
        <Clock offlineSince={offlineSince} />
        {/* Both cards grow equally; inside, only the charts take the spare space → equal chart heights */}
        <Weather style={{ flex: '1 1 auto', ...dim }} />
        <Price style={{ flex: '1 1 auto', ...dim }} />
      </div>

      {/* Middle + right over Lights */}
      <div style={{ display: 'grid', gridTemplateRows: `minmax(0, 1fr) ${size.lightsHeight}px`, gap: space.gap, minHeight: 0, ...dim }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 360fr) minmax(0, 470fr)', gap: space.gap, minHeight: 0 }}>
          <Calendar />
          <RightPanel resetKey={resetKey} dots={dots} openMaintKey={openMaintKey} />
        </div>
        <Lights resetKey={resetKey} />
      </div>

      {/* Critical: kitchen leak. Stays until the sensor is dry; not dismissable. */}
      {leak?.state === 'on' && (
        <div
          role="alert"
          className="appear"
          style={{
            position: 'absolute',
            top: space.gap,
            left: space.gap,
            right: space.gap,
            height: 64,
            zIndex: 10,
            background: c.bannerTint,
            borderRadius: 20,
            padding: '0 12px 0 20px',
            display: 'flex',
            alignItems: 'center',
            gap: 12,
            boxShadow: '0 8px 32px rgba(0,0,0,0.6)',
          }}
        >
          <Dot color={c.red} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 16, fontWeight: 600, color: c.red }}>Water leak in the kitchen</div>
            <div className="ellipsis" style={{ fontSize: 13, color: c.label }}>
              Kitchen leak sensor · wet since {hhmm(leak.last_changed)}
            </div>
          </div>
          <button
            onClick={() => setOpenMaintKey((k) => k + 1)}
            style={{ height: 32, padding: '0 6px 0 12px', borderRadius: 10, background: c.redTint, color: c.red, fontSize: 13, fontWeight: 500, display: 'flex', alignItems: 'center', gap: 6, flex: 'none', whiteSpace: 'nowrap' }}
          >
            More
            <Icon path={mdiChevronRight} color={c.red} />
          </button>
        </div>
      )}
    </div>
  );
}
