/**
 * Phone › Climate tab (Nordic Night): weather (now, feels like/wind, tomorrow, next 5 hours),
 * the indoor rooms, and every AC control on one card. The AC controls dim while it's off;
 * picking a mode turns it on.
 */
import type { ReactNode } from 'react';
import { mdiArrowDown, mdiArrowUp, mdiCalendarArrowRight, mdiThermometerLines, mdiWeatherWindy, mdiBedKingOutline, mdiFan, mdiFire, mdiMinus, mdiPlus, mdiPower, mdiSnowflake, mdiTelevision, mdiThermostatAuto, mdiWaterPercent } from '@mdi/js';
import { Icon } from '../ui';
import { c, tempColour } from '../tokens';
import { E } from '../entities';
import { useCall, useEntity, useNumber } from '../hass';
import { useDailyForecast, useHourlyForecast } from '../data';
import { CONDITION, conditionIcon, fmtTemp, toMs } from '../sections/Weather';
import { FANS, PRESETS, SWINGS, useAc } from '../sections/Climate';
import { Badge, lbl, num, P, PBtn, PCard } from './ui';
import { useIsNight } from '../scene';

export function PhoneClimate() {
  return (
    <>
      <Outdoor />
      <PCard>
        <div style={lbl}>Indoor</div>
        <div style={{ display: 'grid', gridTemplateColumns: `repeat(${E.rooms.length}, minmax(0, 1fr))`, gap: 8 }}>
          {E.rooms.map((r) => (
            <Room key={r.key} name={r.name} icon={r.key === 'bedroom' ? mdiBedKingOutline : mdiTelevision} temp={r.temp} humidity={r.humidity} />
          ))}
        </div>
      </PCard>
      <Ac />
    </>
  );
}

function Outdoor() {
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
  // Tomorrow = the first daily entry that starts after today
  const today = new Date().toDateString();
  const tomorrow = (daily ?? []).find((d) => new Date(d.datetime).toDateString() !== today && Date.parse(d.datetime) > Date.now());

  return (
    <PCard>
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 }}>
        <div style={{ minWidth: 0 }}>
          <div style={lbl}>Outdoor</div>
          <div style={{ marginTop: 2, fontSize: 40, fontWeight: 600, lineHeight: 1.05, color: tempColour(outdoor), ...num, letterSpacing: -1.2 }}>
            {outdoor === undefined ? '–' : fmtTemp(outdoor)}
            <span className="unit" style={{ fontSize: 18 }}>
              °C
            </span>
          </div>
        </div>
        {/* The condition sits under its icon */}
        {cond && (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, minWidth: 0, maxWidth: '50%' }}>
            <Icon path={conditionIcon(cond, new Date(), isNight(new Date()))} size={44} color={c.forecastIcon} />
            <div className="ellipsis" style={{ fontSize: 15, fontWeight: 500, maxWidth: '100%' }}>
              {CONDITION[cond]?.[0] ?? ''}
            </div>
          </div>
        )}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.1fr) minmax(0, 0.95fr) minmax(0, 1.25fr)', gap: 8 }}>
        <Chip icon={mdiThermometerLines} label="Feels like">
          <span style={{ color: feels === undefined ? c.text : tempColour(feels) }}>{feels === undefined ? '–' : `${fmtTemp(feels)}°`}</span>
        </Chip>
        <Chip icon={mdiWeatherWindy} label="Wind">
          {wind === undefined ? '–' : `${gust !== undefined ? `${wind}/${gust}` : wind} m/s`}
        </Chip>
        <Chip icon={mdiCalendarArrowRight} label="Tomorrow">
          {tomorrow ? (
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
              <span style={{ display: 'inline-flex', alignItems: 'center' }} aria-label={`High ${fmtTemp(tomorrow.temperature)}°`}>
                <Icon path={mdiArrowUp} size={13} color={c.label} />
                <span style={{ color: tempColour(tomorrow.temperature) }}>{fmtTemp(tomorrow.temperature)}°</span>
              </span>
              {tomorrow.templow !== undefined && (
                <span style={{ display: 'inline-flex', alignItems: 'center' }} aria-label={`Low ${fmtTemp(tomorrow.templow)}°`}>
                  <Icon path={mdiArrowDown} size={13} color={c.label} />
                  <span style={{ color: tempColour(tomorrow.templow) }}>{fmtTemp(tomorrow.templow)}°</span>
                </span>
              )}
            </span>
          ) : (
            '–'
          )}
        </Chip>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, minmax(0, 1fr))', gap: 6 }}>
        {hours.map((f) => {
          const t = new Date(f.datetime);
          const mm = f.precipitation ? Math.ceil(f.precipitation) : 0;
          return (
            <div key={f.datetime} style={{ height: 96, background: c.area, borderRadius: P.surface, padding: '8px 0', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', minWidth: 0 }}>
              <span style={{ fontSize: 12, color: c.label, ...num, letterSpacing: 0 }}>{String(t.getHours()).padStart(2, '0')}</span>
              <Icon path={conditionIcon(f.condition, t, isNight(t))} size={22} color={c.forecastIcon} />
              <span style={{ fontSize: 15, fontWeight: 600, color: tempColour(f.temperature), whiteSpace: 'nowrap', ...num, letterSpacing: 0 }}>{fmtTemp(f.temperature)}°</span>
              <span style={{ fontSize: 12, color: mm ? c.lightBlue : c.disabled }}>{mm} mm</span>
            </div>
          );
        })}
      </div>
    </PCard>
  );
}

