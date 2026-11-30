/**
 * Climate tab (right panel default): the kitchen AC card and the indoor room rows,
 * plus the AC settings sub-view. Option lists below map HA's values to the labels shown.
 */
import {
  mdiAirConditioner,
  mdiArrowOscillating,
  mdiBedKing,
  mdiChevronLeft,
  mdiChevronRight,
  mdiFan,
  mdiFire,
  mdiMinus,
  mdiPlus,
  mdiPower,
  mdiSleep,
  mdiSnowflake,
  mdiTelevision,
  mdiThermostatAuto,
  mdiWaterPercent,
} from '@mdi/js';
import { Area, Button, Icon } from '../ui';
import { BarChart, hourLabel } from '../ui/BarChart';
import { c, space, tempColour } from '../tokens';
import { E } from '../entities';
import { useCall, useEntity, useNumber } from '../hass';
import { useHourlyHistory } from '../data';
import { fmtTemp } from './Weather';

export const MODES: [string, string][] = [
  ['heat', 'Heat'],
  ['cool', 'Cool'],
  ['auto', 'Auto'],
  ['dry', 'Dry'],
  ['fan_only', 'Fan'],
];
export const FANS: [string, string][] = [
  ['auto', 'Auto'],
  ['low', 'Low'],
  ['medium', 'Medium'],
  ['high', 'High'],
  ['turbo', 'Turbo'],
];
export const SWINGS: [string, string][] = [
  ['off', 'Off'],
  ['vertical', 'Vertical'],
  ['both', 'Both'],
];
export const PRESETS: [string, string][] = [
  ['none', 'None'],
  ['sleep', 'Sleep'],
  ['quiet', 'Quiet'],
  ['smart', 'Smart'],
  ['speed', 'Speed'],
];
const label = (list: [string, string][], v: string | undefined) => list.find(([k]) => k === v)?.[1] ?? v ?? '';

/** AC state plus the meta lines for its header (mode, fan, swing, preset — or just "Off"). */
export function useAc() {
  const e = useEntity(E.ac);
  const on = !!e && e.state !== 'off' && e.state !== 'unavailable';
  const a = e?.attributes ?? {};
  const meta = on
    ? [
        { t: label(MODES, e!.state), color: c.textSoft },
        { t: `Fan ${label(FANS, a.fan_mode).toLowerCase()}`, color: c.label },
        { t: `Swing ${label(SWINGS, a.swing_mode).toLowerCase()}`, color: c.label },
        ...(a.preset_mode && a.preset_mode !== 'none' ? [{ t: label(PRESETS, a.preset_mode), color: c.label }] : []),
      ]
    : [{ t: 'Off', color: c.label }];
  // For the card headers: "Heating" etc. and "Fan auto · Swing vertical" (also shown while off, so the header keeps its height)
  const STATE: Record<string, string> = { heat: 'Heating', cool: 'Cooling', auto: 'Auto', heat_cool: 'Auto', dry: 'Drying', fan_only: 'Fan only' };
  const stateWord = on ? (STATE[e!.state] ?? 'On') : 'Off';
  const stateColour = !on ? c.label : e!.state === 'heat' ? c.tempWarm : e!.state === 'cool' ? c.tempCold : c.text;
  const settings = [a.fan_mode && `Fan ${label(FANS, a.fan_mode).toLowerCase()}`, a.swing_mode && `Swing ${label(SWINGS, a.swing_mode).toLowerCase()}`].filter(Boolean).join(' · ');
  return { e, on, a, meta, mode: on ? e!.state : undefined, stateWord, stateColour, settings };
}

