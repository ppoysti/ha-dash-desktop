/**
 * Find My (wall, opens over the calendar when a person's avatar is tapped): that person's Apple
 * devices from the iCloud integration — phone, AirPods — each with a Play sound button
 * (icloud.play_sound); AirPods stay playable while "not connected" (in their case). People switch with the tiles at the top, like the Indoor room tiles.
 */
import { useEffect, useState } from 'react';
import { mdiCellphone, mdiCheck, mdiEarbuds, mdiLaptop, mdiTablet, mdiVolumeHigh, mdiWatch } from '@mdi/js';
import { Icon } from '../ui';
import { alpha, c, identity } from '../tokens';
import { useConfig, type PersonConfig } from '../config';
import { useEntity, useHass } from '../hass';
import { Avatar } from '../sections/Clock';
import { lbl, P, PBtn, PCard } from '../phone/ui';

/** Device icon from the iCloud model name ("iPhone 17 Pro", "AirPods Pro (3rd generation)"). */
const deviceIcon = (model = '') =>
  /airpods|beats/i.test(model) ? mdiEarbuds : /ipad/i.test(model) ? mdiTablet : /watch/i.test(model) ? mdiWatch : /mac/i.test(model) ? mdiLaptop : mdiCellphone;

/** One device row: icon, name, model / online / battery, and the round Play sound button. */
function Device({ entity, account }: { entity: string; account?: string }) {
  const e = useEntity(entity);
  const hass = useHass();
  const [sent, setSent] = useState(false);
  useEffect(() => {
    if (!sent) return;
    const t = setTimeout(() => setSent(false), 6000);
    return () => clearTimeout(t);
  }, [sent]);
  if (!e) return null;
  const a = e.attributes;
  const name: string = a.friendly_name ?? entity;
  // "pending" = iCloud asked the device for an update and is waiting for it: still reachable
  const online = a.device_status === 'online' || a.device_status === 'pending';
  // AirPods count as offline whenever they're in a closed case; the sound can still be sent
  const earbuds = deviceIcon(a.device_name) === mdiEarbuds;
  const playable = online || earbuds;
  const battery = typeof a.battery === 'number' ? `${a.battery} %${a.battery_status === 'Charging' ? ' · charging' : ''}` : undefined;
  const play = () => {
    if (!account || !playable) return;
    // iCloud matches the device by its name (spaces ignored), i.e. the tracker's original name
    hass.callService('icloud', 'play_sound', { account, device_name: name });
    setSent(true);
  };
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 12, borderRadius: P.surface, background: c.area, padding: '10px 10px 10px 14px', opacity: playable ? 1 : 0.55 }}>
      <Icon path={deviceIcon(a.device_name)} size={26} color={online ? c.text : c.label} />
      <div style={{ flex: 1, minWidth: 0 }}>
        <div className="ellipsis" style={{ fontSize: 16, fontWeight: 600 }}>{name}</div>
        <div className="ellipsis" style={{ fontSize: 13, color: sent ? c.green : c.label }}>
          {sent ? (online ? 'Playing sound…' : 'Sound sent · plays if they reconnect') : online ? [e.state === 'home' ? 'Home' : 'Away', battery ?? 'Online'].join(' · ') : earbuds ? 'Not connected · plays if they reconnect' : 'Offline'}
        </div>
      </div>
      <PBtn
        onClick={play}
        label={`Play sound on ${name}`}
        disabled={!playable || !account}
        style={{ width: 56, height: 56, flex: 'none', borderRadius: '50%', padding: 0, background: sent ? alpha(c.green, 25) : c.controlInArea }}
      >
        <Icon path={sent ? mdiCheck : mdiVolumeHigh} size={26} color={sent ? c.green : c.text} />
      </PBtn>
    </div>
  );
}

/** A person tile at the top: avatar, name, Home / Away; the picked one is outlined. */
function PersonTile({ p, picked, onPick }: { p: PersonConfig; picked: boolean; onPick: () => void }) {
  const home = useEntity(p.entity)?.state === 'home';
  return (
    <button
      onClick={onPick}
      aria-pressed={picked}
      style={{ display: 'flex', alignItems: 'center', gap: 10, borderRadius: P.surface, background: picked ? c.controlInArea : c.area, boxShadow: picked ? `inset 0 0 0 2px ${c.selected}` : 'none', padding: '10px 12px', minWidth: 0, textAlign: 'left' }}
    >
      <Avatar person={p} size={36} />
      <div style={{ minWidth: 0, lineHeight: 1.25 }}>
        <div className="ellipsis" style={{ fontSize: 15, fontWeight: 600 }}>{p.name}</div>
        <div style={{ fontSize: 13, color: home ? identity[p.color] : c.label }}>{home ? 'Home' : 'Away'}</div>
      </div>
    </button>
  );
}

/** The Find My sheet; `person` is the entity of the avatar that was tapped. */
export function FindMy({ person, onClose }: { person: string; onClose: () => void }) {
  const { people, find_my_account } = useConfig();
  const withDevices = people.filter((p) => p.find_my?.length);
  const [pick, setPick] = useState(person);
  const sel = withDevices.find((p) => p.entity === pick) ?? withDevices[0];
  return (
    <PCard className="appear" style={{ position: 'absolute', inset: 0, zIndex: 5 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <div style={{ flex: 1, fontSize: 20, fontWeight: 600 }}>Find My</div>
        <PBtn onClick={onClose} style={{ width: 88, flex: 'none' }}>
          Close
        </PBtn>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: `repeat(${withDevices.length}, minmax(0, 1fr))`, gap: 8 }}>
        {withDevices.map((p) => (
          <PersonTile key={p.entity} p={p} picked={p === sel} onPick={() => setPick(p.entity)} />
        ))}
      </div>
      <span style={{ ...lbl, marginTop: 4 }}>Devices</span>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {sel?.find_my?.map((d) => <Device key={d} entity={d} account={find_my_account} />)}
      </div>
      <div style={{ marginTop: 'auto', fontSize: 13, color: c.label, lineHeight: 1.4 }}>
        The sound plays at full volume, even in silent mode. AirPods show as not connected while they're in their case.
      </div>
    </PCard>
  );
}
