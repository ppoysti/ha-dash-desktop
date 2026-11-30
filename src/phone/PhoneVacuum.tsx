/**
 * Phone vacuum: one card — status, room tiles (grey, the room's own HA area icon), mode and the
 * big action. Same data and actions as the wall's floor plan (useVacuumView); the phone shows
 * tiles because a floor plan is too small to tap on a phone.
 */
import { mdiFloorPlan, mdiHomeImportOutline, mdiPause, mdiPlay, mdiRobotVacuum, mdiStop, mdiWater, mdiWaterOutline } from '@mdi/js';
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
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <Badge>
          <Icon path={mdiRobotVacuum} size={20} color={state === 'ready' ? c.icon : wordColour} />
        </Badge>
        {wall ? (
          // Wall: small label + state, like the car's Range and the AC's label (the tiles are this card's big element)
          <>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={lbl}>Robot vacuum</div>
              <div className="ellipsis" style={{ fontSize: 15, fontWeight: 600, color: wordColour, marginTop: 2 }}>{word}</div>
            </div>
            <div className="ellipsis" style={{ ...lbl, fontSize: 12, textAlign: 'right', flex: 'none', maxWidth: '50%' }}>
              {meta.map((m) => m.t).join(' · ')}
            </div>
          </>
        ) : (
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 20, fontWeight: 600, color: wordColour, lineHeight: 1.15 }}>{word}</div>
            <div className="ellipsis" style={{ ...lbl, marginTop: 2 }}>
              {meta.map((m) => m.t).join(' · ')}
            </div>
          </div>
        )}
      </div>

      {alerts.map((a) => (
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
          const mark = kind === 'picked' ? '✓' : state === 'paused' && kind === 'current' ? 'Paused' : sub;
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
                {mark && <span style={{ fontSize: 12, fontWeight: 600, color: state === 'paused' && kind === 'current' ? c.amber : l.stC }}>{mark}</span>}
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
          <PBtn on={mode === 'vac_and_mop'} pressed={mode === 'vac_and_mop'} onClick={() => setMode(mode === 'vac_and_mop' ? 'vacuum' : 'vac_and_mop')} label="Mop as well">
            <Icon path={mode === 'vac_and_mop' ? mdiWater : mdiWaterOutline} size={20} color={mode === 'vac_and_mop' ? c.onSelected : c.textSoft} />
            Mop
          </PBtn>
          <PBtn accent disabled={!n} onClick={actions.clean} style={{ gridColumn: 'span 3' }}>
            <Icon path={mdiPlay} size={18} color={!n ? c.disabled : c.onSelected} />
            <span style={num}>{n === rooms.length ? (mode === 'vac_and_mop' ? 'Vacuum & mop all' : 'Vacuum all') : n ? `${mode === 'vac_and_mop' ? 'Vacuum & mop' : 'Vacuum'} ${n} room${n === 1 ? '' : 's'}` : 'Pick rooms'}</span>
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
