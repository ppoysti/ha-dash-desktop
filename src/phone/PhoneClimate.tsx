/**
 * Phone › Climate tab: outdoor conditions with the next 5 hours, the indoor rooms, and every AC
 * control on one card (no More view; no charts). The AC controls dim while it's off; picking a
 * mode turns it on.
 */
import { mdiAirConditioner, mdiBedKingOutline, mdiFan, mdiFire, mdiMinus, mdiPlus, mdiPower, mdiSnowflake, mdiTelevision, mdiThermometer, mdiThermostatAuto, mdiWaterPercent } from '@mdi/js';
import { Area, Card, Icon } from '../ui';
import { c, space, tempColour } from '../tokens';
import { E } from '../entities';
import { useCall, useEntity, useNumber } from '../hass';
import { useHourlyForecast } from '../data';
import { CONDITION, conditionIcon, fmtTemp, toMs } from '../sections/Weather';
import { FANS, PRESETS, SWINGS, useAc } from '../sections/Climate';

const label13 = { display: 'flex', alignItems: 'center', gap: space.iconText, fontSize: 13, color: c.label } as const;

export function PhoneClimate() {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: space.gap }}>
      <Outdoor />
      <Card>
        <div style={{ display: 'grid', gridTemplateColumns: `repeat(${E.rooms.length}, minmax(0, 1fr))`, gap: space.gap }}>
          {E.rooms.map((r) => (
            <Room key={r.key} name={r.name} icon={r.key === 'bedroom' ? mdiBedKingOutline : mdiTelevision} temp={r.temp} humidity={r.humidity} />
          ))}
        </div>
      </Card>
      <Ac />
    </div>
  );
}

