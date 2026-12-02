/** The earlier bar chart (replaced by LineChart in v0.4.7, kept for reference) and hourLabel(), still used by the charts. */
import { alpha, c } from '../tokens';

export interface Bar {
  /** 0–1 position between the chart's low and high. */
  frac: number;
  colour: string;
  /** Full colour for the current hour, 35 % for the rest. */
  now?: boolean;
  label?: string;
}

/**
 * The one chart style used everywhere (decisions log → Charts): rounded bars,
 * past/future at 35 % of their colour, "Now" in full colour, hour labels every 3 h.
 * Low/high labels sit on the left (left column) or right (Climate rows).
 */
export function BarChart({
  bars,
  hi,
  lo,
  mid,
  side = 'left',
  labelWidth,
  labelGap = 6,
  barGap = 3,
  minFrac = 0.06,
  aria,
}: {
  bars: Bar[];
  hi: string;
  lo: string;
  /** Optional value halfway between lo and hi, drawn at its true height. */
  mid?: string;
  side?: 'left' | 'right';
  labelWidth: number;
  labelGap?: number;
  barGap?: number;
  minFrac?: number;
  aria: string;
}) {
  const labels = (
    <div
      style={{
        width: labelWidth,
        flex: 'none',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        fontSize: 12,
        color: c.icon,
        whiteSpace: 'nowrap',
        textAlign: side === 'left' ? 'left' : 'right',
        paddingBottom: 20,
        position: 'relative',
      }}
    >
      <span>{hi}</span>
      {mid !== undefined && (
        <span style={{ position: 'absolute', left: 0, right: 0, bottom: `calc(20px + (100% - 20px) * ${minFrac + 0.5 * (1 - minFrac)})`, transform: 'translateY(50%)' }}>{mid}</span>
      )}
      <span>{lo}</span>
    </div>
  );
  return (
    <div role="img" aria-label={aria} style={{ display: 'flex', gap: labelGap, flex: '1 1 0', minHeight: 0 }}>
      {side === 'left' && labels}
      <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
        <div style={{ display: 'flex', alignItems: 'flex-end', gap: barGap, flex: 1, minHeight: 0 }}>
          {bars.map((b, i) => (
            <div
              key={i}
              style={{
                flex: 1,
                height: `${Math.round((minFrac + Math.max(0, Math.min(1, b.frac)) * (1 - minFrac)) * 100)}%`,
                background: b.now ? b.colour : dim(b.colour),
                borderRadius: 2,
              }}
            />
          ))}
        </div>
        <div style={{ display: 'flex', gap: barGap, marginTop: 6, height: 14, lineHeight: '14px' }}>
          {bars.map((b, i) => (
            <div key={i} style={{ flex: 1, minWidth: 0, fontSize: 12, color: c.icon, whiteSpace: 'nowrap', direction: b.now && i === bars.length - 1 ? 'rtl' : 'ltr' }}>
              {b.label ?? ''}
            </div>
          ))}
        </div>
      </div>
      {side === 'right' && labels}
    </div>
  );
}

/** 35 % of the colour (a 0 ° bar, drawn in white when current, dims to a flat dark grey). */
export function dim(colour: string) {
  if (colour === 'transparent') return colour;
  if (colour === c.text) return c.zeroBar;
  return alpha(colour, 35);
}

/** Hour label every 3rd bar counted from "Now" (so a label never crowds the "Now" bar). */
export function hourLabel(t: number, isNow: boolean, stepsFromNow: number, every = 3) {
  if (isNow) return 'Now';
  return stepsFromNow % every === 0 ? String(new Date(t).getHours()).padStart(2, '0') : '';
}
