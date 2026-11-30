/**
 * Weather card (left column): outdoor temperature from the patio probe, conditions and wind from
 * the weather entity, a 12 h temperature chart and the next 5 hours of forecast.
 */
import * as mdi from '@mdi/js';
import { Area, Card, Icon } from '../ui';
import { BarChart, hourLabel } from '../ui/BarChart';
import { c, roundTemp, space, tempColour } from '../tokens';
import { E } from '../entities';
import { useEntity, useNumber } from '../hass';
import { useHourlyForecast, useHourlyHistory } from '../data';

export const CONDITION: Record<string, [string, string, string?]> = {
  // condition: [word, day icon, night icon]
  'clear-night': ['Clear', mdi.mdiWeatherNight],
  sunny: ['Sunny', mdi.mdiWeatherSunny, mdi.mdiWeatherNight],
  partlycloudy: ['Partly cloudy', mdi.mdiWeatherPartlyCloudy, mdi.mdiWeatherNightPartlyCloudy],
  cloudy: ['Cloudy', mdi.mdiWeatherCloudy],
  fog: ['Fog', mdi.mdiWeatherFog],
  hail: ['Hail', mdi.mdiWeatherHail],
  lightning: ['Thunder', mdi.mdiWeatherLightning],
  'lightning-rainy': ['Thunderstorm', mdi.mdiWeatherLightningRainy],
  pouring: ['Heavy rain', mdi.mdiWeatherPouring],
  rainy: ['Rain', mdi.mdiWeatherRainy],
  snowy: ['Snow', mdi.mdiWeatherSnowy],
  'snowy-rainy': ['Sleet', mdi.mdiWeatherSnowyRainy],
  windy: ['Windy', mdi.mdiWeatherWindy],
  'windy-variant': ['Windy', mdi.mdiWeatherWindyVariant],
  exceptional: ['Warning', mdi.mdiAlertCircleOutline],
};

/** Fallback night rule (19–07) when no sunrise/sunset is passed in. */
const isNight = (d: Date) => d.getHours() < 7 || d.getHours() >= 19;
export function conditionIcon(cond: string, when: Date, nightNow?: boolean) {
  const [, day, night] = CONDITION[cond] ?? ['', mdi.mdiWeatherCloudy];
  // nightNow: from sun.sun (useIsNight in src/scene.ts) when the caller has it; else the 07–19 rule
  return night && (nightNow ?? isNight(when)) ? night : day;
}

/** "−5" with a real minus sign. */
export const fmtTemp = (t: number) => {
  const r = roundTemp(t);
  return r < 0 ? `−${Math.abs(r)}` : String(r);
};

/** km/h (HA's unit here) → whole m/s. */
export function toMs(v: number | undefined, unit: string | undefined) {
  if (v === undefined) return undefined;
  return Math.round(unit === 'm/s' ? v : v / 3.6);
}

export function Weather({ style }: { style?: React.CSSProperties }) {
  const outdoor = useNumber(E.outdoorTemp);
  const w = useEntity(E.weather);
  const history = useHourlyHistory(E.outdoorTemp, 12);
  const forecast = useHourlyForecast(E.weather);
  const now = new Date();

  const cond = w?.state ?? '';
  const feels: number | undefined = w?.attributes.apparent_temperature;
  const windUnit: string | undefined = w?.attributes.wind_speed_unit;
  const wind = toMs(w?.attributes.wind_speed, windUnit);
  const gust = toMs(w?.attributes.wind_gust_speed, windUnit);

  // Chart: last 12 h, "Now" on the right
  let chart = null;
  if (history && history.length) {
    let lo = Math.floor(Math.min(...history.map((p) => p.v)));
    let hi = Math.ceil(Math.max(...history.map((p) => p.v)));
    if (hi === lo) hi = lo + 1; // scale snaps to whole degrees, at least 1° span
    const bars = history.map((p, i) => {
      const last = i === history.length - 1;
      return { frac: (p.v - lo) / (hi - lo), colour: tempColour(p.v), now: last, label: hourLabel(p.t, last, history.length - 1 - i) };
    });
    chart = (
      <BarChart
        bars={bars}
        hi={`${fmtTemp(hi)}°`}
        lo={`${fmtTemp(lo)}°`}
        labelWidth={30}
        minFrac={0.08}
        aria={`Outdoor temperature, last 12 hours, ${fmtTemp(lo)}° to ${fmtTemp(hi)}°`}
      />
    );
  } else {
    chart = <div style={{ flex: '1 1 0' }} />;
  }

  // Next 5 hours (crosses midnight)
  const nextHour = Math.ceil(Date.now() / 3600_000) * 3600_000;
  // (1 min slack so a forecast stamped just before the hour still counts)
  const hours = (forecast ?? []).filter((f) => Date.parse(f.datetime) >= nextHour - 60_000).slice(0, 5);

  return (
    <Card style={style}>
      <Area style={{ flex: '1 1 auto', display: 'flex', flexDirection: 'column', gap: space.gap }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flex: 'none' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: space.iconText, fontSize: 13, color: c.label }}>
              <Icon path={mdi.mdiThermometer} />
              Outdoor
            </div>
            <div style={{ marginTop: 2, fontSize: 32, fontWeight: 600, letterSpacing: -1, lineHeight: 1.1, color: tempColour(outdoor) }}>
              {outdoor === undefined ? '–' : fmtTemp(outdoor)}
              <span className="unit" style={{ fontSize: 16 }}>
                °C
              </span>
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div style={{ textAlign: 'right', display: 'flex', flexDirection: 'column', gap: 2 }}>
              <div style={{ fontSize: 15, fontWeight: 500 }}>{CONDITION[cond]?.[0] ?? ''}</div>
              {feels !== undefined && (
                <div style={{ fontSize: 13, color: c.label }}>
                  Feels like <span style={{ color: tempColour(feels) }}>{fmtTemp(feels)} °C</span>
                </div>
              )}
              {wind !== undefined && (
                <div style={{ fontSize: 13, color: c.label }}>
                  Wind <span style={{ color: c.textSoft }}>{gust !== undefined ? `${wind}/${gust}` : wind} m/s</span>
                </div>
              )}
            </div>
            {cond && <Icon path={conditionIcon(cond, now)} size={36} color={c.textSoft} />}
          </div>
        </div>
        {chart}
      </Area>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, minmax(0, 1fr))', gap: space.gap, height: 104, flex: 'none' }}>
        {hours.map((f) => {
          const t = new Date(f.datetime);
          const mm = f.precipitation ? Math.ceil(f.precipitation) : 0; // rounded up; only a true 0 shows 0 mm
          return (
            <div
              key={f.datetime}
              style={{ background: c.area, borderRadius: 12, padding: '10px 0', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', minWidth: 0 }}
            >
              <span style={{ fontSize: 13, color: c.label }}>{String(t.getHours()).padStart(2, '0')}</span>
              <Icon path={conditionIcon(f.condition, t)} size={24} color={c.forecastIcon} />
              <span style={{ fontSize: 15, fontWeight: 500, color: tempColour(f.temperature) }}>{fmtTemp(f.temperature)} °C</span>
              <span style={{ fontSize: 13, color: mm ? c.lightBlue : c.disabled }}>{mm} mm</span>
            </div>
          );
        })}
      </div>
    </Card>
  );
}
