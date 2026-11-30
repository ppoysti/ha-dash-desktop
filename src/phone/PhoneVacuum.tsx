/**
 * Phone vacuum: one card — status, room tiles (grey, the room's own HA area icon), mode and the
 * big action. Same data and actions as the wall's floor plan (useVacuumView); the phone shows
 * tiles because a floor plan is too small to tap on a phone.
 */
import { mdiFloorPlan, mdiHomeImportOutline, mdiPause, mdiPlay, mdiRobotVacuum, mdiStop } from '@mdi/js';
import { HaIcon, Icon, Strip } from '../ui';
import { c, identity } from '../tokens';
import { useHass } from '../hass';
import { useVacuumView, type RoomKind } from '../sections/Vacuum';
import { Badge, lbl, num, P, PBtn, PCard } from './ui';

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

export function PhoneVacuum() {
  const hass = useHass();
  const v = useVacuumView(0);
  const { rooms, toggle, n, state, alerts, idle, roomKind, meta, word, wordColour, hint, mode, setMode, actions } = v;

  return (
    // Fills the tab: the room tiles take whatever height is left
    <PCard style={{ flex: '1 0 auto' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <Badge>
          <Icon path={mdiRobotVacuum} size={20} color={state === 'ready' ? c.icon : wordColour} />
        </Badge>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 20, fontWeight: 600, color: wordColour, lineHeight: 1.15 }}>{word}</div>
          <div className="ellipsis" style={{ ...lbl, marginTop: 2 }}>
            {meta.map((m) => m.t).join(' · ')}
          </div>
        </div>
      </div>

      {alerts.map((a) => (
        <Strip key={a.text} level={a.level}>
          {a.text}
        </Strip>
      ))}

      <div style={lbl}>{hint}</div>
      <div style={{ flex: '1 0 auto', display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gridAutoRows: 'minmax(84px, 1fr)', gap: 8 }}>
        {rooms.map((r) => {
          const { kind, sub } = roomKind(r);
          const l = tileLook(kind, identity[r.color]);
          const mark = kind === 'picked' ? '✓' : state === 'paused' && kind === 'current' ? 'Paused' : sub;
          return (
            <button
              key={r.area}
              onClick={() => idle && toggle(r.area)}
              aria-pressed={idle ? kind === 'picked' : undefined}
              aria-label={r.name}
              style={{
                height: '100%',
                minHeight: 84,
                borderRadius: P.tile,
                background: c.area,
                opacity: l.op,
                padding: 14,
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
                <HaIcon icon={hass.areas?.[r.area]?.icon ?? undefined} fallback={mdiFloorPlan} size={26} color={l.ic} />
                {mark && <span style={{ fontSize: 12, fontWeight: 600, color: state === 'paused' && kind === 'current' ? c.amber : l.stC }}>{mark}</span>}
              </span>
              <span className="ellipsis" style={{ width: '100%', fontSize: 16, fontWeight: 600, color: l.fg }}>
                {r.name}
              </span>
            </button>
          );
        })}
      </div>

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
          <PBtn key={id} on={mode === id} pressed={mode === id} onClick={() => setMode(id)}>
            {name}
          </PBtn>
        ))}
      </div>

      {idle ? (
        <PBtn accent disabled={!n} onClick={actions.clean} style={{ height: 52, fontSize: 16 }}>
          <Icon path={mdiPlay} size={20} color={c.onSelected} />
          <span style={num}>{n === rooms.length ? 'Clean all rooms' : n ? `Clean ${n} room${n === 1 ? '' : 's'}` : 'Select rooms to clean'}</span>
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
