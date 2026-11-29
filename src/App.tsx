import { useEffect, useState } from 'react';
import { Card, Todo } from './ui';
import { c, paletteVars, size, space } from './tokens';
import { useConfig } from './config';
import { useHass } from './hass';
import { Clock } from './sections/Clock';
import { Weather } from './sections/Weather';
import { Price } from './sections/Price';
import { Calendar } from './sections/Calendar';
import { Lights } from './sections/Lights';

/** When the connection to HA drops: clock shows "Offline · N min", everything else dims to 45 %. */
function useOfflineSince(): number | undefined {
  const connected = useHass().connected !== false;
  const [since, setSince] = useState<number>();
  useEffect(() => {
    setSince((s) => (connected ? undefined : (s ?? Date.now())));
  }, [connected]);
  return since;
}

/**
 * Screen grid (decisions log → Layout, Stack → Responsive):
 *   left column | (calendar | right panel) over Lights (220 px)
 * Columns are fractions of the width (mockup at 1194 px: 340 | 360 | rest),
 * so the layout holds from ≈1080×800 to 1366×1024.
 */
export function App() {
  const offlineSince = useOfflineSince();
  const { colors } = useConfig();
  const [resetKey] = useState(0); // bumped by the 2-min auto-return (step 10)
  const dim = { opacity: offlineSince ? 0.45 : 1, transition: 'opacity 150ms ease-out' };
  return (
    <div
      className="screen"
      style={{
        height: '100%',
        minHeight: 600,
        padding: space.gap,
        display: 'grid',
        gridTemplateColumns: 'minmax(0, 340fr) minmax(0, 838fr)',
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
          <Card>
            <Todo name="Climate / Car / Vacuum / Maintenance" />
          </Card>
        </div>
        <Lights resetKey={resetKey} />
      </div>
    </div>
  );
}