function Outdoor() {
  const outdoor = useNumber(E.outdoorTemp);
  const w = useEntity(E.weather);
  const forecast = useHourlyForecast(E.weather);
  const cond = w?.state ?? '';
  const feels: number | undefined = w?.attributes.apparent_temperature;
  const unit: string | undefined = w?.attributes.wind_speed_unit;
  const wind = toMs(w?.attributes.wind_speed, unit);
  const gust = toMs(w?.attributes.wind_gust_speed, unit);
  const nextHour = Math.ceil(Date.now() / 3600_000) * 3600_000;
  const hours = (forecast ?? []).filter((f) => Date.parse(f.datetime) >= nextHour - 60_000).slice(0, 5);

  return (
    <Card>
      <Area style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
        <div>
          <div style={label13}>
            <Icon path={mdiThermometer} />
            Outdoor
          </div>
          <div style={{ marginTop: 2, fontSize: 32, fontWeight: 600, letterSpacing: -1, lineHeight: 1.1, color: tempColour(outdoor) }}>
            {outdoor === undefined ? '–' : fmtTemp(outdoor)}
            <span className="unit" style={{ fontSize: 16 }}>
              °C
            </span>
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
          <div style={{ textAlign: 'right', display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
            <div className="ellipsis" style={{ fontSize: 15, fontWeight: 500 }}>
              {CONDITION[cond]?.[0] ?? ''}
            </div>
            {feels !== undefined && (
              <div style={{ fontSize: 13, color: c.label, whiteSpace: 'nowrap' }}>
                Feels like <span style={{ color: tempColour(feels) }}>{fmtTemp(feels)} °C</span>
              </div>
            )}
            {wind !== undefined && (
              <div style={{ fontSize: 13, color: c.label, whiteSpace: 'nowrap' }}>
                Wind <span style={{ color: c.textSoft }}>{gust !== undefined ? `${wind}/${gust}` : wind} m/s</span>
              </div>
            )}
          </div>
          {cond && <Icon path={conditionIcon(cond, new Date())} size={36} color={c.textSoft} />}
        </div>
      </Area>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, minmax(0, 1fr))', gap: space.gap }}>
        {hours.map((f) => {
          const t = new Date(f.datetime);
          const mm = f.precipitation ? Math.ceil(f.precipitation) : 0;
          return (
            <div key={f.datetime} style={{ height: 100, background: c.area, borderRadius: 12, padding: '8px 0', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', minWidth: 0 }}>
              <span style={{ fontSize: 13, color: c.label }}>{String(t.getHours()).padStart(2, '0')}</span>
              <Icon path={conditionIcon(f.condition, t)} size={24} color={c.forecastIcon} />
              <span style={{ fontSize: 15, fontWeight: 500, color: tempColour(f.temperature), whiteSpace: 'nowrap' }}>{fmtTemp(f.temperature)} °C</span>
              <span style={{ fontSize: 13, color: mm ? c.lightBlue : c.disabled }}>{mm} mm</span>
            </div>
          );
        })}
      </div>
    </Card>
  );
}

function Room({ name, icon, temp, humidity }: { name: string; icon: string; temp: string; humidity: string }) {
  const t = useNumber(temp);
  const h = useNumber(humidity);
  return (
    <Area>
      <div style={label13}>
        <Icon path={icon} />
        <span className="ellipsis">{name}</span>
      </div>
      <div style={{ marginTop: 2, fontSize: 22, fontWeight: 500, lineHeight: 1.2, color: tempColour(t) }}>
        {t === undefined ? '–' : fmtTemp(t)}
        <span className="unit">°C</span>
      </div>
      {h !== undefined && (
        <div style={{ ...label13, marginTop: 2, gap: 4 }}>
          <Icon path={mdiWaterPercent} size={14} />
          {Math.round(h)} %
        </div>
      )}
    </Area>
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

function Ac() {
  const call = useCall();
  const { on, a, mode } = useAc();
  const target: number | undefined = a.temperature;
  const step: number = a.target_temp_step ?? 1;
  const setTemp = (d: number) => {
    if (target === undefined) return;
    call('climate.set_temperature', E.ac, { temperature: Math.min(a.max_temp ?? 30, Math.max(a.min_temp ?? 16, target + d * step)) });
  };
  const groups: { name: string; opts: [string, string][]; value?: string; pick: (v: string) => void }[] = [
    { name: 'Fan speed', opts: FANS, value: a.fan_mode, pick: (v) => call('climate.set_fan_mode', E.ac, { fan_mode: v }) },
    { name: 'Swing', opts: SWINGS, value: a.swing_mode, pick: (v) => call('climate.set_swing_mode', E.ac, { swing_mode: v }) },
    { name: 'Preset', opts: PRESETS, value: a.preset_mode, pick: (v) => call('climate.set_preset_mode', E.ac, { preset_mode: v }) },
  ];
  const big = { height: 56, borderRadius: 12, background: c.controlInArea, display: 'flex', alignItems: 'center', justifyContent: 'center' } as const;

  return (
    <Card>
      <Area style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
        <div style={{ minWidth: 0 }}>
          <div style={label13}>
            <Icon path={mdiAirConditioner} />
            AC
          </div>
          <div style={{ marginTop: 2, fontSize: 22, fontWeight: 600, lineHeight: 1.2, color: on ? c.text : c.label }}>{on ? (STATE_WORD[mode ?? ''] ?? 'On') : 'Off'}</div>
        </div>
        <button
          onClick={() => call(on ? 'climate.turn_off' : 'climate.turn_on', E.ac)}
          aria-label={on ? 'Turn AC off' : 'Turn AC on'}
          style={{ width: 56, height: 44, borderRadius: 12, background: on ? c.selected : c.controlInArea, display: 'flex', alignItems: 'center', justifyContent: 'center', flex: 'none' }}
        >
          <Icon path={mdiPower} size={22} color={on ? c.onSelected : c.textSoft} />
        </button>
      </Area>

      <div style={{ display: 'flex', flexDirection: 'column', gap: space.gap, opacity: on ? 1 : 0.45, transition: 'opacity 150ms ease-out' }}>
        <Area style={{ display: 'grid', gridTemplateColumns: '56px minmax(0, 1fr) 56px', alignItems: 'center', gap: space.gap }}>
          <button onClick={() => setTemp(-1)} aria-label="Lower target temperature" style={big}>
            <Icon path={mdiMinus} size={24} color={c.textSoft} />
          </button>
          <div style={{ textAlign: 'center' }}>
            <div style={{ fontSize: 13, color: c.label }}>Target</div>
            <div style={{ fontSize: 40, fontWeight: 600, letterSpacing: -1, lineHeight: 1.05, color: on ? tempColour(target) : c.label }}>
              {target === undefined ? '–' : fmtTemp(target)}
              <span className="unit" style={{ fontSize: 18 }}>
                °C
              </span>
            </div>
          </div>
          <button onClick={() => setTemp(1)} aria-label="Raise target temperature" style={big}>
            <Icon path={mdiPlus} size={24} color={c.textSoft} />
          </button>
        </Area>

        <Area style={{ display: 'flex', flexDirection: 'column', gap: space.gap }}>
          <div style={{ fontSize: 13, color: c.label }}>Mode</div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, minmax(0, 1fr))', gap: 6 }}>
            {MODE_BUTTONS.map(([id, name, icon]) => {
              const sel = mode === id;
              return (
                <button
                  key={id}
                  aria-pressed={sel}
                  onClick={() => call('climate.set_hvac_mode', E.ac, { hvac_mode: id })}
                  style={{ height: 60, borderRadius: 12, background: sel ? c.selected : c.controlInArea, color: sel ? c.onSelected : c.textSoft, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 4, fontSize: 13, fontWeight: 500, minWidth: 0 }}
                >
                  <Icon path={icon} size={22} color={sel ? c.onSelected : c.textSoft} />
                  {name}
                </button>
              );
            })}
          </div>
        </Area>

        {groups.map((g) => (
          <Area key={g.name} style={{ display: 'flex', flexDirection: 'column', gap: space.gap }}>
            <div style={{ fontSize: 13, color: c.label }}>{g.name}</div>
            <div role="radiogroup" aria-label={g.name} style={{ background: c.canvas, borderRadius: 12, padding: 4, display: 'grid', gridTemplateColumns: `repeat(${g.opts.length}, minmax(0, 1fr))`, gap: 4 }}>
              {g.opts.map(([id, name]) => {
                const sel = on && g.value === id;
                return (
                  <button
                    key={id}
                    role="radio"
                    aria-checked={sel}
                    onClick={() => g.pick(id)}
                    style={{ height: 36, borderRadius: 9, background: sel ? c.selected : 'transparent', color: sel ? c.onSelected : c.textSoft, fontSize: 13, fontWeight: 500, minWidth: 0, padding: '0 2px' }}
                  >
                    <span className="ellipsis" style={{ display: 'block' }}>
                      {name}
                    </span>
                  </button>
                );
              })}
            </div>
          </Area>
        ))}
      </div>
    </Card>
  );
}
