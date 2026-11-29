import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { mdiCheck, mdiHomeExportOutline } from '@mdi/js';
import { Card, Dot, Icon } from '../ui';
import { c, identity, space } from '../tokens';
import { useConfig, type PersonConfig } from '../config';
import { useEntity } from '../hass';

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

function useNow(intervalMs = 1000) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
}

/** Largest clock size that fits: 87 px in the 234 px wide area measured on the iPad, scaled with the area. */
function useClockSize() {
  const ref = useRef<HTMLDivElement>(null);
  const [px, setPx] = useState(87);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => {
      const w = e.contentRect.width;
      setPx(Math.max(56, Math.min(110, Math.floor((87 * w) / 218)))); // 218 = 234 − 16 px padding
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return { ref, px };
}

export function Clock({ offlineSince }: { offlineSince?: number }) {
  const now = useNow();
  const { people } = useConfig();
  const { ref, px } = useClockSize();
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
        <div style={{ fontSize: px, fontWeight: 600, letterSpacing: `${(-3.6 * px) / 87}px`, lineHeight: 0.9, whiteSpace: 'nowrap' }}>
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

function Avatar({ person }: { person: PersonConfig }) {
  const e = useEntity(person.entity);
  const home = e?.state === 'home';
  const picture: string | undefined = e?.attributes.entity_picture; // live: changing the profile picture updates the wall
  const colour = identity[person.color];
  return (
    <div
      title={`${person.name} – ${home ? 'home' : 'away'}`}
      style={{
        position: 'relative',
        width: 40,
        height: 40,
        borderRadius: '50%',
        border: `2px solid ${home ? colour : hexA(colour, 0.4)}`,
        background: home ? '#2e2e2e' : c.dim,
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
          top: -3,
          right: -3,
          width: 18,
          height: 18,
          borderRadius: '50%',
          background: home ? c.selected : c.ring,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {home ? <Icon path={mdiCheck} size={12} color={c.onSelected} /> : <Icon path={mdiHomeExportOutline} size={11} color={c.textSoft} />}
      </span>
    </div>
  );
}

/** #rrggbb + alpha → rgba() */
export function hexA(hex: string, a: number) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}
