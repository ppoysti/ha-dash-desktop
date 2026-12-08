/**
 * FMI weather warnings for the home location, from the FMI Open Data integration's warning-level
 * sensor (config: `weather_warnings: sensor.home_warning_level`). Its `warnings` attribute lists every
 * warning that concerns the place, in force or upcoming, earliest first.
 */
import {
  mdiAlertOutline,
  mdiFire,
  mdiSnowflake,
  mdiSunThermometerOutline,
  mdiCarOutline,
  mdiWeatherLightning,
  mdiWeatherPouring,
  mdiWeatherSunny,
  mdiWeatherWindy,
  mdiWaves,
} from '@mdi/js';
import { Icon } from '../ui';
import { alpha, c } from '../tokens';
import { useConfig } from '../config';
import { useEntity } from '../hass';
import { useNow } from '../sections/Clock';
import { lbl } from '../phone/ui';

export type WarnLevel = 'yellow' | 'orange' | 'red';

export interface Warning {
  id: string;
  type: string;
  level: WarnLevel;
  event?: string;
  headline?: string;
  description?: string;
  impacts?: string;
  onset?: string;
  expires?: string;
}

const RANK: Record<WarnLevel, number> = { yellow: 1, orange: 2, red: 3 };

export const warnColour: Record<WarnLevel, string> = { yellow: c.amber, orange: '#F5924A', red: c.red };

/** Short name per FMI warning type (the pill says "<name> warning"). */
const TYPES: Record<string, { name: string; icon: string }> = {
  wind: { name: 'Wind', icon: mdiWeatherWindy },
  seaWind: { name: 'Sea wind', icon: mdiWeatherWindy },
  thunderstorm: { name: 'Thunder', icon: mdiWeatherLightning },
  seaThunderstorm: { name: 'Thunder', icon: mdiWeatherLightning },
  rain: { name: 'Rain', icon: mdiWeatherPouring },
  trafficWeather: { name: 'Road', icon: mdiCarOutline },
  forestFireWeather: { name: 'Fire', icon: mdiFire },
  grassFireWeather: { name: 'Fire', icon: mdiFire },
  hotWeather: { name: 'Heat', icon: mdiSunThermometerOutline },
  coldWeather: { name: 'Cold', icon: mdiSnowflake },
  uvNote: { name: 'UV', icon: mdiWeatherSunny },
  seaWaveHeight: { name: 'Waves', icon: mdiWaves },
  seaWaterHeightHighWater: { name: 'High water', icon: mdiWaves },
  seaWaterHeightShallowWater: { name: 'Low water', icon: mdiWaves },
  seaIcing: { name: 'Icing', icon: mdiSnowflake },
};
export const warnType = (t: string) => TYPES[t] ?? { name: 'Weather', icon: mdiAlertOutline };

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const hm = (d: Date) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
const sameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString();

/** "15:00", "tomorrow 06:00" or "Wed 06:00", relative to now. */
export function when(iso: string | undefined, now: Date): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  if (sameDay(d, now)) return hm(d);
  const tmr = new Date(now);
  tmr.setDate(now.getDate() + 1);
  return sameDay(d, tmr) ? `tomorrow ${hm(d)}` : `${DAYS[d.getDay()]} ${hm(d)}`;
}

/** End of a warning in force: just the time when it's within a day, else as `when`. */
function until(iso: string, now: Date): string {
  const d = new Date(iso);
  return d.getTime() - now.getTime() < 20 * 3600000 ? hm(d) : when(iso, now);
}

/** Warnings not yet expired, split into in force now and upcoming; each sorted most severe first. */
export function useWarnings(): { now: Warning[]; soon: Warning[] } {
  const entity = useConfig().weather_warnings;
  const s = useEntity(entity ?? '');
  const now = useNow();
  const list = (entity && Array.isArray(s?.attributes.warnings) ? (s.attributes.warnings as Warning[]) : []).filter(
    (w) => w && RANK[w.level] && (!w.expires || new Date(w.expires) > now),
  );
  const active = (w: Warning) => !w.onset || new Date(w.onset) <= now;
  const bySeverity = (a: Warning, b: Warning) => RANK[b.level] - RANK[a.level];
  return { now: list.filter(active).sort(bySeverity), soon: list.filter((w) => !active(w)).sort(bySeverity) };
}