/** Climate tab: AC card on top, then Living room / Bedroom rows. */
export function ClimateMain({ onMore }: { onMore: () => void }) {
  const call = useCall();
  const { on, a, meta, mode } = useAc();
  const target: number | undefined = a.temperature;
  const step: number = a.target_temp_step ?? 1;
  const setTemp = (d: number) => {
    if (target === undefined) return;
    const v = Math.min(a.max_temp ?? 30, Math.max(a.min_temp ?? 16, target + d * step));
    call('climate.set_temperature', E.ac, { temperature: v });
  };

  return (
    <div className="appear" style={{ display: 'flex', flexDirection: 'column', gap: space.gap, flex: 1, minHeight: 0 }}>
      <Area style={{ display: 'flex', flexDirection: 'column', gap: space.gap, flex: 'none' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: space.iconText, fontSize: 13, color: c.label }}>
              <Icon path={mdiAirConditioner} />
              AC
            </div>
            <div style={{ marginTop: 2, fontSize: 32, fontWeight: 600, letterSpacing: -1, lineHeight: 1.1, color: tempColour(target) }}>
              {target === undefined ? '–' : fmtTemp(target)}
              <span className="unit" style={{ fontSize: 16 }}>
                °C
              </span>
            </div>
          </div>
          <div style={{ textAlign: 'right', display: 'flex', flexDirection: 'column', gap: 2, fontSize: 13 }}>
            {meta.map((m) => (
              <div key={m.t} style={{ color: m.color }}>
                {m.t}
              </div>
            ))}
          </div>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: space.gap }}>
          <Button inArea label="Lower target temperature" onClick={() => setTemp(-1)}>
            <Icon path={mdiMinus} size={20} color={c.textSoft} />
          </Button>
          <Button inArea kind={on ? 'on' : 'default'} label={on ? 'Turn AC off' : 'Turn AC on'} onClick={() => call(on ? 'climate.turn_off' : 'climate.turn_on', E.ac)}>
            <Icon path={mdiPower} size={20} color={on ? c.onSelected : c.textSoft} />
          </Button>
          <Button inArea label="Raise target temperature" onClick={() => setTemp(1)}>
            <Icon path={mdiPlus} size={20} color={c.textSoft} />
          </Button>
          <Button inArea onClick={onMore} style={{ gap: 2, paddingLeft: 6 }}>
            More
            <Icon path={mdiChevronRight} color={c.textSoft} />
          </Button>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: space.gap }}>
          {(
            [
              ['heat', 'Heat', mdiFire],
              ['cool', 'Cool', mdiSnowflake],
              ['auto', 'Auto', mdiThermostatAuto],
            ] as const
          ).map(([id, name, icon]) => {
            const sel = mode === id;
            return (
              <Button key={id} inArea kind={sel ? 'on' : 'default'} onClick={() => call('climate.set_hvac_mode', E.ac, { hvac_mode: id })}>
                <Icon path={icon} color={sel ? c.onSelected : c.textSoft} />
                {name}
              </Button>
            );
          })}
        </div>
      </Area>
      <div style={{ display: 'grid', gridTemplateRows: `repeat(${E.rooms.length}, minmax(0, 1fr))`, gap: space.gap, flex: 1, minHeight: 0 }}>
        {E.rooms.map((r) => (
          <RoomRow key={r.key} name={r.name} icon={r.key === 'bedroom' ? mdiBedKing : mdiTelevision} temp={r.temp} humidity={r.humidity} />
        ))}
      </div>
    </div>
  );
}