/** Small grey chip under the outdoor reading: icon + label, value below. */
function Chip({ icon, label, children }: { icon: string; label: string; children: ReactNode }) {
  return (
    <div style={{ background: c.area, borderRadius: P.surface, padding: '8px 8px 8px 9px', minWidth: 0 }}>
      <div style={{ ...lbl, fontSize: 12, display: 'flex', alignItems: 'center', gap: 4 }}>
        <Icon path={icon} size={14} />
        <span className="ellipsis">{label}</span>
      </div>
      <div className="ellipsis" style={{ fontSize: 15, fontWeight: 600, color: c.text, marginTop: 3, ...num, letterSpacing: 0 }}>
        {children}
      </div>
    </div>
  );
}

function Room({ name, icon, temp, humidity }: { name: string; icon: string; temp: string; humidity: string }) {
  const t = useNumber(temp);
  const h = useNumber(humidity);
  return (
    <div style={{ background: c.area, borderRadius: P.surface, padding: '10px 12px', minWidth: 0 }}>
      <div style={{ ...lbl, display: 'flex', alignItems: 'center', gap: 6 }}>
        <Icon path={icon} size={16} />
        <span className="ellipsis">{name}</span>
      </div>
      <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 6, marginTop: 4 }}>
        <span style={{ fontSize: 24, fontWeight: 600, lineHeight: 1.1, color: tempColour(t), ...num }}>
          {t === undefined ? '–' : fmtTemp(t)}
          <span className="unit" style={{ fontSize: 14 }}>
            °C
          </span>
        </span>
        {h !== undefined && (
          <span style={{ ...lbl, display: 'flex', alignItems: 'center', gap: 2, ...num, letterSpacing: 0 }}>
            <Icon path={mdiWaterPercent} size={14} />
            {Math.round(h)}%
          </span>
        )}
      </div>
    </div>
  );
}

const STATE_WORD: Record<string, string> = { heat: 'Heating', cool: 'Cooling', auto: 'Auto', dry: 'Drying', fan_only: 'Fan only' };
const MODE_BUTTONS: [string, string, string][] = [
  ['heat', 'Heat', mdiFire],
  ['cool', 'Cool', mdiSnowflake],
  ['auto', 'Auto', mdiThermostatAuto],
  ['dry', 'Dry', mdiWaterPercent],
  ['fan_only', 'Fan', mdiFan],
];

