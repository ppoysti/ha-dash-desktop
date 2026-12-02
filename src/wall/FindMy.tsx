/**
 * Find My (wall, opens over the calendar when a person's avatar is tapped): that person's Apple
 * devices from the iCloud integration — phone, AirPods — each with a Play sound button
 * (the device's iCloud "Play sound" button, or icloud.play_sound by name); AirPods stay playable while "not connected" (in their case). People switch with the tiles at the top, like the Indoor room tiles.
 */
import { useEffect, useState } from 'react';
import { mdiCellphone, mdiCheck, mdiEarbuds, mdiLaptop, mdiTablet, mdiVolumeHigh, mdiWatch } from '@mdi/js';
import { Icon } from '../ui';
import { alpha, c, identity } from '../tokens';
import { useConfig, type PersonConfig } from '../config';
import { useEntity, useHass } from '../hass';
import { Avatar, useNow } from '../sections/Clock';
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
  // The iCloud integration gives every device a "Play sound" button: press that (exact device).
  // Fallback for setups without it: icloud.play_sound, which matches the device by name.
  const dev = hass.entities?.[entity]?.device_id;
  const button = dev ? Object.values(hass.entities ?? {}).find((x) => x.device_id === dev && x.entity_id.startsWith('button.') && x.entity_id.endsWith('_play_sound'))?.entity_id : undefined;
  const play = () => {
    if (!playable || (!button && !account)) return;
    if (button) hass.callService('button', 'press', undefined, { entity_id: button });
    else hass.callService('icloud', 'play_sound', { account, device_name: name });
    setSent(true);
  };
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 12, borderRadius: P.surface, background: c.area, padding: '10px 10px 10px 14px', opacity: playable ? 1 : 0.55 }}>
      <Icon path={deviceIcon(a.device_name)} size={26} color={online ? c.text : c.label} />
      <div style={{ flex: 1, minWidth: 0 }}>
        <div className="ellipsis" style={{ fontSize: 16, fontWeight: 600 }}>{name}</div>
        <div className="ellipsis" style={{ fontSize: 13, color: sent ? c.green : c.label }}>
          {sent ? (online ? 'Playing sound…' : 'Sound sent') : online ? (battery ?? 'Online') : earbuds ? 'Not connected' : 'Offline'}
        </div>
      </div>
      <PBtn
        onClick={play}
        label={`Play sound on ${name}`}
        disabled={!playable || (!button && !account)}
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

/** Last time this page asked iCloud for fresh data (icloud.update); kept across openings of the sheet. */
let lastRefresh = 0;
/** At most one refresh per 5 minutes: the iCloud API is unofficial and throttles or signs out busy clients. */
const REFRESH_GAP = 5 * 60_000;

/** "Updated just now / 4 min ago / 1 h ago" from the newest report among the devices. */
function Freshness({ devices, refreshing }: { devices: string[]; refreshing: boolean }) {
  const hass = useHass();
  const now = useNow(30_000).getTime();
  const times = devices.map((d) => hass.states[d]).filter(Boolean).map((e) => Date.parse(e.last_reported ?? e.last_updated));
  if (!times.length) return null;
  // "Updating…" until a report newer than the refresh arrives (or the 15 s wait runs out)
  if (refreshing && Math.max(...times) < lastRefresh) return <>Updating…</>;
  const min = Math.max(0, Math.round((now - Math.max(...times)) / 60_000));
  return <>Updated {min < 1 ? 'just now' : min < 60 ? `${min} min ago` : `${Math.round(min / 60)} h ago`}</>;
}

/** The Find My sheet; `person` is the entity of the avatar that was tapped. Opening it refreshes iCloud (rate-limited). */
export function FindMy({ person, onClose }: { person: string; onClose: () => void }) {
  const { people, find_my_account } = useConfig();
  const hass = useHass();
  const withDevices = people.filter((p) => p.find_my?.length);
  const [pick, setPick] = useState(person);
  const sel = withDevices.find((p) => p.entity === pick) ?? withDevices[0];
  const [refreshing, setRefreshing] = useState(false);
  useEffect(() => {
    if (!find_my_account || Date.now() - lastRefresh < REFRESH_GAP) return;
    lastRefresh = Date.now();
    setRefreshing(true);
    // The update returns before iCloud answers; new states follow a few seconds later
    hass.callService('icloud', 'update', { account: find_my_account }).catch(() => undefined);
    const t = setTimeout(() => setRefreshing(false), 15_000);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per opening
  }, []);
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
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginTop: 4 }}>
        <span style={lbl}>Devices</span>
        <span style={{ fontSize: 12, color: c.label }}>
          <Freshness devices={sel?.find_my ?? []} refreshing={refreshing} />
        </span>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {sel?.find_my?.map((d) => <Device key={d} entity={d} account={find_my_account} />)}
      </div>
      <div style={{ marginTop: 'auto', fontSize: 13, color: c.label, lineHeight: 1.4 }}>
        The sound plays at full volume, even in silent mode. AirPods show as not connected while they're in their case.
      </div>
    </PCard>
  );
}
