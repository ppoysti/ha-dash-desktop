/**
 * Phone status: a status card ("All good" / "N issues", backup, HA version, devices) with a gear
 * that opens Home Assistant's settings, then the wall's maintenance sections (problems first).
 */
import { mdiCogOutline, mdiWrenchOutline } from '@mdi/js';
import { Icon } from '../ui';
import { alpha, c } from '../tokens';
import { Maintenance, useStatusSummary } from '../sections/Maintenance';
import { Badge, lbl, P, PCard } from './ui';

/** Navigate HA's frontend without a reload (same as its own sidebar links). */
function openSettings() {
  history.pushState(null, '', '/config');
  window.dispatchEvent(new CustomEvent('location-changed'));
}

function StatusCard() {
  const st = useStatusSummary();
  const level = st.m.overall;
  const gearBg = level === 'alert' ? alpha(c.red, 14) : level === 'warn' ? alpha(c.amber, 12) : c.area;
  return (
    <PCard>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <Badge size={44} bg={level ? alpha(st.statusColour, 14) : c.area}>
          <Icon path={mdiWrenchOutline} size={22} color={st.statusColour} />
        </Badge>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 20, fontWeight: 600, color: st.statusColour, lineHeight: 1.15 }}>{st.statusWord}</div>
          <div className="ellipsis" style={{ ...lbl, marginTop: 2 }}>
            {st.devicesText}
          </div>
        </div>
        <button aria-label="Home Assistant settings" onClick={openSettings} style={{ width: P.control, height: P.control, borderRadius: P.btn, background: gearBg, display: 'flex', alignItems: 'center', justifyContent: 'center', flex: 'none' }}>
          <Icon path={mdiCogOutline} size={22} color={level ? st.statusColour : c.textSoft} />
        </button>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 8 }}>
        {[
          ['Last backup', st.backupText],
          ['Home Assistant', st.version],
        ].map(([k, v]) => (
          <div key={k} style={{ background: c.area, borderRadius: P.surface, padding: '10px 12px', minWidth: 0 }}>
            <div style={lbl}>{k}</div>
            <div className="ellipsis" style={{ fontSize: 15, fontWeight: 600, color: c.text, marginTop: 2, fontVariantNumeric: 'tabular-nums' }}>
              {v}
            </div>
          </div>
        ))}
      </div>
    </PCard>
  );
}

/** Phone › Status tab: the status card, then the maintenance sections as cards. */
export function PhoneStatus() {
  return <Maintenance header={<StatusCard />} page />;
}