/**
 * Hero pill: the most severe warning in force ("Wind warning", filled in its colour), or else the most
 * severe upcoming one ("Wind tomorrow 06:00", outlined). "+N" when there are more. Nothing without warnings.
 */
export function WarningPill({ onOpen }: { onOpen: () => void }) {
  const { now: active, soon: all } = useWarnings();
  const now = useNow();
  // Upcoming warnings only when they start today or tomorrow (8 Dec: a Friday road warning on Tuesday was too early);
  // the sheet still lists them all.
  const endOfTomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 2);
  const soon = all.filter((w) => !w.onset || new Date(w.onset) < endOfTomorrow);
  const w = active[0] ?? soon[0];
  if (!w) return null;
  const inForce = !!active[0];
  const t = warnType(w.type);
  const col = warnColour[w.level];
  const more = active.length + soon.length - 1;
  const text = inForce ? `${t.name} warning${w.expires ? ` · until ${until(w.expires, now)}` : ''}` : `${t.name} warning ${when(w.onset, now)}`;
  return (
    <button
      onClick={onOpen}
      aria-label={`Weather warnings: ${text}${more > 0 ? ` and ${more} more` : ''}`}
      style={{
        height: 32,
        minWidth: 0,
        borderRadius: 10,
        padding: '0 12px 0 9px',
        // In force: solid in its colour. Upcoming: dark with a coloured outline. Both read on snow and grass.
        background: inForce ? col : 'rgba(8,20,13,.78)',
        boxShadow: inForce ? '0 2px 8px rgba(0,0,0,.25)' : `inset 0 0 0 1.5px ${col}`,
        color: inForce ? c.onSelected : col,
        display: 'flex',
        alignItems: 'center',
        gap: 6,
        fontSize: 13,
        fontWeight: 600,
        whiteSpace: 'nowrap',
      }}
    >
      <Icon path={t.icon} size={16} color={inForce ? c.onSelected : col} />
      <span className="ellipsis" style={{ minWidth: 0 }}>
        {text}
      </span>
      {more > 0 && <span style={{ opacity: 0.8 }}>+{more}</span>}
    </button>
  );
}

/** Sheet body: every warning, in force first, with its time window, impacts and FMI's description. */
export function WarningsList() {
  const { now: active, soon } = useWarnings();
  const now = useNow();
  const row = (w: Warning) => {
    const t = warnType(w.type);
    const col = warnColour[w.level];
    const from = when(w.onset, now);
    const to = when(w.expires, now);
    return (
      <div key={w.id} style={{ background: c.area, borderRadius: 14, padding: '12px 14px', display: 'flex', gap: 12 }}>
        <div style={{ width: 36, height: 36, borderRadius: 10, background: alpha(col, 22), display: 'flex', alignItems: 'center', justifyContent: 'center', flex: 'none' }}>
          <Icon path={t.icon} size={20} color={col} />
        </div>
        <div style={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: 4 }}>
          <div style={{ fontSize: 15, fontWeight: 600, color: col }}>{w.headline || w.event || `${t.name} warning`}</div>
          {(from || to) && (
            <div style={{ fontSize: 13, color: c.textSoft }}>
              {from && to ? `${from} – ${to}` : to ? `Until ${to}` : `From ${from}`}
            </div>
          )}
          {w.impacts && <div style={{ fontSize: 13, color: c.textSoft }}>{w.impacts}</div>}
          {w.description && w.description !== w.headline && <div style={{ fontSize: 13, color: c.label }}>{w.description}</div>}
        </div>
      </div>
    );
  };
  return (
    <div className="scroll" style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', gap: 8 }}>
      {active.length > 0 && <div style={lbl}>In force</div>}
      {active.map(row)}
      {soon.length > 0 && <div style={{ ...lbl, marginTop: active.length ? 8 : 0 }}>Coming up</div>}
      {soon.map(row)}
      {!active.length && !soon.length && <div style={{ fontSize: 15, color: c.label }}>No weather warnings for home.</div>}
      <div style={{ fontSize: 12, color: c.label, marginTop: 'auto', paddingTop: 8 }}>Finnish Meteorological Institute</div>
    </div>
  );
}
