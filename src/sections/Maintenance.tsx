/**
 * Maintenance (System status sheet on the wall, Status tab on the phone): one place for the house's health — backup, offline
 * devices, the leak sensor, batteries, upkeep and available updates. useMaintenance() also feeds
 * the wrench dot. Rules: decisions log → Alert system and Sections → Maintenance.
 */
import { createContext, useContext, useState, type CSSProperties, type ReactNode } from 'react';
import { mdiBatteryHigh, mdiChevronDown, mdiChevronUp, mdiLanDisconnect, mdiShieldCheckOutline, mdiUpdate, mdiWrenchOutline } from '@mdi/js';
import { Area, Icon } from '../ui';
import { alpha, c, space, type Level } from '../tokens';
import { Badge } from '../phone/ui';
import { E } from '../entities';
import { useHass, type Hass } from '../hass';
import { useConfig, type AlertOptions } from '../config';

/* ---------- data ---------- */


const ago = (iso: string) => {
  const min = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60000));
  if (min < 60) return `${min} min ago`;
  const h = Math.floor(min / 60);
  return h < 24 ? `${h} h ago` : `${Math.floor(h / 24)} d ago`;
};
const worst = (ls: (Level | undefined)[]): Level | undefined => (ls.includes('alert') ? 'alert' : ls.includes('warn') ? 'warn' : undefined);
const levelColour = (l?: Level, ok: string = c.text) => (l === 'alert' ? c.red : l === 'warn' ? c.amber : ok);

function updates(hass: Hass) {
  return Object.values(hass.states)
    .filter((e) => e.entity_id.startsWith('update.') && e.state === 'on')
    .map((e) => ({
      name: e.attributes.title || e.attributes.friendly_name || e.entity_id,
      sub: `${e.attributes.installed_version ?? '?'} → ${e.attributes.latest_version ?? '?'}`,
    }));
}

/**
 * Offline devices: every (non-diagnostic) entity of the device is unavailable.
 * Uses the frontend's entity/device registries on the hass object.
 */
function offlineDevices(hass: Hass, ignore: string[]) {
  const ig = ignore.map((x) => x.trim().toLowerCase());
  const byDevice = new Map<string, string[]>();
  for (const [id, reg] of Object.entries(hass.entities ?? {})) {
    if (!reg.device_id || reg.entity_category || reg.hidden) continue;
    if (id.startsWith('update.') || id.startsWith('button.')) continue;
    const list = byDevice.get(reg.device_id) ?? [];
    list.push(id);
    byDevice.set(reg.device_id, list);
  }
  const out: { name: string; sub: string }[] = [];
  for (const [dev, ids] of byDevice) {
    const states = ids.map((i) => hass.states[i]).filter(Boolean);
    if (!states.length || !states.every((s) => s.state === 'unavailable')) continue;
    const since = states.map((s) => s.last_changed).sort()[0];
    const d = hass.devices?.[dev];
    const names = [d?.name_by_user, d?.name].filter(Boolean).map((n) => String(n).toLowerCase());
    const platforms = ids.map((i) => hass.entities?.[i]?.platform).filter(Boolean).map((p) => `integration:${p}`);
    if (names.some((n) => ig.includes(n)) || ids.some((i) => ig.includes(i)) || platforms.some((p) => ig.includes(p))) continue; // ignored in the card YAML
    out.push({ name: d?.name_by_user || d?.name || 'Device', sub: `${d?.model ?? 'Device'} · last seen ${ago(since)}` });
  }
  return out;
}

/**
 * Battery sensors, lowest first. Sensors matching `battery_exclude` are left out (by default the wall
 * iPad, the car and the vacuum, which have their own places).
 */
function batteries(hass: Hass, a: AlertOptions) {
  const exclude = a.battery_exclude.map((x) => x.trim().toLowerCase()).filter(Boolean);
  return Object.values(hass.states)
    .filter((e) => e.entity_id.startsWith('sensor.') && e.attributes.device_class === 'battery' && !exclude.some((x) => e.entity_id.includes(x)))
    .map((e) => {
      const v = Math.round(Number(e.state));
      const level: Level | undefined = !Number.isFinite(v) ? undefined : v < a.battery_alert ? 'alert' : v < a.battery_warn ? 'warn' : undefined;
      return { name: String(e.attributes.friendly_name ?? e.entity_id).replace(/\s*battery$/i, ''), v, level };
    })
    .filter((b) => Number.isFinite(b.v))
    .sort((a, b) => a.v - b.v);
}

