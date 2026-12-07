/**
 * Wall, left column ("Nordic Night", concept board Main, 30 Nov): the clock on the weather
 * picture, the outdoor card, and the Indoor and Electricity tiles. The electricity chart and the
 * system status open as sheets over the column (see Wall.tsx).
 */
import type { ReactNode } from 'react';
import { mdiArrowDown, mdiArrowUp, mdiChevronRight, mdiHomeOutline, mdiLightningBolt, mdiPineTree, mdiWrenchOutline, mdiWaterOutline } from '@mdi/js';
import { Dot, Icon } from '../ui';
import { alpha, c, tempColour } from '../tokens';
import { E } from '../entities';
import { useEntity, useNumber } from '../hass';
import { useDailyForecast, useHourlyForecast } from '../data';
import { useNow, useClockSize } from '../sections/Clock';
import { CONDITION, conditionIcon, fmtTemp, toMs } from '../sections/Weather';
import { useStatusSummary } from '../sections/Maintenance';
import { hhmm00, usePriceSlots } from '../sections/Price';
import { useIsNight, useScene, wallArt, wallScene } from '../scene';
import { lbl, num, P, PCard } from '../phone/ui';
import { WarningPill } from './Warnings';

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

/** Clock card: the weather picture with the date, the status pill (opens System status) and the clock. */
export function Hero({ offlineSince, onStatus, onWarnings }: { offlineSince?: number; onStatus: () => void; onWarnings: () => void }) {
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
      {/* Sun / moon / clouds in their own layer, pinned below the status pill (the landscape above is
          cropped from the top on wide, short cards, which used to slide the moon behind the pill) */}
      <svg
        aria-hidden="true"
        viewBox="256 54 104 104"
        style={{ position: 'absolute', top: 52, right: 6, width: '29%', aspectRatio: '1', overflow: 'visible' }}
        dangerouslySetInnerHTML={{ __html: wallArt(scene.group, scene.day) }}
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
      {/* FMI warning, bottom left on the landscape (below the clock) */}
      <div style={{ position: 'absolute', left: 14, right: 14, bottom: 12, display: 'flex' }}>
        <WarningPill onOpen={onWarnings} />
      </div>
    </section>
  );
}

/** Outdoor: temperature, condition, feels like / wind / tomorrow, and the next 5 hours. */
export function Outdoor({ onOpen, extra }: { onOpen?: () => void; extra?: ReactNode }) {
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
    <PCard onClick={onOpen} style={{ flex: 'none', cursor: onOpen ? 'pointer' : undefined }}>
      <div
        style={{
          display: 'flex',
          alignItems: 'flex-end',
          justifyContent: 'space-between',
          gap: 12,
        }}
      >
        <div>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            {/* label icons like Electricity's bolt, tinted by the value they label */}
            <Icon path={mdiPineTree} size={16} color={outdoor === undefined ? c.icon : tempColour(outdoor)} />
            <span style={lbl}>Outdoor</span>
          </span>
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
            {/* opens the outdoor chart: the › sits in this section's top-right corner */}
            {onOpen && <Icon path={mdiChevronRight} size={20} color={c.label} style={{ marginLeft: 2, marginRight: -4 }} />}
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
      {extra}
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
              // Right after the temperature (not pushed to the far edge, where it ran into the next room)
              display: 'inline-flex',
              alignItems: 'center',
              gap: 3,
              marginLeft: 10,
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

/**
 * Outdoor and Indoor in one card. The indoor half is its own tap target
 * (opens the Indoor sheet); the rest of the card opens Outdoor.
 */
export function ClimateCard({ onOutdoor, onIndoor }: { onOutdoor: () => void; onIndoor: () => void }) {
  const living = useNumber(E.rooms[0].temp);
  const indoor = (
    <div
      onClick={(e) => {
        e.stopPropagation();
        onIndoor();
      }}
      style={{ borderTop: `1px solid ${c.hairline}`, paddingTop: 12, display: 'flex', flexDirection: 'column', gap: 6, cursor: 'pointer' }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <Icon path={mdiHomeOutline} size={16} color={living === undefined ? c.icon : tempColour(living)} />
          <span style={lbl}>Indoor</span>
        </span>
        <Icon path={mdiChevronRight} size={20} color={c.label} style={{ marginRight: -4 }} />
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 24 }}>
        {E.rooms.map((r) => (
          <IndoorRoom key={r.key} name={r.name} temp={r.temp} humidity={r.humidity} />
        ))}
      </div>
    </div>
  );
  return <Outdoor onOpen={onOutdoor} extra={indoor} />;
}

/** Electricity as one horizontal strip — Now, Next hour, Cheapest (with its hour). */
export function ElectricityRow({ onOpen }: { onOpen: () => void }) {
  const { now, next, lowest, priceColour } = usePriceSlots();
  const cell = (label: string, v: number | undefined, at?: string) => (
    <div style={{ minWidth: 0 }}>
      <div className="ellipsis" style={{ fontSize: 13, color: c.textSoft }}>
        {label}
      </div>
      <div style={{ whiteSpace: 'nowrap' }}>
        <span style={{ fontSize: 26, fontWeight: 600, lineHeight: 1.1, color: v === undefined ? c.text : priceColour(v), ...num }}>{v ?? '–'}</span>
        <span style={{ fontSize: 13, color: c.label, marginLeft: 3 }}>c</span>
        {/* the cheapest hour goes after its price, so the label stays one short word */}
        {at && <span style={{ fontSize: 13, color: c.label, marginLeft: 8, ...num, letterSpacing: 0 }}>{at}</span>}
      </div>
    </div>
  );
  return (
    <PCard onClick={onOpen} style={{ flex: 'none', cursor: 'pointer', gap: 6 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        <Icon path={mdiLightningBolt} size={16} color={now === undefined ? c.icon : priceColour(now)} />
        <span style={{ ...lbl, flex: 1 }}>Electricity</span>
        <Icon path={mdiChevronRight} size={20} color={c.label} style={{ marginRight: -4 }} />
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 16 }}>
        {cell('Now', now)}
        {cell('Next hour', next)}
        {cell('Cheapest', lowest?.cents, lowest && hhmm00(lowest.t))}
      </div>
    </PCard>
  );
}
