/**
 * The wall's chart sheets: Outdoor (last 12 h, patio probe), Indoor (last 12 h per room) and Electricity
 * (next 12 h prices). All three open over the same area — outdoor, indoor and electricity cards —
 * and share one layout (ChartSheet): title + "12 hours" + Close, three stat tiles, then a 12-bar
 * chart with a vertical scale (high / middle / low) on the left.
 * The cards show they open a chart the same way: a small › after their label (OpenLabel).
 */
import { useState, type ReactNode } from 'react';
import { mdiArrowDown, mdiArrowUp, mdiChevronRight } from '@mdi/js';
import { Icon } from '../ui';
import { hourLabel } from '../ui/BarChart';
import { LineChart } from '../ui/LineChart';
import { c, tempColour } from '../tokens';
import { E } from '../entities';
import { useNumber } from '../hass';
import { useHourlyHistory } from '../data';
import { hhmm00, PriceChart, usePriceSlots } from '../sections/Price';
import { lbl, num, P, PBtn, PCard } from '../phone/ui';

/** A card label followed by a small ›: the card opens a chart sheet. */
export function OpenLabel({ children }: { children: ReactNode }) {
  return (
    <span style={{ ...lbl, display: 'inline-flex', alignItems: 'center', gap: 2 }}>
      {children}
      <Icon path={mdiChevronRight} size={16} color={c.label} />
    </span>
  );
}

export interface ChartStat {
  name: ReactNode;
  value: ReactNode;
  colour?: string;
  /** Wider column (e.g. a tile that also carries an hour). */
  wide?: boolean;
  /** Replaces label + value with free content (two short lines, e.g. ↑ high / ↓ low). */
  body?: ReactNode;
  /** Makes the tile a toggle (Indoor: which room the chart shows). */
  onPick?: () => void;
  picked?: boolean;
}

/** The shared sheet: title row, three stat tiles, then the chart filling the rest. */
export function ChartSheet({ title, sub, stats, onClose, children }: { title: string; sub: string; stats: ChartStat[]; onClose: () => void; children: ReactNode }) {
  return (
    <PCard className="fade" style={{ position: 'absolute', inset: 0, zIndex: 5 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 20, fontWeight: 600 }}>{title}</div>
          <div className="ellipsis" style={{ fontSize: 13, color: c.label }}>
            {sub}
          </div>
        </div>
        <PBtn onClick={onClose} style={{ width: 88, flex: 'none' }}>
          Close
        </PBtn>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: stats.map((s) => (s.wide ? 'minmax(0, 1.45fr)' : 'minmax(0, 1fr)')).join(' '), gap: 8 }}>
        {stats.map((s, i) => {
          const Tag = s.onPick ? 'button' : 'div';
          return (
            <Tag
              key={i}
              onClick={s.onPick}
              aria-pressed={s.onPick ? !!s.picked : undefined}
              style={{ borderRadius: P.surface, background: s.picked ? c.controlInArea : c.area, boxShadow: s.picked ? `inset 0 0 0 2px ${c.selected}` : 'none', padding: '10px 10px', minWidth: 0, textAlign: 'left' }}
            >
              {s.body ?? (
                <>
                  <div className="ellipsis" style={{ fontSize: 12, color: c.label }}>
                    {s.name}
                  </div>
                  <div className="ellipsis" style={{ fontSize: 24, fontWeight: 600, lineHeight: 1.15, marginTop: 2, color: s.colour ?? c.text, ...num }}>
                    {s.value}
                  </div>
                </>
              )}
            </Tag>
          );
        })}
      </div>
      <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>{children}</div>
    </PCard>
  );
}

const unit = (u: string) => <span style={{ fontSize: 13, color: c.label, fontWeight: 500, letterSpacing: 0 }}>{u}</span>;
const up = <Icon path={mdiArrowUp} size={12} color={c.label} style={{ marginRight: 2, verticalAlign: -1 }} />;
const down = <Icon path={mdiArrowDown} size={12} color={c.label} style={{ marginRight: 2, verticalAlign: -1 }} />;

/** Temperatures as a smooth line, coloured by temperature, scale on the left. `nowAt` = index of the current hour. */
function TempChart({ pts, nowAt, aria }: { pts: { t: number; v: number }[]; nowAt: number; aria: string }) {
  const vs = pts.map((p) => p.v);
  const hi = Math.max(...vs);
  const lo = Math.min(...vs);
  return (
    <LineChart
      pts={pts.map((p, i) => ({ v: p.v, label: hourLabel(p.t, i === nowAt, Math.abs(i - nowAt)) }))}
      lo={lo}
      hi={hi}
      scale={hi !== lo ? [`${d1(hi)}°`, `${d1((hi + lo) / 2)}°`, `${d1(lo)}°`] : [`${d1(hi)}°`]}
      colourAt={tempColour}
      nowAt={nowAt}
      // MOCKUP: ?curve=sharp|smooth|smoother picks the shape while we compare (decide, then fix it here)
      curve={(new URLSearchParams(location.search).get('curve') as 'sharp' | 'smooth' | 'smoother' | null) ?? 'smooth'}
      aria={aria}
    />
  );
}

