/**
 * Electricity price card (left column): Nord Pool spot price turned into the consumer price
 * (see toCents in data.ts), the current hour and the next 12 h.
 */
import { mdiLightningBoltOutline } from '@mdi/js';
import { Area, Card, Icon } from '../ui';
import { BarChart, hourLabel } from '../ui/BarChart';
import { c, space } from '../tokens';
import { useConfig } from '../config';
import { toCents, useHourlyPrices } from '../data';


/** Price of the current hour in c/kWh and its colour (green / amber / red by the card settings). */
export function usePriceNow(): { cents?: number; colour: string } {
  const { nordpool, price } = useConfig();
  const spot = useHourlyPrices(nordpool.entry, nordpool.area);
  const hourStart = Math.floor(Date.now() / 3600_000) * 3600_000;
  const p = spot?.find((x) => x.start === hourStart);
  const cents = p ? toCents(p.spot, price.vat, price.margin) : undefined;
  const colour = cents === undefined ? c.text : cents < price.green_below ? c.green : cents <= price.amber_up_to ? c.amber : c.red;
  return { cents, colour };
}

/** The next 12 h of prices (current hour first; hours without a published price have no cents). */
export function usePriceSlots() {
  const { nordpool, price } = useConfig();
  const spot = useHourlyPrices(nordpool.entry, nordpool.area);
  const all = spot?.map((p) => ({ start: p.start, cents: toCents(p.spot, price.vat, price.margin) }));
  // Colour by the rounded value: green below `green_below`, amber up to `amber_up_to`, red above (card settings)
  const priceColour = (cents: number) => (cents < price.green_below ? c.green : cents <= price.amber_up_to ? c.amber : c.red);
  const hourStart = Math.floor(Date.now() / 3600_000) * 3600_000;
  const slots = Array.from({ length: 12 }, (_, i) => {
    const t = hourStart + i * 3600_000;
    return { t, cents: all?.find((p) => p.start === t)?.cents };
  });
  const known = slots.filter((s) => s.cents !== undefined) as { t: number; cents: number }[];
  const lowest = known.length ? known.reduce((a, b) => (b.cents < a.cents ? b : a)) : undefined;
  const hi = known.length ? Math.max(...known.map((s) => s.cents)) : 0;
  const lo = known.length ? Math.min(...known.map((s) => s.cents)) : 0;
  return { slots, now: slots[0].cents, next: slots[1].cents, lowest, hi, lo, priceColour };
}

export const hhmm00 = (t: number) => `${String(new Date(t).getHours()).padStart(2, '0')}:00`;

/** The price chart: next 12 h as bars (Price card, and the wall's electricity sheet). */
export function PriceChart() {
  const { slots, hi, lo, priceColour } = usePriceSlots();
  return (
    <BarChart
      bars={slots.map((s, i) => ({
        frac: s.cents === undefined ? -1 /* -1 = no price yet: empty slot */ : (s.cents - lo) / Math.max(hi - lo, 1),
        colour: s.cents === undefined ? 'transparent' : priceColour(s.cents),
        now: i === 0,
        label: hourLabel(s.t, i === 0, i),
      }))}
      hi={String(hi)}
      lo={String(lo)}
      mid={hi - lo >= 2 ? String(Math.round((hi + lo) / 2)) : undefined}
      labelWidth={18}
      barGap={4}
      minFrac={0.08}
      aria={`Electricity price, next 12 hours, ${lo} to ${hi} cents per kWh`}
    />
  );
}

export function Price({ style }: { style?: React.CSSProperties }) {
  const { nordpool, price } = useConfig();
  const spot = useHourlyPrices(nordpool.entry, nordpool.area);
  const all = spot?.map((p) => ({ start: p.start, cents: toCents(p.spot, price.vat, price.margin) }));
  // Colour by the rounded value: green below `green_below`, amber up to `amber_up_to`, red above (card settings)
  const priceColour = (cents: number) => (cents < price.green_below ? c.green : cents <= price.amber_up_to ? c.amber : c.red);
  const hourStart = Math.floor(Date.now() / 3600_000) * 3600_000;

  // Next 12 h starting with the current hour; hours without a published price are empty slots.
  const slots = Array.from({ length: 12 }, (_, i) => {
    const t = hourStart + i * 3600_000;
    return { t, cents: all?.find((p) => p.start === t)?.cents };
  });
  const known = slots.filter((s) => s.cents !== undefined) as { t: number; cents: number }[];
  const now = slots[0].cents;
  const next = slots[1].cents;
  const lowest = known.length ? known.reduce((a, b) => (b.cents < a.cents ? b : a)) : undefined;
  const hi = known.length ? Math.max(...known.map((s) => s.cents)) : 0;
  const lo = known.length ? Math.min(...known.map((s) => s.cents)) : 0;
  const hhmm = (t: number) => `${String(new Date(t).getHours()).padStart(2, '0')}:00`;

  return (
    <Card style={style}>
      <Area style={{ flex: '1 1 auto', display: 'flex', flexDirection: 'column', gap: space.gap }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flex: 'none' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: space.iconText, fontSize: 13, color: c.label }}>
              <Icon path={mdiLightningBoltOutline} />
              Now
            </div>
            <div style={{ marginTop: 2, fontSize: 32, fontWeight: 600, letterSpacing: -1, lineHeight: 1.1, color: now === undefined ? c.text : priceColour(now) }}>
              {now ?? '–'}
              <span className="unit" style={{ fontSize: 16 }}>
                c/kWh
              </span>
            </div>
          </div>
          <div style={{ textAlign: 'right', display: 'flex', flexDirection: 'column', gap: 2, fontSize: 13, color: c.label }}>
            {next !== undefined && (
              <div>
                Next hour <span style={{ color: priceColour(next) }}>{next} c/kWh</span>
              </div>
            )}
            {lowest && (
              <div>
                Lowest <span style={{ color: c.green }}>{lowest.cents} c/kWh</span> · {hhmm(lowest.t)}
              </div>
            )}
          </div>
        </div>
        <BarChart
          bars={slots.map((s, i) => ({
            frac: s.cents === undefined ? -1 /* -1 = no price yet: empty slot */ : (s.cents - lo) / Math.max(hi - lo, 1),
            colour: s.cents === undefined ? 'transparent' : priceColour(s.cents),
            now: i === 0,
            label: hourLabel(s.t, i === 0, i),
          }))}
          hi={String(hi)}
          lo={String(lo)}
          labelWidth={18}
          barGap={4}
          minFrac={0.08}
          aria={`Electricity price, next 12 hours, ${lo} to ${hi} cents per kWh`}
        />
      </Area>
    </Card>
  );
}
