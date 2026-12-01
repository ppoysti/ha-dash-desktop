/**
 * Line chart (mockup alternative to BarChart): a smooth curve (temperatures) or hourly steps
 * (prices), coloured along its height by value, a soft fill underneath, faint guide lines at the
 * scale values, the current point marked with a dot. Same frame as BarChart: scale on the left,
 * hour labels below. The SVG stretches to the box (non-scaling strokes); dots are HTML so they
 * stay round.
 */
import { useId } from 'react';
import { alpha, c } from '../tokens';

export interface LinePoint {
  v: number;
  label?: string;
}

export function LineChart({
  pts,
  lo,
  hi,
  scale,
  colourAt,
  nowAt,
  step = false,
  labelWidth = 40,
  aria,
}: {
  pts: LinePoint[];
  lo: number;
  hi: number;
  /** Scale labels, top → bottom (2 or 3). */
  scale: string[];
  /** Colour for a value (temperature / price colour). */
  colourAt: (v: number) => string;
  nowAt: number;
  /** Hourly steps (prices) instead of a smooth curve. */
  step?: boolean;
  labelWidth?: number;
  aria: string;
}) {
  const id = useId().replace(/:/g, '');
  const n = pts.length;
  const pad = 0.08; // keep the line off the very top and bottom
  const y = (v: number) => 100 - (pad + ((v - lo) / Math.max(hi - lo, 1e-6)) * (1 - 2 * pad)) * 100;
  // Smooth: points at slot centres; steps: each hour spans its slot
  const x = (i: number) => ((i + 0.5) / n) * 100;
  let d = '';
  if (step) {
    pts.forEach((p, i) => {
      const x0 = (i / n) * 100;
      const x1 = ((i + 1) / n) * 100;
      d += `${i ? 'L' : 'M'}${x0},${y(p.v)} L${x1},${y(p.v)} `;
    });
  } else {
    // Monotone-ish cubic: control points a third of the way, flattened at turns
    pts.forEach((p, i) => {
      if (!i) return void (d = `M${x(0)},${y(p.v)}`);
      const a = pts[i - 1];
      const dx = (x(i) - x(i - 1)) / 3;
      d += ` C${x(i - 1) + dx},${y(a.v)} ${x(i) - dx},${y(p.v)} ${x(i)},${y(p.v)}`;
    });
  }
  const first = step ? 0 : x(0);
  const last = step ? 100 : x(n - 1);
  const area = `${d} L${last},100 L${first},100 Z`;
  // Vertical gradient: colour of the value at each height
  const stops = [0, 0.25, 0.5, 0.75, 1].map((f) => ({ off: f, col: colourAt(hi - (hi - lo) * f) }));
  const now = pts[nowAt];
  const nowX = step ? ((nowAt + 0.5) / n) * 100 : x(nowAt);
  const guides = scale.map((_, i) => (scale.length === 1 ? 50 : pad * 100 + (i / (scale.length - 1)) * (100 - 2 * pad * 100)));

  return (
    <div role="img" aria-label={aria} style={{ flex: 1, minHeight: 0, display: 'flex', gap: 6 }}>
      {/* Scale: labels sit on the same heights as the guide lines */}
      <div style={{ width: labelWidth, flex: 'none', position: 'relative', marginBottom: 20, fontSize: 12, color: c.label, fontVariantNumeric: 'tabular-nums' }}>
        {scale.map((s, i) => (
          <span key={i} style={{ position: 'absolute', left: 0, top: `${guides[i]}%`, transform: 'translateY(-50%)', whiteSpace: 'nowrap' }}>
            {s}
          </span>
        ))}
      </div>
      <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
        <div style={{ flex: 1, minHeight: 0, position: 'relative' }}>
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" width="100%" height="100%" style={{ position: 'absolute', inset: 0, overflow: 'visible' }}>
            <defs>
              <linearGradient id={`l${id}`} x1="0" y1={y(hi)} x2="0" y2={y(lo)} gradientUnits="userSpaceOnUse">
                {stops.map((s) => (
                  <stop key={s.off} offset={s.off} stopColor={s.col} />
                ))}
              </linearGradient>
              <linearGradient id={`f${id}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor={colourAt(hi)} stopOpacity={0.22} />
                <stop offset="1" stopColor={colourAt(lo)} stopOpacity={0.02} />
              </linearGradient>
            </defs>
            {guides.map((g, i) => (
              <line key={i} x1="0" x2="100" y1={g} y2={g} stroke={c.hairline} strokeWidth={1} vectorEffect="non-scaling-stroke" />
            ))}
            <path d={area} fill={`url(#f${id})`} />
            <path d={d} fill="none" stroke={`url(#l${id})`} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
            {/* Now: a faint vertical marker */}
            <line x1={nowX} x2={nowX} y1={y(now.v)} y2={100} stroke={alpha(colourAt(now.v), 40)} strokeWidth={1.5} strokeDasharray="3 3" vectorEffect="non-scaling-stroke" />
          </svg>
          <span
            style={{
              position: 'absolute',
              left: `${nowX}%`,
              top: `${y(now.v)}%`,
              width: 12,
              height: 12,
              borderRadius: '50%',
              background: colourAt(now.v),
              boxShadow: `0 0 0 3px ${c.card}, 0 0 0 6px ${alpha(colourAt(now.v), 30)}`,
              transform: 'translate(-50%, -50%)',
            }}
          />
        </div>
        <div style={{ height: 20, display: 'flex', alignItems: 'flex-end', fontSize: 12, color: c.label }}>
          {pts.map((p, i) => (
            <span key={i} style={{ flex: 1, textAlign: 'center', whiteSpace: 'nowrap' }}>
              {p.label ?? ''}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
