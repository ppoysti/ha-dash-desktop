/**
 * The phone layout (portrait, ~375–440 px wide), "Nordic Night" (concept canvas "HA Dash – Sleek
 * concept", 30 Nov): a small picture header on every tab (outdoor, indoor, price, status), one tab
 * at a time, and a bottom tab bar — Lights, Climate, Vacuum, Status. No clock, calendar, people or
 * car: those live on the wall or in their own apps. No auto-return.
 *
 * The phone has its own palette (tokens.ts → phonePalette) and building blocks (./ui); the data
 * and actions are the wall's (useVacuumView, useMaintenance, useAc…).
 */
import { useEffect, useRef, useState } from 'react';
import { mdiChevronRight, mdiLightbulbGroupOutline, mdiRobotVacuum, mdiWrenchOutline, mdiThermometer } from '@mdi/js';
import { Dot, Icon } from '../ui';
import { c, paletteVars, phoneVars } from '../tokens';
import { E } from '../entities';
import { useConfig } from '../config';
import { useHass } from '../hass';
import { hhmm, useOfflineSince } from '../App';
import { useAc } from '../sections/Climate';
import { useMaintenance } from '../sections/Maintenance';
import { useVacuumStatus } from '../sections/Vacuum';
import { PhoneClimate } from './PhoneClimate';
import { PhoneHeader } from './PhoneHeader';
import { PhoneLights } from './PhoneLights';
import { PhoneStatus } from './PhoneStatus';
import { PhoneVacuum } from './PhoneVacuum';
import { P } from './ui';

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

/**
 * iOS: when the tab can't scroll any further up (or doesn't scroll at all, like Vacuum), a drag up
 * moves the whole page and leaves the card misaligned at the bottom. Block that upward overscroll.
 * Pulling down at the top is left alone, so HA's pull-to-refresh still works. Sideways drags
 * (light brightness) are never touched.
 */
function useNoBottomOverscroll(ref: React.RefObject<HTMLElement>) {
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let x0 = 0;
    let y0 = 0;
    const start = (e: TouchEvent) => {
      x0 = e.touches[0].clientX;
      y0 = e.touches[0].clientY;
    };
    const move = (e: TouchEvent) => {
      const dx = e.touches[0].clientX - x0;
      const dy = e.touches[0].clientY - y0;
      if (Math.abs(dx) > Math.abs(dy) || dy >= 0) return; // sideways, or pulling down
      const sc = (e.target as HTMLElement).closest?.('.phone-scroll') as HTMLElement | null;
      const atBottom = !sc || sc.scrollTop + sc.clientHeight >= sc.scrollHeight - 1;
      if (atBottom && e.cancelable) e.preventDefault();
    };
    el.addEventListener('touchstart', start, { passive: true });
    el.addEventListener('touchmove', move, { passive: false });
    return () => {
      el.removeEventListener('touchstart', start);
      el.removeEventListener('touchmove', move);
    };
  }, [ref]);
}

/** Phone root: header, the active tab, the leak banner and the tab bar. */
export function PhoneApp() {
  const hass = useHass();
  const { colors, lights } = useConfig();
  const [tab, setTab] = useState<Tab>('lights');
  const root = useRef<HTMLDivElement>(null);
  useNoBottomOverscroll(root);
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

  return (
    <div
      ref={root}
      className="screen"
      // Phone palette first, then the YAML colour overrides on top
      style={{ height: '100%', display: 'flex', flexDirection: 'column', overflow: 'hidden', background: c.canvas, ...phoneVars(), ...paletteVars(colors) }}
    >
      <PhoneHeader atTop={atTop} onClimate={() => setTab('climate')} onStatus={() => setTab('status')} />

      {leak?.state === 'on' && (
        <button
          role="alert"
          className="appear"
          onClick={() => setTab('status')}
          style={{ flex: 'none', margin: `${P.gap}px ${P.page}px 0`, background: c.bannerTint, borderRadius: 20, padding: '12px 14px', display: 'flex', alignItems: 'center', gap: 12, textAlign: 'left' }}
        >
          <Dot color={c.red} />
          <span style={{ flex: 1, minWidth: 0 }}>
            <span style={{ display: 'block', fontSize: 16, fontWeight: 600, color: '#ffb3b3' }}>Water leak in the kitchen</span>
            <span className="ellipsis" style={{ display: 'block', fontSize: 13, color: '#e8a0a0' }}>
              Wet since {hhmm(leak.last_changed)} · tap for details
            </span>
          </span>
          <Icon path={mdiChevronRight} color={c.red} />
        </button>
      )}

      <div
        key={tab}
        className="appear phone-scroll"
        style={{
          flex: '1 1 0',
          minHeight: 0,
          overflowY: 'auto',
          padding: `${P.gap}px ${P.page}px`,
          display: 'flex',
          flexDirection: 'column',
          gap: P.gap,
          opacity: offlineSince ? 0.45 : 1,
          transition: 'opacity 150ms ease-out',
        }}
      >
        {tab === 'lights' && <PhoneLights />}
        {tab === 'climate' && <PhoneClimate />}
        {tab === 'vacuum' && <PhoneVacuum />}
        {tab === 'status' && <PhoneStatus />}
      </div>

      {offlineSince && (
        <div style={{ flex: 'none', margin: `0 ${P.page}px ${P.gap}px`, display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: c.amber }}>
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
          padding: '6px 8px',
          paddingBottom: `max(8px, env(safe-area-inset-bottom))`,
          display: 'grid',
          gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))`,
        }}
      >
        {tabs.map((t) => {
          const active = tab === t.id;
          const fg = active ? c.text : c.disabled;
          return (
            <button
              key={t.id}
              aria-current={active ? 'page' : undefined}
              onClick={() => setTab(t.id)}
              style={{ position: 'relative', height: 52, background: 'transparent', display: 'flex', alignItems: 'center', justifyContent: 'center', minWidth: 0 }}
            >
              {/* The highlight wraps both the icon and the label */}
              <span style={{ width: '100%', maxWidth: 80, height: 48, borderRadius: 16, background: active ? c.controlInArea : 'transparent', color: fg, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 2, fontSize: 12, fontWeight: 500, transition: 'background-color 150ms ease-out' }}>
                {/* The tab's status dot sits just right of its icon, vertically centred on it */}
                <span style={{ position: 'relative', display: 'flex' }}>
                  <Icon path={t.icon} size={22} color={fg} />
                  {t.dot && (
                    <span style={{ position: 'absolute', left: 'calc(100% + 4px)', top: '50%', transform: 'translateY(-50%)', display: 'flex' }}>
                      <Dot color={t.dot} />
                    </span>
                  )}
                </span>
                {t.name}
              </span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
