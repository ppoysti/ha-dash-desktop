/**
 * Electricity price: Nord Pool spot price turned into the consumer price (see toCents in data.ts).
 * usePriceSlots() gives the current hour and the next 12 h for the wall tile, the price sheet's
 * chart (PriceChart) and the phone header (usePriceNow).
 */
import { hourLabel } from '../ui/BarChart';
import { LineChart } from '../ui/LineChart';
import { c } from '../tokens';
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

/** The price chart: next 12 h as an hourly stepped line (the wall's electricity sheet). */
export function PriceChart({ labelEvery = 3 }: { labelEvery?: number } = {}) {
  const { slots, hi, lo, priceColour } = usePriceSlots();
  // Hours without a price yet (tomorrow before ~14:00 CET) are left off the end
  const known = slots.filter((s) => s.cents !== undefined);
  if (known.length < 2) return null;
  return (
    <LineChart
      step
      pts={known.map((s, i) => ({ v: s.cents!, label: hourLabel(s.t, i === 0, i, labelEvery) }))}
      vGuideEvery={4}
      lo={lo}
      hi={hi}
      scale={hi - lo >= 2 ? [`${hi} c`, `${Math.round((hi + lo) / 2)} c`, `${lo} c`] : [`${hi} c`, `${lo} c`]}
      colourAt={priceColour}
      nowAt={0}
      labelWidth={30}
      aria={`Electricity price, next 12 hours, ${lo} to ${hi} cents per kWh`}
    />
  );
}

