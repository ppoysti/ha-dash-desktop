/**
 * The phone layout (portrait, ~375–440 px wide): one tab at a time above a bottom tab bar —
 * Lights, Climate, Vacuum, Status. No clock, calendar, people, car or price: those live on the wall
 * or in their own apps. No auto-return. Design: canvas page "Phone", decisions log → Phone.
 *
 * Vacuum and Status reuse the wall's own sections inside a full-height card; Lights and Climate
 * have phone versions (src/phone/).
 */
import { useEffect, useRef, useState } from 'react';
import { mdiChevronRight, mdiLightbulbGroupOutline, mdiRobotVacuum, mdiThermometer, mdiWrenchOutline } from '@mdi/js';
import { Card, Dot, Icon } from '../ui';
import { c, paletteVars, space } from '../tokens';
import { E } from '../entities';
import { useConfig } from '../config';
import { useHass } from '../hass';
import { hhmm, useOfflineSince } from '../App';
import { useAc } from '../sections/Climate';
import { Maintenance, useMaintenance } from '../sections/Maintenance';
import { Vacuum, useVacuumStatus } from '../sections/Vacuum';
import { PhoneClimate } from './PhoneClimate';
import { PhoneLights } from './PhoneLights';

type Tab = 'lights' | 'climate' | 'vacuum' | 'status';

/**
 * Space at the top: when the card starts at the very top of the screen (HA's header hidden),
 * keep clear of the status bar / notch; under HA's header a normal 8 px gap is enough.
 */
function useAtTop(ref: React.RefObject<HTMLElement>) {
  const [atTop, setAtTop] = useState(false);
  useEffect(() => {
    const check = () => setAtTop((ref.current?.getBoundingClientRect().top ?? 1) < 1);
    check();
    const t = setInterval(check, 1000);
    window.addEventListener('resize', check);
    return () => {
      clearInterval(t);
      window.removeEventListener('resize', check);
    };
  }, [ref]);
  return atTop;
}

export function PhoneApp() {
  const hass = useHass();
  const { colors, lights } = useConfig();
  const [tab, setTab] = useState<Tab>('lights');
  const root = useRef<HTMLDivElement>(null);
  const atTop = useAtTop(root);
  const offlineSince = useOfflineSince();
  const leak = hass.states[E.leak];

  // Tab dots, same meaning as on the wall: white = something is on/running, amber/red = needs attention
  const anyLight = lights.some((r) => r.entities.some((x) => hass.states[typeof x === 'string' ? x : x.entity]?.state === 'on'));
  const acOn = useAc().on;
  const vac = useVacuumStatus();
  const maint = useMaintenance();
  const tabs: { id: Tab; name: string; icon: string; dot?: string }[] = [
    { id: 'lights', name: 'Lights', icon: mdiLightbulbGroupOutline, dot: anyLight ? c.text : undefined },
    { id: 'climate', name: 'Climate', icon: mdiThermometer, dot: acOn ? c.text : undefined },
    { id: 'vacuum', name: 'Vacuum', icon: mdiRobotVacuum, dot: vac.dot },
    { id: 'status', name: 'Status', icon: mdiWrenchOutline, dot: maint.overall === 'alert' ? c.red : maint.overall === 'warn' ? c.amber : undefined },
  ];

  // Lights and Climate scroll as a page; Vacuum and Status are the wall's sections in a full-height card
  const scrolls = tab === 'lights' || tab === 'climate';

  return (
    <div
      ref={root}
      className="screen"
      style={{ height: '100%', display: 'flex', flexDirection: 'column', overflow: 'hidden', background: c.canvas, ...paletteVars(colors) }}
    >
      {leak?.state === 'on' && (
        <div
          role="alert"
          className="appear"
          style={{ flex: 'none', margin: `${space.gap}px ${space.gap}px 0`, marginTop: atTop ? `max(${space.gap}px, env(safe-area-inset-top))` : space.gap, background: c.bannerTint, borderRadius: 20, padding: '10px 8px 10px 16px', display: 'flex', alignItems: 'center', gap: 12 }}
        >
          <Dot color={c.red} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 15, fontWeight: 600, color: c.red }}>Water leak in the kitchen</div>
            <div className="ellipsis" style={{ fontSize: 13, color: c.label }}>
              Wet since {hhmm(leak.last_changed)}
            </div>
          </div>
          <button
            onClick={() => setTab('status')}
            style={{ height: 32, padding: '0 6px 0 12px', borderRadius: 10, background: c.redTint, color: c.red, fontSize: 13, fontWeight: 500, display: 'flex', alignItems: 'center', gap: 6, flex: 'none' }}
          >
            More
            <Icon path={mdiChevronRight} color={c.red} />
          </button>
        </div>
      )}

      <div
        key={tab}
        className={scrolls ? 'appear phone-scroll' : 'appear'}
        style={{
          flex: '1 1 0',
          minHeight: 0,
          overflowY: scrolls ? 'auto' : 'hidden',
          padding: space.gap,
          paddingTop: atTop && leak?.state !== 'on' ? `max(${space.gap}px, env(safe-area-inset-top))` : space.gap,
          display: 'flex',
          flexDirection: 'column',
          opacity: offlineSince ? 0.45 : 1,
          transition: 'opacity 150ms ease-out',
        }}
      >
        {tab === 'lights' && <PhoneLights />}
        {tab === 'climate' && <PhoneClimate />}
        {tab === 'vacuum' && (
          <Card style={{ flex: 1 }}>
            <Vacuum resetKey={0} />
          </Card>
        )}
        {tab === 'status' && (
          <Card style={{ flex: 1 }}>
            <Maintenance />
          </Card>
        )}
      </div>

      {offlineSince && (
        <div style={{ flex: 'none', margin: `0 ${space.gap}px ${space.gap}px`, display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: c.amber }}>
          <Dot color={c.amber} />
          Offline · {Math.max(1, Math.round((Date.now() - offlineSince) / 60000))} min
        </div>
      )}

      <nav
        aria-label="Sections"
        style={{
          flex: 'none',
          background: c.card,
          borderTop: `1px solid ${c.hairline}`,
          padding: `6px ${space.gap}px`,
          paddingBottom: `max(${space.gap}px, env(safe-area-inset-bottom))`,
          display: 'grid',
          gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))`,
          gap: 4,
        }}
      >
        {tabs.map((t) => {
          const active = tab === t.id;
          const fg = active ? c.text : c.label;
          return (
            <button
              key={t.id}
              aria-current={active ? 'page' : undefined}
              onClick={() => setTab(t.id)}
              style={{ position: 'relative', height: 52, borderRadius: 12, background: active ? c.control : 'transparent', color: fg, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 4, fontSize: 12, fontWeight: 500, minWidth: 0 }}
            >
              <Icon path={t.icon} size={22} color={fg} />
              {t.name}
              {t.dot && (
                <span style={{ position: 'absolute', top: 8, left: 'calc(50% + 12px)', display: 'flex' }}>
                  <Dot color={t.dot} />
                </span>
              )}
            </button>
          );
        })}
      </nav>
    </div>
  );
}