/** One room: name, temperature and humidity on the left, 12 h temperature chart on the right. */
function RoomRow({ name, icon, temp, humidity }: { name: string; icon: string; temp: string; humidity: string }) {
  const t = useNumber(temp);
  const h = useNumber(humidity);
  const hist = useHourlyHistory(temp, 12);
  let chart = <div style={{ flex: 1 }} />;
  if (hist && hist.length) {
    let lo = Math.floor(Math.min(...hist.map((p) => p.v)));
    let hi = Math.ceil(Math.max(...hist.map((p) => p.v)));
    if (hi === lo) hi = lo + 1;
    chart = (
      <BarChart
        bars={hist.map((p, i) => {
          const last = i === hist.length - 1;
          return { frac: (p.v - lo) / (hi - lo), colour: tempColour(p.v), now: last, label: hourLabel(p.t, last, hist.length - 1 - i) };
        })}
        hi={`${fmtTemp(hi)}°`}
        lo={`${fmtTemp(lo)}°`}
        side="right"
        labelWidth={24}
        labelGap={8}
        barGap={2}
        aria={`${name}, last 12 hours, ${fmtTemp(lo)}° to ${fmtTemp(hi)}°`}
      />
    );
  }
  return (
    <Area style={{ display: 'flex', alignItems: 'stretch', gap: space.gap }}>
      <div style={{ width: 96, flex: 'none', display: 'flex', flexDirection: 'column', alignSelf: 'center' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: space.iconText, fontSize: 13, color: c.label }}>
          <Icon path={icon} />
          {name}
        </div>
        <div style={{ marginTop: 2, fontSize: 22, fontWeight: 500, whiteSpace: 'nowrap', lineHeight: 1.2, color: tempColour(t) }}>
          {t === undefined ? '–' : fmtTemp(t)}
          <span className="unit">°C</span>
        </div>
        {h !== undefined && (
          <div style={{ marginTop: 4, display: 'flex', alignItems: 'center', gap: space.iconText, fontSize: 13, color: c.label, whiteSpace: 'nowrap' }}>
            <Icon path={mdiWaterPercent} />
            <span style={{ color: c.textSoft }}>
              {Math.round(h)}
              <span className="unit" style={{ fontSize: 13 }}>
                %
              </span>
            </span>
          </div>
        )}
      </div>
      <div style={{ flex: 1, minWidth: 0, display: 'flex' }}>{chart}</div>
    </Area>
  );
}

/** AC settings (More): mode, fan, swing, preset; Back. */
export function AcSettings({ onBack }: { onBack: () => void }) {
  const call = useCall();
  const { on, a, meta, mode } = useAc();
  const rows: { name: string; icon: string; opts: [string, string][]; value: string | undefined; pick: (v: string) => void }[] = [
    { name: 'Mode', icon: mdiThermostatAuto, opts: MODES, value: mode, pick: (v) => call('climate.set_hvac_mode', E.ac, { hvac_mode: v }) },
    { name: 'Fan speed', icon: mdiFan, opts: FANS, value: a.fan_mode, pick: (v) => call('climate.set_fan_mode', E.ac, { fan_mode: v }) },
    { name: 'Swing', icon: mdiArrowOscillating, opts: SWINGS, value: a.swing_mode, pick: (v) => call('climate.set_swing_mode', E.ac, { swing_mode: v }) },
    { name: 'Preset', icon: mdiSleep, opts: PRESETS, value: a.preset_mode, pick: (v) => call('climate.set_preset_mode', E.ac, { preset_mode: v }) },
  ];
  return (
    <div className="appear" style={{ display: 'flex', flexDirection: 'column', gap: space.gap, flex: 1, minHeight: 0 }}>
      <div style={{ display: 'flex', alignItems: 'center', height: 44, flex: 'none' }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: space.iconText, fontSize: 16, fontWeight: 600 }}>
            <Icon path={mdiAirConditioner} />
            AC
          </div>
          <div className="ellipsis" style={{ fontSize: 13, color: c.label }}>
            {on ? meta.map((m) => m.t).join(' · ') : 'Off'}
          </div>
        </div>
      </div>
      <div className="scroll" style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', gap: space.gap }}>
        {rows.map((r) => (
          <Area key={r.name} style={{ display: 'flex', flexDirection: 'column', gap: space.gap, flex: 'none' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: space.iconText, fontSize: 13, color: c.label }}>
              <Icon path={r.icon} />
              {r.name}
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: `repeat(${r.opts.length}, minmax(0, 1fr))`, gap: space.gap }}>
              {r.opts.map(([id, name]) => (
                <Button key={id} inArea kind={r.value === id ? 'on' : 'default'} onClick={() => r.pick(id)} style={{ padding: '0 4px' }}>
                  <span className="ellipsis">{name}</span>
                </Button>
              ))}
            </div>
          </Area>
        ))}
      </div>
      <Button onClick={onBack} style={{ flex: 'none', gap: 4 }}>
        <Icon path={mdiChevronLeft} color={c.textSoft} />
        Back
      </Button>
    </div>
  );
}
