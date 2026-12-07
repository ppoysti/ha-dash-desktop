/**
 * Phone vacuum: one card — status, room tiles (grey, the room's own HA area icon), mode and the
 * big action. Same data and actions as the wall's floor plan (useVacuumView); the phone shows
 * tiles because a floor plan is too small to tap on a phone.
 */
import { mdiCheckCircle, mdiCircleOutline, mdiFloorPlan, mdiRobotVacuum, mdiHomeImportOutline, mdiPause, mdiPlay, mdiStop } from '@mdi/js';
import { HaIcon, Icon, Strip } from '../ui';
import { c, identity, levelColour } from '../tokens';
import { useHass } from '../hass';
import { useVacuumView, type RoomKind } from '../sections/Vacuum';
import { CardHead, lbl, num, P, PBtn, PCard } from './ui';

/**
 * Tile look per room state (concept "dark grey rooms"): every tile is the card grey; the room's
 * own colour only lights its icon and the ✓ / Cleaning mark. Unpicked rooms fade their text/icon.
 */
function tileLook(kind: RoomKind, col: string) {
  switch (kind) {
    case 'picked':
      return { fg: c.text, ic: col, op: 1, stC: col };
    case 'current':
      return { fg: c.text, ic: col, op: 1, stC: col };
    case 'next':
      return { fg: c.textSoft, ic: col, op: 1, stC: c.label };
    case 'done':
      return { fg: c.disabled, ic: c.zeroBar, op: 1, stC: c.disabled };
    case 'out':
      return { fg: c.disabled, ic: c.zeroBar, op: 0.45, stC: c.disabled };
    default: // unpicked
      return { fg: c.disabled, ic: c.zeroBar, op: 1, stC: c.disabled };
  }
}

/**
 * Also the wall's vacuum card (`wall`): four tile columns, no hint line, and the mode and
 * Clean buttons in one row (concept board Main, 30 Nov).
 */