function upkeep(hass: Hass, a: AlertOptions) {
  const items: { name: string; v: number; unit: string; level?: Level; ring?: number }[] = [];
  for (const p of E.vacuum.consumables) {
    const h = Number(hass.states[p.id]?.state);
    if (!Number.isFinite(h)) continue;
    items.push({ name: p.name, v: Math.max(0, Math.round(h)), unit: 'h', level: h <= 0 ? 'alert' : h < a.vacuum_part_hours ? 'warn' : undefined });
  }
  const used = Number(hass.states[E.acFilter]?.state);
  if (Number.isFinite(used))
    items.push({ name: 'AC filter', v: Math.round(used), unit: '% used', level: used >= 100 ? 'alert' : used >= a.ac_filter_warn ? 'warn' : undefined, ring: Math.max(0, 100 - used) });
  return items;
}

/** Everything Maintenance shows, plus the overall level for the wrench dot and status header. */
export function useMaintenance() {
  const hass = useHass();
  const { ignore_offline, alerts } = useConfig();
  const upd = updates(hass);
  const off = offlineDevices(hass, ignore_offline);
  const leakWet = hass.states[E.leak]?.state === 'on';
  const bat = batteries(hass, alerts);
  const upk = upkeep(hass, alerts);
  const backup = hass.states['sensor.backup_last_successful_automatic_backup']?.state;
  const backupTime = backup ? Date.parse(backup) : NaN;
  const backupOld = !Number.isFinite(backupTime) || Date.now() - backupTime > alerts.backup_days * 86400_000; // no good backup in N days (default 3) → amber
  const levels = {
    upd: undefined as Level | undefined, // updates never raise an alert
    backup: backupOld ? ('warn' as Level) : undefined,
    off: off.length ? ('warn' as Level) : undefined,
    safe: leakWet ? ('alert' as Level) : undefined,
    bat: worst(bat.map((b) => b.level)),
    upk: worst(upk.map((u) => u.level)),
  };
  // Card setting alerts.issue_count: "items" (default) counts every problem on its own
  // (3 offline devices + 1 low battery = 4 issues); "categories" counts each section with a problem once.
  const issues =
    alerts.issue_count === 'categories'
      ? Object.values(levels).filter(Boolean).length
      : (levels.backup ? 1 : 0) + off.length + (leakWet ? 1 : 0) + bat.filter((b) => b.level).length + upk.filter((u) => u.level).length;
  const overall = worst(Object.values(levels));
  return { upd, off, leakWet, bat, upk, levels, issues, overall, backupTime, backupOld };
}