/** One decimal ("23.6", "−4.2"): indoor swings are often under a degree, whole degrees would all read the same. */
const d1 = (v: number) => (Math.round(v * 10) / 10).toFixed(1).replace('-', '−');

const extremes = (pts: { t: number; v: number }[]) =>
  pts.reduce((m, p) => ({ hi: p.v > m.hi.v ? p : m.hi, lo: p.v < m.lo.v ? p : m.lo }), { hi: pts[0], lo: pts[0] });

/** Outdoor: the last 12 hours from the patio probe (history, like Indoor), "Now" at the right. */
export function OutdoorSheet({ onClose }: { onClose: () => void }) {
  const now = useNumber(E.outdoorTemp);
  const pts = useHourlyHistory(E.outdoorTemp, 12) ?? [];
  const ex = pts.length ? extremes(pts) : undefined;
  return (
    <ChartSheet
      title="Outdoor"
      sub="Last 12 hours"
      onClose={onClose}
      stats={[
        { name: 'Now', value: now === undefined ? '–' : `${d1(now)}°`, colour: now === undefined ? undefined : tempColour(now) },
        { name: <>{up}High {ex ? hhmm00(ex.hi.t) : ''}</>, value: ex ? `${d1(ex.hi.v)}°` : '–', colour: ex && tempColour(ex.hi.v) },
        { name: <>{down}Low {ex ? hhmm00(ex.lo.t) : ''}</>, value: ex ? `${d1(ex.lo.v)}°` : '–', colour: ex && tempColour(ex.lo.v) },
      ]}
    >
      {pts.length > 1 && <TempChart pts={pts} nowAt={pts.length - 1} aria="Outdoor temperature, last 12 hours" />}
    </ChartSheet>
  );
}

/** Indoor: the last 12 hours of one room; the room tiles switch the chart. */
export function IndoorSheet({ onClose }: { onClose: () => void }) {
  const [pick, setPick] = useState(0);
  // E.rooms is a fixed list, so calling the hooks in a loop keeps their order stable
  // eslint-disable-next-line react-hooks/rules-of-hooks
  const rooms = E.rooms.map((r) => ({ ...r, now: useNumber(r.temp), hist: useHourlyHistory(r.temp, 12) }));
  const sel = rooms[pick];
  const pts = sel.hist ?? [];
  const ex = pts.length ? extremes(pts) : undefined;
  return (
    <ChartSheet
      title="Indoor"
      sub={`${sel.name} · last 12 hours`}
      onClose={onClose}
      stats={[
        ...rooms.map((r, i) => ({ name: r.name, value: r.now === undefined ? '–' : `${d1(r.now)}°`, colour: r.now === undefined ? undefined : tempColour(r.now), onPick: () => setPick(i), picked: i === pick })),
        {
          name: '',
          value: '',
          wide: true,
          // Two short lines so both values fit with their decimal
          body: (
            <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 2, height: '100%', fontSize: 17, fontWeight: 600, lineHeight: 1.2, ...num }}>
              {[
                [up, 'High', ex?.hi.v],
                [down, 'Low', ex?.lo.v],
              ].map(([icon, word, v]) => (
                <div key={word as string} className="ellipsis" style={{ color: typeof v === 'number' ? tempColour(v) : c.text }}>
                  {icon}
                  <span style={{ fontSize: 12, fontWeight: 500, color: c.label, marginRight: 6 }}>{word as string}</span>
                  {typeof v === 'number' ? `${d1(v)}°` : '–'}
                </div>
              ))}
            </div>
          ),
        },
      ]}
    >
      {pts.length > 1 && <TempChart pts={pts} nowAt={pts.length - 1} aria={`${sel.name} temperature, last 12 hours`} />}
    </ChartSheet>
  );
}

/** Electricity: now, next hour, lowest (with its hour); bars coloured by price. */
export function PriceSheet({ onClose }: { onClose: () => void }) {
  const { now, next, lowest, priceColour } = usePriceSlots();
  const v = (x?: number) => (x === undefined ? '–' : <>{x}{unit(' c')}</>);
  return (
    <ChartSheet
      title="Electricity"
      sub="Next 12 hours"
      onClose={onClose}
      stats={[
        { name: 'Now', value: v(now), colour: now === undefined ? undefined : priceColour(now) },
        { name: 'Next hour', value: v(next), colour: next === undefined ? undefined : priceColour(next) },
        { name: <>{down}Lowest {lowest ? hhmm00(lowest.t) : ''}</>, value: v(lowest?.cents), colour: lowest && priceColour(lowest.cents), wide: true },
      ]}
    >
      <PriceChart />
    </ChartSheet>
  );
}