export function Ac({ onClose, style }: { onClose?: () => void; style?: React.CSSProperties } = {}) {
  const call = useCall();
  const { on, a, mode } = useAc();
  const target: number | undefined = a.temperature;
  const step: number = a.target_temp_step ?? 1;
  const setTemp = (d: number) => {
    if (target === undefined) return;
    call('climate.set_temperature', E.ac, { temperature: Math.min(a.max_temp ?? 30, Math.max(a.min_temp ?? 16, target + d * step)) });
  };
  const groups: { name: string; opts: [string, string][]; value?: string; pick: (v: string) => void }[] = [
    { name: 'Fan', opts: FANS, value: a.fan_mode, pick: (v) => call('climate.set_fan_mode', E.ac, { fan_mode: v }) },
    { name: 'Swing', opts: SWINGS, value: a.swing_mode, pick: (v) => call('climate.set_swing_mode', E.ac, { swing_mode: v }) },
    { name: 'Preset', opts: PRESETS, value: a.preset_mode, pick: (v) => call('climate.set_preset_mode', E.ac, { preset_mode: v }) },
  ];
  // − / + as tall as the mode buttons below (60); on the phone the power button matches them
  const big = { height: 60, borderRadius: P.surface, background: c.area, display: 'flex', alignItems: 'center', justifyContent: 'center' } as const;

  return (
    <PCard style={style}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <Badge>
          <Icon path={mdiWeatherWindy} size={20} color={on ? c.text : c.icon} />
        </Badge>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 17, fontWeight: 600 }}>Air conditioner</div>
          <div style={{ ...lbl, marginTop: 1, color: on ? c.textSoft : c.label }}>{on ? (STATE_WORD[mode ?? ''] ?? 'On') : 'Off'}</div>
        </div>
        <button
          onClick={() => call(on ? 'climate.turn_off' : 'climate.turn_on', E.ac)}
          aria-label={on ? 'Turn AC off' : 'Turn AC on'}
          aria-pressed={on}
          style={{ ...(onClose ? { width: P.control, height: P.control, borderRadius: P.btn } : { width: 64, height: 60, borderRadius: P.surface }), background: on ? c.selected : c.area, display: 'flex', alignItems: 'center', justifyContent: 'center', flex: 'none' }}
        >
          <Icon path={mdiPower} size={22} color={on ? c.onSelected : c.textSoft} />
        </button>
        {onClose && (
          <PBtn onClick={onClose} style={{ width: 88, flex: 'none' }}>
            Close
          </PBtn>
        )}
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: P.gap, opacity: on ? 1 : 0.45, transition: 'opacity 150ms ease-out' }}>
        <div style={{ display: 'grid', gridTemplateColumns: '64px minmax(0, 1fr) 64px', alignItems: 'center', gap: 8 }}>
          <button onClick={() => setTemp(-1)} aria-label="Lower target temperature" style={big}>
            <Icon path={mdiMinus} size={24} color={c.textSoft} />
          </button>
          <div style={{ textAlign: 'center' }}>
            <div style={lbl}>Target</div>
            <div style={{ fontSize: 40, fontWeight: 600, lineHeight: 1.05, color: on ? tempColour(target) : c.label, ...num, letterSpacing: -1.2 }}>
              {target === undefined ? '–' : fmtTemp(target)}
              <span className="unit" style={{ fontSize: 18 }}>
                °C
              </span>
            </div>
          </div>
          <button onClick={() => setTemp(1)} aria-label="Raise target temperature" style={big}>
            <Icon path={mdiPlus} size={24} color={c.textSoft} />
          </button>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div style={lbl}>Mode</div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, minmax(0, 1fr))', gap: 6 }}>
            {MODE_BUTTONS.map(([id, name, icon]) => {
              const sel = on && mode === id;
              return (
                <button
                  key={id}
                  aria-pressed={sel}
                  onClick={() => call('climate.set_hvac_mode', E.ac, { hvac_mode: id })}
                  style={{ height: 60, borderRadius: P.surface, background: sel ? c.selected : c.area, color: sel ? c.onSelected : c.textSoft, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 4, fontSize: 12, fontWeight: 500, minWidth: 0 }}
                >
                  <Icon path={icon} size={22} color={sel ? c.onSelected : c.textSoft} />
                  {name}
                </button>
              );
            })}
          </div>
        </div>

        {groups.map((g) => (
          <div key={g.name} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={lbl}>{g.name}</div>
            <div role="radiogroup" aria-label={g.name} style={{ display: 'grid', gridTemplateColumns: `repeat(${g.opts.length}, minmax(0, 1fr))`, gap: 6 }}>
              {g.opts.map(([id, name]) => {
                const sel = on && g.value === id;
                return (
                  <button
                    key={id}
                    role="radio"
                    aria-checked={sel}
                    onClick={() => g.pick(id)}
                    style={{ height: 40, borderRadius: 12, background: sel ? c.selected : c.area, color: sel ? c.onSelected : c.textSoft, fontSize: 13, fontWeight: 500, minWidth: 0, padding: '0 2px' }}
                  >
                    <span className="ellipsis" style={{ display: 'block' }}>
                      {name}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </PCard>
  );
}
