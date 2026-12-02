/**
 * The wall's chart sheets: Outdoor (last 12 h, patio probe), Indoor (last 12 h per room) and Electricity
 * (next 12 h prices). All three open over the same area — outdoor, indoor and electricity cards —
 * and share one layout (ChartSheet): title + "12 hours" + Close, three stat tiles, then a line
 * chart (LineChart: temperatures a smooth curve, prices hourly steps) with a vertical scale on the left.
 * The cards show they open a chart the same way: a small › after their label (OpenLabel).
 */
import { useState, type ReactNode } from 'react';
import { mdiArrowDown, mdiArrowRight, mdiArrowUp, mdiChevronRight, mdiWaterOutline } from '@mdi/js';
import { Icon } from '../ui';
import { hourLabel } from '../ui/BarChart';
import { LineChart } from '../ui/LineChart';
import { alpha, c, tempColour } from '../tokens';
import { E } from '../entities';
import { useNumber } from '../hass';
import { useDailyForecast, useHourlyForecast, useHourlyHistory } from '../data';
import { conditionIcon, fmtTemp } from '../sections/Weather';
import { useIsNight } from '../scene';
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
export function ChartSheet({ title, sub, stats, onClose, children, extra }: { title: string; sub: string; stats: ChartStat[]; onClose: () => void; children: ReactNode; extra?: ReactNode }) {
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
      {/* MOCKUP (layout-mock): with extra details the chart keeps a fixed height and the details fill the rest */}
      <div style={extra ? { height: CHART_H, flex: 'none', display: 'flex', flexDirection: 'column', gap: 8 } : { flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>{children}</div>
      {extra && <div style={{ flex: 1, minHeight: 0, overflow: 'hidden', display: 'flex', flexDirection: 'column', gap: 14 }}>{extra}</div>}
    </PCard>
  );
}

/** MOCKUP: chart height when a sheet carries extra details below it. */
const CHART_H = 230;
/** MOCKUP: hour labels on every hour (?labels=1) or every other hour (default, ?labels=2). */
export const LABEL_EVERY = Number(new URLSearchParams(location.search).get('labels') ?? 2) || 2;

/** A small titled block under the chart. */
function Section({ title, right, children }: { title: string; right?: ReactNode; children: ReactNode }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8, minWidth: 0 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 }}>
        <span style={{ fontSize: 13, fontWeight: 600, color: c.textSoft }}>{title}</span>
        {right && <span style={{ fontSize: 12, color: c.label }}>{right}</span>}
      </div>
      {children}
    </div>
  );
}

const unit = (u: string) => <span style={{ fontSize: 13, color: c.label, fontWeight: 500, letterSpacing: 0 }}>{u}</span>;
const up = <Icon path={mdiArrowUp} size={12} color={c.label} style={{ marginRight: 2, verticalAlign: -1 }} />;
const down = <Icon path={mdiArrowDown} size={12} color={c.label} style={{ marginRight: 2, verticalAlign: -1 }} />;

/** Temperatures as a smooth line (monotone spline), coloured by temperature, scale on the left. `nowAt` = index of the current hour. */
function TempChart({ pts, nowAt, aria, humidity }: { pts: { t: number; v: number }[]; nowAt: number; aria: string; humidity?: number[] }) {
  const vs = pts.map((p) => p.v);
  // Cover at least 1 °C, centred on the data: a sensor stepping between 23.6 and 23.7 would otherwise
  // fill the whole height (a square wave) and the three scale labels would read the same.
  const mid = (Math.max(...vs) + Math.min(...vs)) / 2;
  const hi = Math.max(Math.max(...vs), mid + 0.5);
  const lo = Math.min(Math.min(...vs), mid - 0.5);
  return (
    <LineChart
      pts={pts.map((p, i) => ({ v: p.v, label: hourLabel(p.t, i === nowAt, Math.abs(i - nowAt), LABEL_EVERY) }))}
      lo={lo}
      hi={hi}
      scale={[`${d1(hi)}°`, `${d1((hi + lo) / 2)}°`, `${d1(lo)}°`]}
      colourAt={tempColour}
      nowAt={nowAt}
      curve="smoother" // chosen 1 Dec from the canvas comparison (sharp / smooth / smoother)
      bars={humidity && humBars(humidity)}
      aria={aria}
    />
  );
}

/** One decimal ("23.6", "−4.2"): indoor swings are often under a degree, whole degrees would all read the same. */
const d1 = (v: number) => (Math.round(v * 10) / 10).toFixed(1).replace('-', '−');

