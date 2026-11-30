/**
 * Calendar (middle column): the next 7 days from the calendars in the card YAML.
 * Layout rules: decisions log → Sections → Calendar.
 */
import { mdiFlagVariantOutline } from '@mdi/js';
import { Card, Icon } from '../ui';
import { c, identity, space } from '../tokens';
import { useConfig, type DashConfig } from '../config';
import { callWithResponse, usePolled } from '../data';
import { useHass, type Hass } from '../hass';

const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

interface RawEvent {
  start: string;
  end: string;
  summary: string;
}

interface Who {
  name: string;
  colour: string;
  /** Profile picture of the person (person.* entity_picture), if any. */
  picture?: string;
}

interface DayEvent {
  title: string;
  allDay: boolean;
  start: number;
  end: number;
  who: Who[];
}

interface Day {
  date: Date;
  holidays: string[];
  events: DayEvent[];
}

const isDateOnly = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s);
/** Date-only strings are local midnight, not UTC. */
const parse = (s: string) => {
  if (isDateOnly(s)) {
    const [y, m, d] = s.split('-').map(Number);
    return new Date(y, m - 1, d).getTime();
  }
  return Date.parse(s);
};
const startOfDay = (t: number) => {
  const d = new Date(t);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
};
const addDays = (t: number, n: number) => {
  const d = new Date(t);
  d.setDate(d.getDate() + n);
  return d.getTime();
};

/** Days shown, today included (card settings → behaviour.calendar_days, default 7). */
const dayCount = (cfg: DashConfig) => Math.min(31, Math.max(1, Math.round(cfg.behaviour.calendar_days)));

/** Events for all configured calendars over the shown days, refreshed every 5 min. */
function useEvents(cfg: DashConfig) {
  const ids = cfg.calendars.map((c) => c.entity);
  const DAYS = dayCount(cfg);
  return usePolled(
    async (hass) => {
      const from = startOfDay(Date.now());
      const to = addDays(from, DAYS);
      const r = await callWithResponse<Record<string, { events: RawEvent[] }>>(
        hass,
        'calendar',
        'get_events',
        { start_date_time: new Date(from).toISOString(), end_date_time: new Date(to).toISOString() },
        ids,
      );
      return r;
    },
    5 * 60_000,
    [ids.join(','), DAYS],
  );
}

/**
 * Turn the raw events into one entry per day: holidays first, then all-day events, then timed ones.
 * An event shared by several people (same title and start) is shown once, with every person's avatar.
 */
function buildDays(cfg: DashConfig, data: Record<string, { events: RawEvent[] }> | undefined, hass: Hass): Day[] {
  const today = startOfDay(Date.now());
  const days: Day[] = Array.from({ length: dayCount(cfg) }, (_, i) => ({ date: new Date(addDays(today, i)), holidays: [], events: [] }));
  if (!data) return days;

  for (const cal of cfg.calendars) {
    const person = cfg.people.find((p) => p.name === cal.person);
    const who: Who = {
      name: person?.name ?? cal.person ?? '?',
      colour: person ? identity[person.color] : c.label,
      picture: person ? hass.states[person.entity]?.attributes.entity_picture : undefined,
    };
    for (const e of data[cal.entity]?.events ?? []) {
      const allDay = isDateOnly(e.start);
      const s = parse(e.start);
      const en = parse(e.end);
      days.forEach((day) => {
        const d0 = day.date.getTime();
        const d1 = addDays(d0, 1);
        if (!(s < d1 && en > d0)) return; // no overlap with this day
        if (cal.holiday) {
          if (!day.holidays.includes(e.summary)) day.holidays.push(e.summary);
          return;
        }
        // A timed event that started earlier shows only on days it fully covers, as "All day"
        // (an evening event running past midnight stays on its start day only).
        if (!allDay && s < d0 && en < d1) return;
        const asAllDay = allDay || s < d0;
        const existing = day.events.find((x) => x.title === e.summary && x.allDay === asAllDay && (asAllDay || x.start === s));
        if (existing) {
          if (!existing.who.some((w) => w.name === who.name)) existing.who.push(who);
        } else {
          day.events.push({ title: e.summary, allDay: asAllDay, start: s, end: en, who: [who] });
        }
      });
    }
  }
  for (const d of days) d.events.sort((a, b) => Number(b.allDay) - Number(a.allDay) || a.start - b.start || a.title.localeCompare(b.title));
  return days;
}

