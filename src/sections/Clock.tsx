/**
 * Clock card (top left): date, 24 h clock and the people's home/away avatars.
 * When the connection to HA is lost, the date line turns into "Offline · N min".
 */
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { mdiCheck, mdiHomeExportOutline } from '@mdi/js';
import { Card, Dot, Icon } from '../ui';
import { alpha, c, identity, space } from '../tokens';
import { useConfig, type PersonConfig } from '../config';
import { useEntity } from '../hass';

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

/** Current time, re-rendered every `intervalMs`. */
export function useNow(intervalMs = 1000) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
}

/**
 * Largest clock size that fits its area: measures the actual rendered width of "88:88"
 * (whatever font the device really uses) and scales to the available width. Re-measures
 * when the area resizes and once web fonts have loaded.
 */
export function useClockSize(maxFrac = 0.98) {
  const ref = useRef<HTMLDivElement>(null);
  const probe = useRef<HTMLSpanElement>(null);
  const [px, setPx] = useState(87);
  useLayoutEffect(() => {
    const el = ref.current;
    const pr = probe.current;
    if (!el || !pr) return;
    const measure = () => {
      const cs = getComputedStyle(el);
      const avail = el.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      const at100 = pr.getBoundingClientRect().width; // probe is rendered at 100 px
      if (!avail || !at100) return;
      setPx(Math.max(48, Math.min(110, Math.floor((100 * avail * maxFrac) / at100))));
    };
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    measure();
    document.fonts?.ready.then(measure);
    return () => ro.disconnect();
  }, [maxFrac]);
  return { ref, probe, px };
}

export function Clock({ offlineSince }: { offlineSince?: number }) {
  const now = useNow();
  const { people } = useConfig();
  const { ref, probe, px } = useClockSize();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  const date = `${DAYS[now.getDay()]} ${now.getDate()}.${now.getMonth() + 1}`;
  const offlineMin = offlineSince ? Math.max(0, Math.floor((now.getTime() - offlineSince) / 60000)) : 0;

  return (
    <Card style={{ flex: 'none', height: 168, flexDirection: 'row' }}>
      <div
        ref={ref}
        style={{
          flex: 1,
          minWidth: 0,
          background: offlineSince ? c.amberTint : c.area,
          borderRadius: 12,
          padding: space.gap,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          gap: 4,
          transition: 'background-color 150ms ease-out',
        }}
      >
        {offlineSince ? (
          <div style={{ fontSize: 22, fontWeight: 500, color: c.amber, lineHeight: 1.2, display: 'flex', alignItems: 'center', gap: 8, whiteSpace: 'nowrap' }}>
            <Dot color={c.amber} />
            Offline · {offlineMin} min
          </div>
        ) : (
          <div className="ellipsis" style={{ fontSize: 22, fontWeight: 500, color: c.label, lineHeight: 1.2 }}>
            {date}
          </div>
        )}
        {/* Invisible probe at 100 px, same font settings, for measuring */}
        <span
          ref={probe}
          aria-hidden="true"
          style={{ position: 'absolute', visibility: 'hidden', fontSize: 100, fontWeight: 600, letterSpacing: `${-3.6 / 0.87}px`, whiteSpace: 'nowrap', pointerEvents: 'none' }}
        >
          88:88
        </span>
        <div style={{ fontSize: px, fontWeight: 600, letterSpacing: `${(-3.6 * px) / 87}px`, lineHeight: 0.9, whiteSpace: 'nowrap', overflow: 'hidden' }}>
          {hh}:{mm}
        </div>
      </div>
      <div
        style={{
          width: 64,
          flex: 'none',
          background: c.area,
          borderRadius: 12,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 12,
        }}
      >
        {people.map((p) => (
          <Avatar key={p.entity} person={p} />
        ))}
      </div>
    </Card>
  );
}

/** Person avatar: profile picture with a ring in the person's colour; badge = home (check) / away (arrow). */
export function Avatar({ person, size = 40 }: { person: PersonConfig; size?: number }) {
  const e = useEntity(person.entity);
  const home = e?.state === 'home';
  const picture: string | undefined = e?.attributes.entity_picture; // live: changing the profile picture updates the wall
  const colour = identity[person.color];
  return (
    <div
      title={`${person.name} – ${home ? 'home' : 'away'}`}
      style={{
        position: 'relative',
        width: size,
        height: size,
        borderRadius: '50%',
        border: `2px solid ${home ? colour : alpha(colour, 40)}`,
        background: home ? c.avatar : c.dim,
        color: home ? c.text : c.disabled,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontSize: 15,
        fontWeight: 600,
      }}
    >
      {picture ? (
        <img
          src={picture}
          alt=""
          style={{ width: '100%', height: '100%', borderRadius: '50%', objectFit: 'cover', opacity: home ? 1 : 0.45, transition: 'opacity 150ms ease-out' }}
        />
      ) : (
        person.name.charAt(0)
      )}
      <span
        aria-label={home ? 'Home' : 'Away'}
        style={{
          position: 'absolute',
          // Small and pushed out to the upper right so it covers little of the picture
          top: -Math.round(size * 0.2),
          right: -Math.round(size * 0.2),
          width: Math.max(14, Math.round(size * 0.44)),
          height: Math.max(14, Math.round(size * 0.44)),
          boxSizing: 'border-box',
          border: `2px solid ${c.card}`,
          borderRadius: '50%',
          background: home ? c.selected : c.ring,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {home ? <Icon path={mdiCheck} size={Math.max(9, Math.round(size * 0.26))} color={c.onSelected} /> : <Icon path={mdiHomeExportOutline} size={Math.max(9, Math.round(size * 0.24))} color={c.textSoft} />}
      </span>
    </div>
  );
}
