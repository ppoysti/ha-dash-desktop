/**
 * Wall, left column ("Nordic Night", concept board Main, 30 Nov): the clock on the weather
 * picture, the outdoor card, and the Indoor and Electricity tiles. The electricity chart and the
 * system status open as sheets over the column (see Wall.tsx).
 */
import { mdiArrowDown, mdiArrowUp, mdiChevronRight, mdiLightningBolt, mdiWrenchOutline, mdiThermometer, mdiWaterOutline } from '@mdi/js';
import { Dot, Icon } from '../ui';
import { alpha, c, tempColour } from '../tokens';
import { E } from '../entities';
import { useEntity, useNumber } from '../hass';
import { useDailyForecast, useHourlyForecast } from '../data';
import { useNow, useClockSize } from '../sections/Clock';
import { CONDITION, conditionIcon, fmtTemp, toMs } from '../sections/Weather';
import { useStatusSummary } from '../sections/Maintenance';
import { hhmm00, PriceChart, usePriceSlots } from '../sections/Price';
import { useIsNight, useScene, wallScene } from '../scene';
import { lbl, num, P, PBtn, PCard } from '../phone/ui';

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

/** Clock card: the weather picture with the date, the status pill (opens System status) and the clock. */
export function Hero({ offlineSince, onStatus }: { offlineSince?: number; onStatus: () => void }) {
  const now = useNow();
  const scene = useScene();
  const { statusWord, statusColour, m } = useStatusSummary();
  // Clock: 88 px, smaller on narrow screens so it stays left of the picture's art area
  const { ref, probe, px } = useClockSize(0.7);
  const size = Math.min(88, px);
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  const offlineMin = offlineSince ? Math.max(0, Math.floor((now.getTime() - offlineSince) / 60000)) : 0;
  const ok = !m.issues;

  return (
    <section
      ref={ref as React.RefObject<HTMLElement>}
      style={{
        position: 'relative',
        flex: '0 1 272px',
        minHeight: 196,
        borderRadius: P.card,
        overflow: 'hidden',
        background: scene.sky,
        padding: 16,
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 360 272"
        preserveAspectRatio="xMidYMax slice"
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
        }}
        dangerouslySetInnerHTML={{
          __html: wallScene(scene.group, scene.day, scene.cold),
        }}
      />
      <div
        style={{
          position: 'relative',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 8,
        }}
      >
        {offlineSince ? (
          <div
            style={{
              fontSize: 18,
              fontWeight: 600,
              color: c.amber,
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              whiteSpace: 'nowrap',
            }}
          >
            <Dot color={c.amber} />
            Offline · {offlineMin} min
          </div>
        ) : (
          <div className="ellipsis" style={{ fontSize: 18, fontWeight: 500, color: '#dbe2dc' }}>
            {DAYS[now.getDay()]} {now.getDate()}.{now.getMonth() + 1}
          </div>
        )}
        <button
          onClick={onStatus}
          aria-label={`System status: ${statusWord}`}
          style={{
            height: 32,
            borderRadius: 10,
            padding: '0 12px 0 9px',
            background: ok ? 'rgba(8,20,13,.55)' : alpha(statusColour, 22),
            color: ok ? '#dbe2dc' : statusColour,
            display: 'flex',
            alignItems: 'center',
            gap: 6,
            fontSize: 13,
            fontWeight: 600,
            flex: 'none',
            whiteSpace: 'nowrap',
          }}
        >
          <Icon path={mdiWrenchOutline} size={16} color={statusColour} />
          {statusWord}
        </button>
      </div>
      {/* Invisible probe at 100 px, same font settings, for measuring */}
      <span
        ref={probe}
        aria-hidden="true"
        style={{
          position: 'absolute',
          visibility: 'hidden',
          fontSize: 100,
          fontWeight: 600,
          letterSpacing: -2.3,
          whiteSpace: 'nowrap',
          pointerEvents: 'none',
          ...num,
        }}
      >
        88:88
      </span>
      <div
        style={{
          position: 'relative',
          fontSize: size,
          fontWeight: 600,
          letterSpacing: (-2 * size) / 88,
          lineHeight: 1,
          marginTop: 12,
          color: '#ffffff',
          whiteSpace: 'nowrap',
          ...num,
        }}
      >
        {hh}:{mm}
      </div>
    </section>
  );
}