const hhmm = (t: number) => {
  const d = new Date(t);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};

export function Calendar() {
  const cfg = useConfig();
  const data = useEvents(cfg);
  const days = buildDays(cfg, data, useHass());
  const now = Date.now();

  return (
    <Card style={{ padding: `${space.gap}px ${space.gap}px 0`, gap: 0 }}>
      <div className="scroll" style={{ flex: 1, minHeight: 0 }}>
        {days.map((day, i) => {
          const isToday = i === 0;
          const wd = i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : WD[day.date.getDay()];
          const empty = day.events.length === 0 && day.holidays.length === 0;
          return (
            <div key={day.date.getTime()} style={{ display: 'flex', gap: space.gap, padding: space.gap, background: c.area, borderRadius: 12, marginBottom: space.gap }}>
              <div style={{ width: 64, flex: 'none', textAlign: 'center', paddingTop: 2 }}>
                <div style={{ fontSize: 13, color: isToday ? c.text : c.icon }}>{wd}</div>
                <div style={{ fontSize: 22, fontWeight: 500, color: isToday ? c.text : c.label, lineHeight: 1.2 }}>{day.date.getDate()}</div>
                {isToday && <i aria-label="Today" style={{ display: 'block', width: 7, height: 7, borderRadius: '50%', background: c.text, margin: '4px auto 0' }} />}
              </div>
              <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
                {day.holidays.map((h) => (
                  <div
                    key={h}
                    style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, fontWeight: 500, color: c.lightBlue, border: `1px solid ${c.blue}`, borderRadius: 8, padding: '5px 7px', margin: '2px 0 4px' }}
                  >
                    <Icon path={mdiFlagVariantOutline} size={14} color={c.blue} />
                    <span className="ellipsis">{h}</span>
                  </div>
                ))}
                {empty && <div style={{ display: 'flex', alignItems: 'center', flex: 1, fontSize: 14, color: c.icon }}>No events</div>}
                {day.events.map((e) => (
                  <EventRow key={`${e.title}-${e.start}-${e.allDay}`} e={e} past={isToday && !e.allDay && e.end <= now} /* today's finished events fade */ />
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </Card>
  );
}

function EventRow({ e, past }: { e: DayEvent; past: boolean }) {
  const border = e.allDay ? `1px solid ${e.who.length === 1 ? e.who[0].colour : c.icon}` : 'none';
  const shown = e.who.slice(0, 2);
  const extra = e.who.length - shown.length;
  return (
    <div
      style={{
        opacity: past ? 0.3 : 1,
        display: 'flex',
        alignItems: 'center',
        gap: 10,
        minHeight: 30,
        padding: e.allDay ? '2px 7px' : '3px 0',
        margin: e.allDay ? '2px 0 4px' : 0,
        border,
        borderRadius: 8,
        transition: 'opacity 150ms ease-out',
      }}
    >
      <div style={{ width: 46, flex: 'none', fontSize: 13, color: c.label, whiteSpace: 'nowrap' }}>{e.allDay ? 'All day' : hhmm(e.start)}</div>
      <div className="clamp2" style={{ flex: 1, minWidth: 0, fontSize: 14, fontWeight: 400, lineHeight: 1.35 }}>
        {e.title}
      </div>
      <div style={{ display: 'flex', flex: 'none', paddingLeft: 4 }}>
        {shown.map((w) => (
          <span
            key={w.name}
            title={w.name}
            style={{
              width: 24,
              height: 24,
              borderRadius: '50%',
              marginLeft: -5,
              border: w.picture ? `1.5px solid ${w.colour}` : `2px solid ${c.area}`,
              background: w.colour,
              color: c.onSelected,
              fontSize: 11,
              fontWeight: 700,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              overflow: 'hidden',
            }}
          >
            {w.picture ? <img src={w.picture} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: '50%' }} /> : w.name.charAt(0)}
          </span>
        ))}
        {extra > 0 && <span style={{ fontSize: 11, color: c.label, marginLeft: 4, alignSelf: 'center' }}>+{extra}</span>}
      </div>
    </div>
  );
}