/** Humidity as muted bars (scale on the right, at least a 10 % span so small swings stay small). */
const humBars = (vs: number[]) => {
  const m = (Math.max(...vs) + Math.min(...vs)) / 2;
  const hi = Math.max(Math.max(...vs), m + 5);
  const lo = Math.min(Math.min(...vs), m - 5);
  return { values: vs, lo, hi, scale: [`${Math.round(hi)}%`, `${Math.round((hi + lo) / 2)}%`, `${Math.round(lo)}%`], colour: alpha(c.lightBlue, 16) };
};

/** "— Temperature   ▮ Humidity" under the tiles, so the two scales read without guessing. */
function Legend() {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: c.label, marginTop: -2 }}>
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
        <span style={{ width: 16, height: 3, borderRadius: 2, background: c.tempWarm }} />
        Temperature °C
      </span>
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
        Humidity %
        <span style={{ width: 8, height: 12, borderRadius: 2, background: alpha(c.lightBlue, 30) }} />
      </span>
    </div>
  );
}

const extremes = (pts: { t: number; v: number }[]) =>
  pts.reduce((m, p) => ({ hi: p.v > m.hi.v ? p : m.hi, lo: p.v < m.lo.v ? p : m.lo }), { hi: pts[0], lo: pts[0] });

/** Outdoor: the last 12 hours from the patio probe (history, like Indoor), "Now" at the right. */
export function OutdoorSheet({ onClose }: { onClose: () => void }) {
  const now = useNumber(E.outdoorTemp);
  const pts = useHourlyHistory(E.outdoorTemp, 12) ?? [];
  const ex = pts.length ? extremes(pts) : undefined;
  return (
    <ChartSheet
      extra={<OutdoorExtra />}
      title="Outdoor"
      sub="Last 12 hours"
      onClose={onClose}
      stats={[
        { name: 'Now', value: now === undefined ? '–' : `${d1(now)}°`, colour: now === undefined ? undefined : tempColour(now) },
        { name: <>{up}{ex ? hhmm00(ex.hi.t) : 'High'}</>, value: ex ? `${d1(ex.hi.v)}°` : '–', colour: ex && tempColour(ex.hi.v) },
        { name: <>{down}{ex ? hhmm00(ex.lo.t) : 'Low'}</>, value: ex ? `${d1(ex.lo.v)}°` : '–', colour: ex && tempColour(ex.lo.v) },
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
  const rooms = E.rooms.map((r) => ({ ...r, now: useNumber(r.temp), hum: useNumber(r.humidity), hist: useHourlyHistory(r.temp, 12), humHist: useHourlyHistory(r.humidity, 12) }));
  const sel = rooms[pick];
  const pts = sel.hist ?? [];
  const ex = pts.length ? extremes(pts) : undefined;
  return (
    <ChartSheet
      extra={<IndoorExtra rooms={rooms} />}
      title="Indoor"
      sub={`${sel.name} · last 12 hours`}
      onClose={onClose}
      stats={[
        ...rooms.map((r, i) => ({
          name: r.name,
          value: (
            <>
              {r.now === undefined ? '–' : `${d1(r.now)}°`}
              {r.hum !== undefined && (
                // humidity on its own small line, so the temperature keeps the tile's full width
                <div style={{ display: 'flex', alignItems: 'center', gap: 3, fontSize: 13, fontWeight: 500, color: c.label, letterSpacing: 0, marginTop: 2 }}>
                  <Icon path={mdiWaterOutline} size={13} color={c.forecastIcon} />
                  {Math.round(r.hum)}%
                </div>
              )}
            </>
          ),
          colour: r.now === undefined ? undefined : tempColour(r.now),
          onPick: () => setPick(i),
          picked: i === pick,
        })),
        {
          name: '',
          value: '',
          // Two short lines so both values fit with their decimal
          body: (
            <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 2, height: '100%', fontSize: 17, fontWeight: 600, lineHeight: 1.2, ...num }}>
              {[
                [up, 'High', ex?.hi.v],
                [down, 'Low', ex?.lo.v],
                // arrows only (no words) so the values fit in an equal-width tile
              ].map(([icon, word, v]) => (
                <div key={word as string} className="ellipsis" style={{ color: typeof v === 'number' ? tempColour(v) : c.text }}>
                  <span aria-label={word as string}>{icon}</span>
                  {typeof v === 'number' ? `${d1(v)}°` : '–'}
                </div>
              ))}
            </div>
          ),
        },
      ]}
    >
      <Legend />
      {pts.length > 1 && (
        <TempChart
          pts={pts}
          nowAt={pts.length - 1}
          // humidity per hour, matched to the temperature hours
          humidity={sel.humHist && pts.map((p) => sel.humHist!.find((h) => h.t === p.t)?.v ?? NaN).every(Number.isFinite) ? pts.map((p) => sel.humHist!.find((h) => h.t === p.t)!.v) : undefined}
          aria={`${sel.name} temperature and humidity, last 12 hours`}
        />
      )}
    </ChartSheet>
  );
}

/** Electricity: now, next hour, lowest (with its hour); bars coloured by price. */
export function PriceSheet({ onClose }: { onClose: () => void }) {
  const { now, next, lowest, priceColour } = usePriceSlots();
  const v = (x?: number) => (x === undefined ? '–' : <>{x}{unit(' c')}</>);
  return (
    <ChartSheet
      extra={<PriceExtra />}
      title="Electricity"
      sub="Next 12 hours"
      onClose={onClose}
      stats={[
        { name: 'Now', value: v(now), colour: now === undefined ? undefined : priceColour(now) },
        { name: 'Next hour', value: v(next), colour: next === undefined ? undefined : priceColour(next) },
        { name: <>{down}{lowest ? hhmm00(lowest.t) : 'Lowest'}</>, value: v(lowest?.cents), colour: lowest && priceColour(lowest.cents), wide: true },
      ]}
    >
      <PriceChart labelEvery={LABEL_EVERY} />
    </ChartSheet>
  );
}

/* ------------------------------------------------------------------ */
/* MOCKUP (layout-mock): details under the charts                      */
/* ------------------------------------------------------------------ */

const tile = { borderRadius: P.surface, background: c.area, minWidth: 0 } as const;
const WEEKDAY = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/** Outdoor: the next 12 hours (every other hour) and the coming days with a high/low range bar. */
function OutdoorExtra() {
  const hourly = useHourlyForecast(E.weather) ?? [];
  const daily = (useDailyForecast(E.weather) ?? []).slice(1, 4);
  const isNight = useIsNight();
  const hours = hourly.filter((_, i) => i % 2 === 1).slice(0, 6);
  const lows = daily.map((d) => d.templow ?? d.temperature);
  const lo = Math.min(...lows);
  const hi = Math.max(...daily.map((d) => d.temperature));
  return (
    <>
      <Section title="Next 12 hours">
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, minmax(0, 1fr))', gap: 6 }}>
          {hours.map((f) => {
            const at = new Date(f.datetime);
            return (
              <div key={f.datetime} style={{ ...tile, padding: '7px 0', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3 }}>
                <span style={{ fontSize: 12, color: c.label }}>{String(at.getHours()).padStart(2, '0')}</span>
                <Icon path={conditionIcon(f.condition, at, isNight(at))} size={20} color={c.forecastIcon} />
                <span style={{ fontSize: 15, fontWeight: 600, color: tempColour(f.temperature), ...num }}>{fmtTemp(f.temperature)}°</span>
              </div>
            );
          })}
        </div>
      </Section>
      <Section title="Coming days">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {daily.map((d) => {
            const at = new Date(d.datetime);
            const l = d.templow ?? d.temperature;
            const span = Math.max(hi - lo, 1);
            return (
              <div key={d.datetime} style={{ display: 'grid', gridTemplateColumns: '40px 24px 38px minmax(0, 1fr) 38px', alignItems: 'center', gap: 8, fontSize: 15, ...num }}>
                <span style={{ color: c.textSoft }}>{WEEKDAY[at.getDay()]}</span>
                <Icon path={conditionIcon(d.condition, at, false)} size={20} color={c.forecastIcon} />
                <span style={{ textAlign: 'right', color: tempColour(l) }}>{fmtTemp(l)}°</span>
                <span style={{ position: 'relative', height: 6, borderRadius: 3, background: c.area }}>
                  <span style={{ position: 'absolute', top: 0, bottom: 0, borderRadius: 3, left: `${((l - lo) / span) * 100}%`, width: `${Math.max(((d.temperature - l) / span) * 100, 6)}%`, background: `linear-gradient(90deg, ${tempColour(l)}, ${tempColour(d.temperature)})` }} />
                </span>
                <span style={{ color: tempColour(d.temperature) }}>{fmtTemp(d.temperature)}°</span>
              </div>
            );
          })}
        </div>
      </Section>
    </>
  );
}