/** Outdoor: temperature, condition, feels like / wind / tomorrow, and the next 5 hours. */
export function Outdoor() {
  const outdoor = useNumber(E.outdoorTemp);
  const w = useEntity(E.weather);
  const forecast = useHourlyForecast(E.weather);
  const daily = useDailyForecast(E.weather);
  const isNight = useIsNight();
  const cond = w?.state ?? '';
  const feels: number | undefined = w?.attributes.apparent_temperature;
  const unit: string | undefined = w?.attributes.wind_speed_unit;
  const wind = toMs(w?.attributes.wind_speed, unit);
  const gust = toMs(w?.attributes.wind_gust_speed, unit);
  const nextHour = Math.ceil(Date.now() / 3600_000) * 3600_000;
  const hours = (forecast ?? []).filter((f) => Date.parse(f.datetime) >= nextHour - 60_000).slice(0, 5);
  const today = new Date().toDateString();
  const tomorrow = (daily ?? []).find((d) => new Date(d.datetime).toDateString() !== today && Date.parse(d.datetime) > Date.now());
  const t = (v: number) => <span style={{ color: tempColour(v), fontWeight: 600 }}>{fmtTemp(v)}°</span>;

  return (
    <PCard style={{ flex: 'none' }}>
      <div
        style={{
          display: 'flex',
          alignItems: 'flex-end',
          justifyContent: 'space-between',
          gap: 12,
        }}
      >
        <div>
          <div style={lbl}>Outdoor</div>
          <div
            style={{
              fontSize: 40,
              fontWeight: 600,
              lineHeight: 1,
              marginTop: 4,
              color: tempColour(outdoor),
              ...num,
              letterSpacing: -1.2,
            }}
          >
            {outdoor === undefined ? '–' : `${fmtTemp(outdoor)}°`}
          </div>
        </div>
        <div
          style={{
            textAlign: 'right',
            fontSize: 13,
            lineHeight: 1.5,
            color: c.textSoft,
            minWidth: 0,
          }}
        >
          <div
            style={{
              fontSize: 15,
              fontWeight: 600,
              color: c.text,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'flex-end',
              gap: 6,
            }}
          >
            {cond && <Icon path={conditionIcon(cond, new Date(), isNight(new Date()))} size={18} color={c.forecastIcon} />}
            <span className="ellipsis">{CONDITION[cond]?.[0] ?? ''}</span>
          </div>
          <div className="ellipsis">
            {feels !== undefined && <>Feels like {t(feels)}</>}
            {feels !== undefined && wind !== undefined && ' · '}
            {wind !== undefined && `Wind ${gust !== undefined ? `${wind}/${gust}` : wind} m/s`}
          </div>
          {tomorrow && (
            // High / low with ↑ ↓ like the phone
            <div className="ellipsis" style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 3 }}>
              Tomorrow
              <Icon path={mdiArrowUp} size={12} color={c.label} style={{ marginLeft: 3 }} />
              {t(tomorrow.temperature)}
              {tomorrow.templow !== undefined && (
                <>
                  <Icon path={mdiArrowDown} size={12} color={c.label} style={{ marginLeft: 3 }} />
                  {t(tomorrow.templow)}
                </>
              )}
            </div>
          )}
        </div>
      </div>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(5, minmax(0, 1fr))',
          gap: 6,
        }}
      >
        {hours.map((f) => {
          const at = new Date(f.datetime);
          return (
            <div
              key={f.datetime}
              style={{
                borderRadius: P.surface,
                background: c.area,
                padding: '6px 0',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 2,
                minWidth: 0,
              }}
            >
              <span style={{ fontSize: 12, color: c.label }}>{String(at.getHours()).padStart(2, '0')}</span>
              <Icon path={conditionIcon(f.condition, at, isNight(at))} size={20} color={c.forecastIcon} />
              <span
                style={{
                  fontSize: 16,
                  fontWeight: 600,
                  color: tempColour(f.temperature),
                  ...num,
                  letterSpacing: 0,
                }}
              >
                {fmtTemp(f.temperature)}°
              </span>
            </div>
          );
        })}
      </div>
    </PCard>
  );
}

function IndoorRoom({ name, temp, humidity }: { name: string; temp: string; humidity: string }) {
  const t = useNumber(temp);
  const h = useNumber(humidity);
  return (
    <div style={{ minWidth: 0 }}>
      <div className="ellipsis" style={{ fontSize: 13, color: c.textSoft }}>
        {name}
      </div>
      <div
        style={{
          display: 'flex',
          alignItems: 'baseline',
          whiteSpace: 'nowrap',
        }}
      >
        <span
          style={{
            fontSize: 30,
            fontWeight: 600,
            lineHeight: 1.1,
            color: tempColour(t),
            ...num,
          }}
        >
          {t === undefined ? '–' : `${fmtTemp(t)}°`}
        </span>
        {h !== undefined && (
          <span
            style={{
              // Pushed to the right edge so both rooms' humidity lines up; the drop sits close to its number
              display: 'inline-flex',
              alignItems: 'center',
              gap: 3,
              marginLeft: 'auto',
              paddingLeft: 8,
              fontSize: 14,
              color: c.label,
              ...num,
              letterSpacing: 0,
            }}
          >
            <Icon path={mdiWaterOutline} size={14} color={c.forecastIcon} />
            {Math.round(h)}%
          </span>
        )}
      </div>
    </div>
  );
}