export function PhoneVacuum({ wall = false, resetKey = 0, style }: { wall?: boolean; resetKey?: number; style?: React.CSSProperties } = {}) {
  const hass = useHass();
  const v = useVacuumView(resetKey);
  const { rooms, toggle, n, state, alerts, idle, roomKind, meta, word, wordColour, hint, mode, setMode, actions } = v;

  return (
    // Fills the tab: the room tiles take whatever height is left
    <PCard style={{ flex: '1 0 auto', ...(wall ? { gap: 10 } : {}), ...style }}>
      {/* Same header as the car and AC cards: label, state, battery/dock */}
      <CardHead
        label="Robot vacuum"
        icon={wall ? mdiRobotVacuum : undefined}
        iconColour={wordColour}
        state={word}
        stateColour={wordColour}
        meta={
          // On the wall an alert takes the place of the battery/room line instead of a banner: the card has a
          // fixed height there, and a banner squeezed the room tiles until they were cut off
          wall && alerts.length ? <span style={{ color: levelColour[alerts[0].level] }}>{alerts.map((a) => a.text).join(' · ')}</span> : meta.map((m) => m.t).join(' · ')
        }
        big={!wall}
      />

      {!wall && alerts.map((a) => (
        <Strip key={a.text} level={a.level}>
          {a.text}
        </Strip>
      ))}

      {!wall && <div style={lbl}>{hint}</div>}
      <div
        style={{
          flex: wall ? '1 1 0' : '1 0 auto',
          minHeight: 0,
          display: 'grid',
          gridTemplateColumns: `repeat(${wall ? 4 : 2}, minmax(0, 1fr))`,
          gridAutoRows: wall ? 'minmax(68px, 1fr)' : 'minmax(84px, 1fr)',
          gap: 8,
          overflow: wall ? 'auto' : undefined,
        }}
      >
        {rooms.map((r) => {
          const { kind, sub } = roomKind(r);
          const l = tileLook(kind, identity[r.color]);
          const full = kind === 'picked' ? '✓' : state === 'paused' && kind === 'current' ? 'Paused' : sub;
          // Wall tiles are narrow: "Cleaning" ran into the next tile, so the current room reads "Now" (amber when paused) / "Here" (error) there, pairing with Next / Done
          const mark = wall ? ({ Cleaning: 'Now', Paused: 'Now', 'Stopped here': 'Here' } as Record<string, string>)[full] ?? full : full;
          return (
            <button
              key={r.area}
              onClick={() => idle && toggle(r.area)}
              aria-pressed={idle ? kind === 'picked' : undefined}
              aria-label={r.name}
              style={{
                height: '100%',
                minHeight: wall ? 68 : 84,
                borderRadius: P.tile,
                background: c.area,
                opacity: l.op,
                padding: wall ? '9px 8px 8px 10px' : 14,
                gap: wall ? 3 : undefined,
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                alignItems: 'flex-start',
                textAlign: 'left',
                cursor: idle ? 'pointer' : 'default',
                transition: 'background-color 150ms ease-out, opacity 150ms ease-out',
              }}
            >
              <span style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                <HaIcon icon={r.icon ?? hass.areas?.[r.area]?.icon ?? undefined} fallback={mdiFloorPlan} size={wall ? 18 : 26} color={l.ic} />
                {mark && (
                  <span className="ellipsis" style={{ minWidth: 0, fontSize: 12, fontWeight: 600, color: state === 'paused' && kind === 'current' ? c.amber : l.stC }}>
                    {mark}
                  </span>
                )}
              </span>
              <span className={wall ? 'clamp2' : 'ellipsis'} style={{ width: '100%', fontSize: wall ? 13 : 16, fontWeight: 600, lineHeight: wall ? 1.15 : undefined, color: l.fg }}>
                {r.name}
              </span>
            </button>
          );
        })}
      </div>

      {wall && idle && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 8 }}>
          {/* It always vacuums; Mop is an on/off extra (on = vacuum & mop) */}
          {/* Same grey as the buttons around it; a green check means on, an empty circle off (like the room tiles' checks) */}
          <PBtn pressed={mode === 'vac_and_mop'} onClick={() => setMode(mode === 'vac_and_mop' ? 'vacuum' : 'vac_and_mop')} label="Mop as well" style={{ gap: 6 }}>
            <Icon path={mode === 'vac_and_mop' ? mdiCheckCircle : mdiCircleOutline} size={18} color={mode === 'vac_and_mop' ? c.green : c.label} />
            Mop
          </PBtn>
          {/* Same grey as the buttons around it; the play icon marks it as the action (like the car buttons) */}
          <PBtn disabled={!n} onClick={actions.clean} style={{ gridColumn: 'span 3', gap: 3, fontWeight: 600 }}>
            <Icon path={mdiPlay} size={18} color={!n ? c.disabled : c.text} />
            <span style={num}>{n === rooms.length ? (mode === 'vac_and_mop' ? 'Vacuum & mop all' : 'Vacuum all') : n ? `${mode === 'vac_and_mop' ? 'Vacuum & mop' : 'Vacuum'} ${n} room${n === 1 ? '' : 's'}` : 'Pick rooms'}</span>
            {/* empty slot balancing the play icon, so the text itself is centred */}
            <span aria-hidden style={{ width: 18, flex: 'none' }} />
          </PBtn>
        </div>
      )}

      {!wall && (
      <div
        role="tablist"
        aria-label="Cleaning mode"
        style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 8, opacity: idle ? 1 : 0.4, pointerEvents: idle ? 'auto' : 'none' }}
      >
        {(
          [
            ['vacuum', 'Vacuum'],
            ['vac_and_mop', 'Vacuum & mop'],
          ] as const
        ).map(([id, name]) => (
          <PBtn key={id} on={mode === id} pressed={mode === id} onClick={() => setMode(id)} style={{ height: 52, fontSize: 16 }}>
            {name}
          </PBtn>
        ))}
      </div>
      )}

      {wall && idle ? null : idle ? (
        <PBtn accent disabled={!n} onClick={actions.clean} style={{ height: 52, fontSize: 16 }}>
          <Icon path={mdiPlay} size={20} color={c.onSelected} />
          <span style={num}>{n === rooms.length ? 'Clean all rooms' : n ? `Clean ${n} room${n === 1 ? '' : 's'}` : 'Select rooms to clean'}</span>
          <span aria-hidden style={{ width: 20, flex: 'none' }} />
        </PBtn>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 8 }}>
          {state === 'cleaning' && (
            <>
              <PBtn onClick={actions.pause}>
                <Icon path={mdiPause} size={20} color={c.text} /> Pause
              </PBtn>
              <PBtn onClick={actions.dock}>
                <Icon path={mdiHomeImportOutline} size={20} color={c.text} /> Dock
              </PBtn>
            </>
          )}
          {(state === 'paused' || state === 'error') && (
            <>
              <PBtn accent onClick={actions.resume}>
                <Icon path={mdiPlay} size={20} color={c.onSelected} /> Resume
              </PBtn>
              <PBtn onClick={actions.dock}>
                <Icon path={mdiHomeImportOutline} size={20} color={c.text} /> Dock
              </PBtn>
            </>
          )}
          {state === 'returning' && (
            <PBtn onClick={actions.stop} style={{ gridColumn: '1 / -1' }}>
              <Icon path={mdiStop} size={20} color={c.text} /> Stop
            </PBtn>
          )}
        </div>
      )}
    </PCard>
  );
}
