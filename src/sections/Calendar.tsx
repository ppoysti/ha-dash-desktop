/**
 * Calendar (middle column): the next 7 days from the calendars in the card YAML.
 * Layout rules: decisions log → Sections → Calendar.
 */
import { mdiChevronRight, mdiFlagVariantOutline } from '@mdi/js';
import { Icon } from '../ui';
import { num, P, PCard } from '../phone/ui';
import { Avatar } from './Clock';
import { c, identity } from '../tokens';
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

/** People along the calendar header: avatar ring in the person's colour, name and Home / Away. Tapping one opens Find My (wall). */
function People({ onPerson }: { onPerson?: (entity: string) => void }) {
  const { people } = useConfig();
  const hass = useHass();
  return (
    <div style={{ display: 'flex', gap: 8, minWidth: 0 }}>
      {people.map((p) => {
        const home = hass.states[p.entity]?.state === 'home';
        const tappable = !!(onPerson && p.find_my?.length);
        // MOCKUP: ?hint=a → a small › only; ?hint=b → a tile background + ›
        const hint = new URLSearchParams(location.search).get('hint');
        const tile = tappable && hint === 'b';
        return (
          <div
            key={p.entity}
            onClick={tappable ? () => onPerson!(p.entity) : undefined}
            style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0, cursor: tappable ? 'pointer' : undefined, ...(tile ? { background: c.area, borderRadius: P.surface, padding: '4px 0 4px 4px', gap: 2 } : {}) }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: tile ? 6 : 8, opacity: home ? 1 : 0.6, minWidth: 0 }}>
            <div style={{ flex: 'none', display: 'flex' }}>
              <Avatar person={p} size={tile ? 30 : 32} />
            </div>
            <div style={{ lineHeight: 1.2, minWidth: 0 }}>
              <div className="ellipsis" style={{ fontSize: 13, fontWeight: 600 }}>
                {p.name}
              </div>
              <div style={{ fontSize: 12, color: home ? identity[p.color] : c.label }}>{home ? 'Home' : 'Away'}</div>
            </div>
            </div>
            {tappable && hint && <Icon path={mdiChevronRight} size={tile ? 16 : 18} color={c.label} style={{ marginLeft: tile ? 0 : -4, marginRight: tile ? 2 : 0 }} />}
          </div>
        );
      })}
    </div>
  );
}

/**
 * Calendar card ("This week", concept board Main, 30 Nov): people in the header, then one row per
 * day — weekday and date on the left, events with the people's colour dots and the time.
 */
export function Calendar({ onPerson }: { onPerson?: (entity: string) => void } = {}) {
  const cfg = useConfig();
  const data = useEvents(cfg);
  const days = buildDays(cfg, data, useHass());
  const now = Date.now();

  return (
    <PCard style={{ flex: 1, minHeight: 0, gap: 6 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, paddingBottom: 6, flex: 'none' }}>
        <div style={{ fontSize: 20, fontWeight: 600, whiteSpace: 'nowrap' }}>This week</div>
        <People onPerson={onPerson} />
      </div>
      <div className="scroll" style={{ flex: 1, minHeight: 0 }}>
        {days.map((day, i) => {
          const isToday = i === 0;
          const wd = i === 0 ? 'Today' : WD[day.date.getDay()]; // no "Tomorrow": keeps the day column narrow
          const empty = day.events.length === 0 && day.holidays.length === 0;
          return (
            <div key={day.date.getTime()} style={{ display: 'flex', gap: 12, padding: '10px 0', borderTop: `1px solid ${c.hairline}` }}>
              <div style={{ width: 40, flex: 'none' }}>
                <div style={{ fontSize: 12, fontWeight: 600, color: isToday ? c.green : c.label }}>{wd}</div>
                <div style={{ fontSize: 24, fontWeight: 600, lineHeight: 1.1, color: isToday ? c.text : c.textSoft, ...num }}>{day.date.getDate()}</div>
              </div>
              <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 6, justifyContent: 'center' }}>
                {day.holidays.map((h) => (
                  <div key={h} style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 14, color: c.lightBlue }} /* text lines up with event titles */>
                    <Icon path={mdiFlagVariantOutline} size={14} color={c.lightBlue} />
                    <span className="ellipsis">{h}</span>
                  </div>
                ))}
                {empty && <div style={{ fontSize: 14, color: c.disabled }}>No events</div>}
                {day.events.map((e) => (
                  <EventRow key={`${e.title}-${e.start}-${e.allDay}`} e={e} past={isToday && !e.allDay && e.end <= now} /* today's finished events fade */ />
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </PCard>
  );
}

function EventRow({ e, past }: { e: DayEvent; past: boolean }) {
  return (
    <div style={{ opacity: past ? 0.35 : 1, display: 'flex', alignItems: 'flex-start', gap: 8, fontSize: 14, lineHeight: '20px', minHeight: 20, transition: 'opacity 150ms ease-out' }}>
      {/* One thin strip per person in their colour (shared events: side by side); slimmer than the old dots */}
      <span title={e.who.map((w) => w.name).join(', ')} style={{ minWidth: 10, flex: 'none', display: 'flex', gap: 2, marginTop: 2 }}>
        {e.who.slice(0, 3).map((w) => (
          <span key={w.name} style={{ width: 3, height: 16, borderRadius: 2, flex: 'none', background: w.colour }} />
        ))}
      </span>
      {/* Long titles wrap to a second line, then end in an ellipsis; strip and time stay on the first line */}
      <span className="clamp2" style={{ flex: 1, minWidth: 0, color: c.text }}>
        {e.title}
      </span>
      <span style={{ fontSize: 12, color: c.label, flex: 'none', ...num, letterSpacing: 0 }}>{e.allDay ? 'All day' : hhmm(e.start)}</span>
    </div>
  );
}