/** Texts for the status header: the word ("All good" / "3 issues"), backup time, HA version, devices. */
export function useStatusSummary() {
  const hass = useHass();
  const m = useMaintenance();
  const backupText = Number.isFinite(m.backupTime)
    ? (() => {
        const d = new Date(m.backupTime);
        return `${d.getDate()} ${d.toLocaleString('en-GB', { month: 'short' })} · ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
      })()
    : '–';
  const statusWord = m.issues ? `${m.issues} issue${m.issues === 1 ? '' : 's'}` : 'All good';
  const statusColour = m.overall === 'alert' ? c.red : m.overall === 'warn' ? c.amber : c.green;
  const devicesText = m.off.length ? `${m.off.length} device${m.off.length === 1 ? '' : 's'} offline` : 'All online';
  const backupDate = Number.isFinite(m.backupTime) ? (() => { const d = new Date(m.backupTime); return `${d.getDate()} ${d.toLocaleString('en-GB', { month: 'short' })}`; })() : '–';
  return { m, backupText, backupDate, statusWord, statusColour, version: hass.config?.version ?? '–', devicesText };
}

/* ---------- view ---------- */

function Ring({ pct, colour, aria, size = 40 }: { pct: number; colour: string; aria: string; size?: number }) {
  // The circle's circumference is 2π·16 ≈ 100.5, so the dash length is the percentage (×1.005)
  const dash = `${(Math.max(0, Math.min(100, pct)) * 1.005).toFixed(1)} 101`;
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" role="img" aria-label={aria} style={{ flex: 'none', transform: 'rotate(-90deg)' }}>
      <circle cx={20} cy={20} r={16} fill="none" stroke={c.ring} strokeWidth={4} />
      <circle cx={20} cy={20} r={16} fill="none" stroke={colour} strokeWidth={4} strokeLinecap="round" strokeDasharray={dash} />
    </svg>
  );
}

/** True when the phone renders the sections: each one is then its own card (concept, 30 Nov). */
const PhoneLook = createContext(false);

function Section({ icon, name, summary, bad, open, onToggle, children }: { icon: string; name: string; summary: string; bad: boolean; open: boolean; onToggle: () => void; children: ReactNode }) {
  const phone = useContext(PhoneLook);
  const box: CSSProperties = phone ? { background: c.card, border: `1px solid ${c.hairline}`, borderRadius: 16 } : {};
  // Sections with a problem are always open; healthy ones fold to one row
  if (!bad && !open)
    return (
      <button onClick={onToggle} style={{ height: phone ? 54 : 44, borderRadius: 12, background: c.area, display: 'flex', alignItems: 'center', gap: phone ? 10 : 6, padding: phone ? '0 14px' : '0 8px', textAlign: 'left', flex: 'none', ...box }}>
        <Icon path={icon} />
        <span style={{ fontSize: 15, fontWeight: 500 }}>{name}</span>
        <span className="ellipsis" style={{ flex: 1, minWidth: 0, textAlign: 'right', fontSize: 13, color: c.label }}>
          {summary}
        </span>
        <Icon path={mdiChevronDown} />
      </button>
    );
  return (
    <Area className="appear" style={{ display: 'flex', flexDirection: 'column', gap: space.gap, flex: 'none', ...(phone ? { ...box, padding: 14 } : {}) }}>
      <button onClick={bad ? undefined : onToggle} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 15, fontWeight: 500, background: 'transparent', textAlign: 'left', height: 28, cursor: bad ? 'default' : 'pointer' }}>
        <Icon path={icon} />
        <span style={{ flex: 1 }}>{name}</span>
        {!bad && <Icon path={mdiChevronUp} />}
      </button>
      {children}
    </Area>
  );
}

const Row = ({ title, sub, right, rightColour }: { title: string; sub?: string; right?: string; rightColour?: string }) => (
  <div style={{ background: c.control, borderRadius: 12, padding: space.gap, display: 'flex', alignItems: 'center', gap: 10 }}>
    <div style={{ flex: 1, minWidth: 0 }}>
      <div className="ellipsis" style={{ fontSize: 15, fontWeight: sub ? 500 : 400 }}>
        {title}
      </div>
      {sub && (
        <div className="ellipsis" style={{ fontSize: 13, color: c.label }}>
          {sub}
        </div>
      )}
    </div>
    {right && <span style={{ fontSize: 15, fontWeight: 500, color: rightColour }}>{right}</span>}
  </div>
);

/**
 * A battery / upkeep tile. Phone: name and value on the left, ring on the right. Wall (narrow
 * tiles in the System status sheet): the name gets the full width, value and a smaller ring below.
 */
const Stat = ({ name, value, unit, colour, ring }: { name: string; value: number; unit: string; colour: string; ring?: (size: number) => ReactNode }) => {
  const phone = useContext(PhoneLook);
  const val = (
    <div style={{ fontSize: phone ? 22 : 20, fontWeight: 500, whiteSpace: 'nowrap', lineHeight: 1.2, color: colour }}>
      {value}
      <span className="unit">{unit}</span>
    </div>
  );
  if (!phone)
    return (
      <div style={{ background: c.control, borderRadius: 12, padding: '8px 10px', display: 'flex', flexDirection: 'column', gap: 4, minWidth: 0 }}>
        <div className="ellipsis" style={{ fontSize: 12, color: c.label }}>
          {name}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
          {val}
          {ring?.(28)}
        </div>
      </div>
    );
  return (
    <div style={{ background: c.control, borderRadius: 12, padding: space.gap, display: 'flex', alignItems: 'center', gap: space.gap, minHeight: 72 }}>
      <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 4 }}>
        <div className="clamp2" style={{ fontSize: 13, color: c.label, lineHeight: 1.3 }}>
          {name}
        </div>
        {val}
      </div>
      {ring?.(40)}
    </div>
  );
};

/**
 * The wall shows its own status header and scrolls inside the panel. The phone passes `header`
 * (its status card with the settings button) and `page` (the tab page scrolls, not this list).
 */
export function Maintenance({ header, page = false }: { header?: ReactNode; page?: boolean } = {}) {
  const { m, backupDate, statusWord, statusColour, version } = useStatusSummary();
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const tog = (k: string) => setOpen((o) => ({ ...o, [k]: !o[k] }));

  const lowest = m.bat[0];
  const alertsCfg = useConfig().alerts;
  const nextUpk = [...m.upk].filter((u) => u.unit === 'h').sort((a, b) => a.v - b.v)[0];
  const sections = [
    {
      k: 'upd',
      node: (
        <Section key="upd" icon={mdiUpdate} name="Updates" summary={m.upd.length ? `${m.upd.length} available` : 'Up to date'} bad={false} open={!!open.upd} onToggle={() => tog('upd')}>
          {m.upd.length ? m.upd.map((u) => <Row key={u.name} title={u.name} sub={u.sub} />) : <Row title="Everything is up to date" />}
        </Section>
      ),
    },
    {
      k: 'off',
      node: (
        <Section key="off" icon={mdiLanDisconnect} name="Offline devices" summary={m.off.length ? `${m.off.length} offline` : 'All online'} bad={!!m.levels.off} open={!!open.off} onToggle={() => tog('off')}>
          {m.off.length ? (
            m.off.map((d) => <Row key={d.name + d.sub} title={d.name} sub={d.sub} right="Offline" rightColour={c.amber} />)
          ) : (
            <Row title="All devices online" right="None offline" rightColour={c.green} />
          )}
        </Section>
      ),
    },
    {
      k: 'safe',
      node: (
        <Section key="safe" icon={mdiShieldCheckOutline} name="Safety" summary={m.leakWet ? 'Leak!' : 'Leak sensor dry'} bad={!!m.levels.safe} open={!!open.safe} onToggle={() => tog('safe')}>
          <Row title="Kitchen leak sensor" right={m.leakWet ? 'Wet' : 'Dry'} rightColour={m.leakWet ? c.red : c.green} />
        </Section>
      ),
    },
    {
      k: 'bat',
      node: (
        <Section
          key="bat"
          icon={mdiBatteryHigh}
          name="Batteries"
          summary={lowest ? `${lowest.level ? 'Low' : `All above ${alertsCfg.battery_warn} %`} · lowest ${lowest.v} %` : 'No battery sensors'}
          bad={!!m.levels.bat}
          open={!!open.bat}
          onToggle={() => tog('bat')}
        >
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: space.gap }}>
            {m.bat.map((b) => (
              <Stat key={b.name} name={b.name} value={b.v} unit="%" colour={levelColour(b.level)} ring={(size) => <Ring size={size} pct={b.v} colour={levelColour(b.level, c.forecastIcon)} aria={`${b.name} battery ${b.v} %`} />} />
            ))}
          </div>
        </Section>
      ),
    },
    {
      k: 'upk',
      node: (
        <Section
          key="upk"
          icon={mdiWrenchOutline}
          name="Upkeep"
          summary={m.levels.upk ? 'Something is due' : nextUpk ? `Nothing due · next: ${nextUpk.name.toLowerCase()} ${nextUpk.v} h` : 'Nothing due'}
          bad={!!m.levels.upk}
          open={!!open.upk}
          onToggle={() => tog('upk')}
        >
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: space.gap }}>
            {m.upk.map((u) => (
              <Stat
                key={u.name}
                name={u.name}
                value={u.v}
                unit={u.unit}
                colour={levelColour(u.level)}
                ring={u.ring !== undefined ? (size) => <Ring size={size} pct={u.ring!} colour={levelColour(u.level, c.forecastIcon)} aria={`${u.name}, ${Math.round(u.ring!)} % life left`} /> : undefined}
              />
            ))}
          </div>
        </Section>
      ),
    },
  ];
  // Sections with an amber/red item move to the top; updates never move up
  const ordered = [...sections].sort((a, b) => Number(!!m.levels[b.k as keyof typeof m.levels]) - Number(!!m.levels[a.k as keyof typeof m.levels]));

  return (
    <PhoneLook.Provider value={page}>
    <div className={page ? 'appear' : 'scroll appear'} style={{ flex: page ? 'none' : 1, minHeight: 0, display: 'flex', flexDirection: 'column', gap: space.gap, paddingBottom: page ? 0 : 16 }}>
      {header ?? (
        // Wall header: status word with its badge, then backup / HA / devices as label-over-value columns
        <Area style={{ flex: 'none', display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <Badge size={40} bg={m.overall ? alpha(statusColour, 14) : c.controlInArea}>
              <Icon path={mdiWrenchOutline} size={22} color={statusColour} />
            </Badge>
            <div style={{ fontSize: 28, fontWeight: 600, letterSpacing: -0.5, lineHeight: 1.1, whiteSpace: 'nowrap', color: statusColour }}>{statusWord}</div>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.25fr 1fr', gap: 8 }}>
            {[
              ['Last backup', backupDate, m.backupOld ? c.amber : c.text],
              ['Home Assistant', version, c.text],
              m.off.length ? ['Devices', `${m.off.length} offline`, c.amber] : ['All devices', 'Online', c.text],
            ].map(([k, v, col]) => (
              <div key={k} style={{ minWidth: 0 }}>
                <div className="ellipsis" style={{ fontSize: 12, color: c.label }}>{k}</div>
                <div className="ellipsis" style={{ fontSize: 15, fontWeight: 600, marginTop: 2, color: col, fontVariantNumeric: 'tabular-nums' }}>{v}</div>
              </div>
            ))}
          </div>
        </Area>
      )}
      {ordered.map((s) => s.node)}
    </div>
    </PhoneLook.Provider>
  );
}
