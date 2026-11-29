import { Card, Todo } from './ui';
import { c, size, space } from './tokens';

/**
 * Screen grid (decisions log → Layout, Stack → Responsive):
 *   left column | (calendar | right panel) over Lights (220 px)
 * Columns are fractions of the width (mockup at 1194 px: 340 | 360 | rest),
 * so the layout holds from ≈1080×800 to 1366×1024.
 */
export function App() {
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
      }}
    >
      {/* Left column: clock, weather, price */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: space.gap, minHeight: 0 }}>
        <Card style={{ flex: 'none', height: 150 }}>
          <Todo name="Clock" />
        </Card>
        <Card style={{ flex: '1 1 auto' }}>
          <Todo name="Weather" />
        </Card>
        <Card style={{ flex: '1 1 auto' }}>
          <Todo name="Price" />
        </Card>
      </div>

      {/* Middle + right over Lights */}
      <div style={{ display: 'grid', gridTemplateRows: `minmax(0, 1fr) ${size.lightsHeight}px`, gap: space.gap, minHeight: 0 }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 360fr) minmax(0, 470fr)', gap: space.gap, minHeight: 0 }}>
          <Card>
            <Todo name="Calendar" />
          </Card>
          <Card>
            <Todo name="Climate / Car / Vacuum / Maintenance" />
          </Card>
        </div>
        <Card>
          <Todo name="Lights" />
        </Card>
      </div>
    </div>
  );
}