type Room = { name: string; now?: number; hum?: number; hist?: { t: number; v: number }[]; humHist?: { t: number; v: number }[] };

/** Indoor: every room side by side — now, 12 h range, humidity, and which way it is heading. */
function IndoorExtra({ rooms }: { rooms: Room[] }) {
  return (
    <Section title="Rooms · last 12 hours">
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        {rooms.map((r) => {
          const ex = r.hist?.length ? extremes(r.hist) : undefined;
          // trend: now vs three hours ago
          const past = r.hist && r.hist.length > 3 ? r.hist[r.hist.length - 4].v : undefined;
          const diff = r.now !== undefined && past !== undefined ? r.now - past : undefined;
          const hx = r.humHist?.length ? extremes(r.humHist) : undefined;
          return (
            <div key={r.name} style={{ ...tile, padding: '10px 12px', display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', rowGap: 6, columnGap: 12, fontSize: 15, ...num }}>
              {/* room name on its own line so it is never cut */}
              <span className="ellipsis" style={{ gridColumn: '1 / -1', color: c.text, fontWeight: 600 }}>{r.name}</span>
              <span style={{ color: c.textSoft, whiteSpace: 'nowrap' }}>
                <span style={{ fontSize: 11, color: c.label, display: 'block' }}>12 h range</span>
                {ex ? `${d1(ex.lo.v)}–${d1(ex.hi.v)}°` : '–'}
              </span>
              <span style={{ color: c.textSoft, whiteSpace: 'nowrap' }}>
                <span style={{ fontSize: 11, color: c.label, display: 'block' }}>Humidity</span>
                {hx ? `${Math.round(hx.lo.v)}–${Math.round(hx.hi.v)} %` : '–'}
              </span>
              <span style={{ color: c.textSoft, whiteSpace: 'nowrap' }}>
                <span style={{ fontSize: 11, color: c.label, display: 'block' }}>Last 3 h</span>
                {diff === undefined ? '–' : (
                  <>
                    <Icon path={Math.abs(diff) < 0.15 ? mdiArrowRight : diff > 0 ? mdiArrowUp : mdiArrowDown} size={13} color={c.label} style={{ verticalAlign: -1, marginRight: 2 }} />
                    {diff > 0 ? '+' : ''}{d1(diff)}°
                  </>
                )}
              </span>
            </div>
          );
        })}
      </div>
    </Section>
  );
}

/** Electricity: every hour's price as a grid, plus the cheapest three-hour window and the average. */
function PriceExtra() {
  const { slots, priceColour } = usePriceSlots();
  const known = slots.filter((s) => s.cents !== undefined) as { t: number; cents: number }[];
  let best: { t: number; avg: number } | undefined;
  for (let i = 0; i + 3 <= known.length; i++) {
    const avg = (known[i].cents + known[i + 1].cents + known[i + 2].cents) / 3;
    if (!best || avg < best.avg) best = { t: known[i].t, avg };
  }
  const avg = known.length ? known.reduce((a, s) => a + s.cents, 0) / known.length : undefined;
  return (
    <>
      <Section title="Hour by hour" right="c/kWh">
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, minmax(0, 1fr))', gap: 6 }}>
          {known.map((s) => (
            <div key={s.t} style={{ ...tile, padding: '6px 0', textAlign: 'center' }}>
              <div style={{ fontSize: 12, color: c.label }}>{String(new Date(s.t).getHours()).padStart(2, '0')}</div>
              <div style={{ fontSize: 17, fontWeight: 600, color: priceColour(s.cents), ...num }}>{s.cents}</div>
            </div>
          ))}
        </div>
      </Section>
      <div style={{ display: 'grid', gridTemplateColumns: '1.4fr 1fr', gap: 8 }}>
        <div style={{ ...tile, padding: '10px 12px' }}>
          <div style={{ fontSize: 12, color: c.label }}>Cheapest 3 hours</div>
          <div style={{ fontSize: 20, fontWeight: 600, ...num }}>
            {best ? `${hhmm00(best.t)}–${hhmm00(best.t + 3 * 3600_000)}` : '–'}
          </div>
          {best && <div style={{ fontSize: 13, color: priceColour(Math.round(best.avg)) }}>avg {best.avg.toFixed(1)} c</div>}
        </div>
        <div style={{ ...tile, padding: '10px 12px' }}>
          <div style={{ fontSize: 12, color: c.label }}>Average, next {known.length} h</div>
          <div style={{ fontSize: 20, fontWeight: 600, color: avg === undefined ? c.text : priceColour(Math.round(avg)), ...num }}>{avg === undefined ? '–' : avg.toFixed(1)} {unit('c')}</div>
        </div>
      </div>
    </>
  );
}