/** Indoor card: temperature and humidity per room (humidity right-aligned). */
export function Indoor() {
  return (
    <PCard style={{ gap: 8, minHeight: 0, overflow: 'hidden' }}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
        }}
      >
        <span style={lbl}>Indoor</span>
        <Icon path={mdiThermometer} size={18} color={c.tempWarm} />
      </div>
      {E.rooms.map((r) => (
        <IndoorRoom key={r.key} name={r.name} temp={r.temp} humidity={r.humidity} />
      ))}
    </PCard>
  );
}

/** Electricity tile: price now, a mini chart of the next 12 h, next hour and lowest. Tap → chart sheet. */
export function Electricity({ onOpen }: { onOpen: () => void }) {
  const { slots, now, next, lowest, hi, lo, priceColour } = usePriceSlots();
  return (
    <button
      onClick={onOpen}
      aria-label="Open electricity prices"
      style={{
        background: c.card,
        border: `1px solid ${c.hairline}`,
        borderRadius: P.card,
        padding: 16,
        display: 'flex',
        flexDirection: 'column',
        gap: 6,
        textAlign: 'left',
        minWidth: 0,
        minHeight: 0,
        overflow: 'hidden',
      }}
    >
      <span
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          width: '100%',
        }}
      >
        <span style={lbl}>Electricity</span>
        <Icon path={mdiLightningBolt} size={18} color={now === undefined ? c.icon : priceColour(now)} />
      </span>
      <span style={{ display: 'flex', alignItems: 'baseline', gap: 6 }}>
        <span
          style={{
            fontSize: 40,
            fontWeight: 600,
            lineHeight: 1,
            color: now === undefined ? c.text : priceColour(now),
            ...num,
          }}
        >
          {now ?? '–'}
        </span>
        <span style={{ fontSize: 14, color: c.label }}>c/kWh</span>
      </span>
      <span
        style={{
          display: 'flex',
          alignItems: 'flex-end',
          gap: 2,
          height: 18,
          width: '100%',
          marginTop: 'auto',
          flex: 'none',
        }}
      >
        {slots.map((s) => (
          <span
            key={s.t}
            style={{
              flex: 1,
              height: s.cents === undefined ? 2 : `${Math.max(15, ((s.cents - lo) / Math.max(hi - lo, 1)) * 100)}%`,
              borderRadius: 2,
              background: s.cents === undefined ? c.ring : priceColour(s.cents),
            }}
          />
        ))}
        <Icon path={mdiChevronRight} size={14} color={c.label} style={{ flex: 'none', marginLeft: 4, alignSelf: 'center' }} />
      </span>
      <span
        style={{
          fontSize: 13,
          lineHeight: 1.5,
          color: c.textSoft,
          whiteSpace: 'nowrap',
        }}
      >
        {next !== undefined && (
          <span style={{ display: 'block' }}>
            Next hour <b style={{ color: priceColour(next), fontWeight: 600 }}>{next} c</b>
          </span>
        )}
        {lowest && (
          <span style={{ display: 'block' }}>
            Lowest <b style={{ color: priceColour(lowest.cents), fontWeight: 600 }}>{lowest.cents} c</b> · {hhmm00(lowest.t)}
          </span>
        )}
      </span>
    </button>
  );
}

/** Sheet over the outdoor/indoor/electricity area: the next 12 h as a chart. */
export function PriceSheet({ onClose }: { onClose: () => void }) {
  const { now, next, lowest, priceColour } = usePriceSlots();
  const stats = [
    { name: 'Now', v: now },
    { name: 'Next hour', v: next, t: undefined },
    { name: lowest ? `Lowest ${hhmm00(lowest.t)}` : 'Lowest', v: lowest?.cents },
  ];
  return (
    <PCard className="fade" style={{ position: 'absolute', inset: 0, zIndex: 5 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 20, fontWeight: 600 }}>Electricity</div>
          <div className="ellipsis" style={{ fontSize: 13, color: c.label }}>Next 12 hours</div>
        </div>
        <PBtn onClick={onClose} style={{ width: 88, flex: 'none' }}>
          Close
        </PBtn>
      </div>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1.45fr)', // Lowest also carries its hour
          gap: 8,
        }}
      >
        {stats.map((s) => (
          <div
            key={s.name}
            style={{
              borderRadius: P.surface,
              background: c.area,
              padding: '10px 10px',
              minWidth: 0,
            }}
          >
            {/* The lowest hour's time goes in the label, so the value is just the price and always fits */}
            <div className="ellipsis" style={{ fontSize: 12, color: c.label }}>{s.name}</div>
            <div
              className="ellipsis"
              style={{
                fontSize: 24,
                fontWeight: 600,
                lineHeight: 1.15,
                marginTop: 2,
                color: s.v === undefined ? c.text : priceColour(s.v),
                ...num,
              }}
            >
              {s.v === undefined ? '–' : s.v}
              <span style={{ fontSize: 13, color: c.label, fontWeight: 500, letterSpacing: 0 }}> c</span>
            </div>
          </div>
        ))}
      </div>
      <div
        style={{
          flex: 1,
          minHeight: 0,
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        <PriceChart />
      </div>
    </PCard>
  );
}
