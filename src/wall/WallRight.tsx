/**
 * Wall, right column (concept board Main, 30 Nov): the car and AC cards. The vacuum card is the
 * phone's (PhoneVacuum `wall`). Their More views open as sheets over the column (Wall.tsx).
 */
import { mdiWeatherWindy, mdiCarElectric, mdiChevronRight, mdiFan, mdiFire, mdiLockOpenVariantOutline, mdiLockOutline, mdiMinus, mdiPlus, mdiPower, mdiSnowflake, mdiThermostatAuto } from '@mdi/js';
import { Icon } from '../ui';
import { c, tempColour } from '../tokens';
import { E } from '../entities';
import { useCall, useEntity, useNumber, useStateValue } from '../hass';
import { useConfig } from '../config';
import { ago, CmdButton, duration, useCarAlerts, useCarCommand, type SubView } from '../sections/Car';
import { useAc } from '../sections/Climate';
import { fmtTemp } from '../sections/Weather';
import { Badge, lbl, num, P, PBtn, PCard } from '../phone/ui';

const C = E.car;

export function CarCard({ open }: { open: (v: SubView) => void }) {
  const call = useCall();
  const cmd = useCarCommand();
  const { car_image } = useConfig();
  const range = useNumber(C.range);
  const battery = useNumber(C.battery);
  const charging = useEntity(C.charging)?.state === 'on';
  const plugged = useEntity(C.plugged)?.state === 'on';
  const chargeMin = useNumber(C.chargeDuration);
  const updated = useStateValue(C.lastUpdated);
  const locked = useStateValue(C.lock) !== 'unlocked';
  const climateOn = useEntity(C.climate)?.state === 'on';
  const alerts = useCarAlerts();
  const worst = alerts.some((a) => a.level === 'alert') ? c.red : c.amber;
  const pct = battery === undefined ? 0 : Math.max(0, Math.min(100, battery));

  return (
    <PCard style={{ flex: '0 1 216px', minHeight: 204, overflow: 'hidden', gap: 10 }}>
      {car_image ? (
        <img
          src={car_image}
          alt=""
          onError={(e) => (e.currentTarget.style.display = 'none')}
          style={{
            position: 'absolute',
            right: 16,
            top: 24,
            width: '44%',
            height: 103,
            objectFit: 'contain',
            objectPosition: 'right center',
          }}
        />
      ) : (
        <Icon path={mdiCarElectric} size={72} color={c.ring} style={{ position: 'absolute', right: 28, top: 36 }} />
      )}
      <div
        style={{
          flex: 1,
          minHeight: 0,
          display: 'flex',
          flexDirection: 'column',
          position: 'relative',
        }}
      >
        <span style={lbl}>Range</span>
        <div style={{ fontSize: 40, fontWeight: 600, lineHeight: 1.1, ...num }}>
          {range === undefined ? '–' : Math.round(range)}
          <span
            style={{
              fontSize: 16,
              color: c.label,
              fontWeight: 500,
              letterSpacing: 0,
            }}
          >
            {' '}
            km
          </span>
        </div>
        <div
          style={{
            fontSize: 13,
            marginTop: 2,
            color: charging ? c.green : c.label,
          }}
        >
          {charging ? `Charging${chargeMin ? ` · ${duration(chargeMin)} left` : ''}` : plugged ? 'Plugged in' : 'Not charging'}
        </div>
        <div
          style={{
            width: 120,
            height: 6,
            borderRadius: 3,
            background: c.controlInArea,
            marginTop: 10,
            overflow: 'hidden',
          }}
        >
          <div
            style={{
              width: `${pct}%`,
              height: '100%',
              borderRadius: 3,
              background: pct < 20 ? c.amber : c.green,
            }}
          />
        </div>
        {alerts.length ? (
          <button
            onClick={() => open('carMore')}
            style={{
              marginTop: 6,
              fontSize: 12,
              fontWeight: 600,
              color: worst,
              textAlign: 'left',
              display: 'flex',
              alignItems: 'center',
              gap: 2,
              width: 'fit-content',
            }}
          >
            {alerts.map((a) => a.text).join(' · ')}
            <Icon path={mdiChevronRight} size={14} color={worst} />
          </button>
        ) : (
          <div style={{ fontSize: 12, color: c.label, marginTop: 6 }}>
            Battery {battery === undefined ? '–' : `${Math.round(battery)} %`} · {ago(updated)}
          </div>
        )}
      </div>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
          gap: 8,
          flex: 'none',
          position: 'relative',
        }}
      >
        {locked ? (
          // Unlock goes through the PIN pad; the pad itself marks the command as sent
          <PBtn disabled={cmd.busy('lock')} onClick={() => open('pin')}>
            <Icon path={cmd.status('lock') === 'sent' ? mdiLockOpenVariantOutline : mdiLockOutline} size={18} color={c.text} />
            {cmd.status('lock') === 'sent' ? 'Sent' : cmd.status('lock') === 'sending' ? 'Sending…' : 'Unlock'}
          </PBtn>
        ) : (
          <CmdButton k="lock" cmd={cmd} icon={mdiLockOutline} onClick={() => call('lock.lock', C.lock)} style={{ borderRadius: P.btn }}>
            Lock
          </CmdButton>
        )}
        <CmdButton
          k="climate"
          cmd={cmd}
          kind={climateOn ? 'on' : 'default'}
          icon={mdiFan}
          onClick={() => call(climateOn ? 'switch.turn_off' : 'switch.turn_on', C.climate)}
          style={{ borderRadius: P.btn }}
        >
          Climate
        </CmdButton>
        <PBtn onClick={() => open('carMore')}>
          More
          <Icon path={mdiChevronRight} size={14} color={c.text} />
        </PBtn>
      </div>
    </PCard>
  );
}

const QUICK: [string, string, string][] = [
  ['heat', 'Heat', mdiFire],
  ['cool', 'Cool', mdiSnowflake],
  ['auto', 'Auto', mdiThermostatAuto],
];

export function AcCard({ onMore }: { onMore: () => void }) {
  const call = useCall();
  const { on, a, meta, mode } = useAc();
  const target: number | undefined = a.temperature;
  const step: number = a.target_temp_step ?? 1;
  const setTemp = (d: number) => {
    if (target === undefined) return;
    call('climate.set_temperature', E.ac, {
      temperature: Math.min(a.max_temp ?? 30, Math.max(a.min_temp ?? 16, target + d * step)),
    });
  };
  return (
    <PCard
      style={{
        flex: 'none',
        display: 'grid',
        gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
        gap: 8,
      }}
    >
      <div
        style={{
          gridColumn: 'span 3',
          display: 'flex',
          alignItems: 'center',
          gap: 10,
          minWidth: 0,
        }}
      >
        <Badge>
          <Icon path={mdiWeatherWindy} size={20} color={on ? c.text : c.icon} />
        </Badge>
        <div style={{ minWidth: 0 }}>
          <div style={lbl}>Air conditioner</div>
          <div
            className="ellipsis"
            style={{
              fontSize: 13,
              color: on ? c.textSoft : c.label,
              marginTop: 2,
            }}
          >
            {meta.map((m) => m.t).join(' · ')}
          </div>
        </div>
      </div>
      <PBtn on={on} pressed={on} label={on ? 'Turn AC off' : 'Turn AC on'} onClick={() => call(on ? 'climate.turn_off' : 'climate.turn_on', E.ac)}>
        <Icon path={mdiPower} size={20} color={on ? c.onSelected : c.textSoft} />
      </PBtn>
      <PBtn label="Lower target temperature" onClick={() => setTemp(-1)}>
        <Icon path={mdiMinus} size={20} color={c.textSoft} />
      </PBtn>
      <div
        style={{
          gridColumn: 'span 2',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontSize: 40,
          fontWeight: 600,
          lineHeight: 1,
          color: on ? tempColour(target) : c.label,
          ...num,
        }}
      >
        {target === undefined ? '–' : `${fmtTemp(target)}°`}
      </div>
      <PBtn label="Raise target temperature" onClick={() => setTemp(1)}>
        <Icon path={mdiPlus} size={20} color={c.textSoft} />
      </PBtn>
      {QUICK.map(([id, name, icon]) => {
        const sel = on && mode === id;
        return (
          <PBtn key={id} on={sel} pressed={sel} onClick={() => call('climate.set_hvac_mode', E.ac, { hvac_mode: id })}>
            <Icon path={icon} size={18} color={sel ? c.onSelected : c.textSoft} />
            {name}
          </PBtn>
        );
      })}
      <PBtn onClick={onMore}>
        More
        <Icon path={mdiChevronRight} size={14} color={c.text} />
      </PBtn>
    </PCard>
  );
}

/** One-line summary under the Car sheet's title (concept: "84 km · Battery 25 % · Charging"). */
export function CarSummary() {
  const range = useNumber(C.range);
  const battery = useNumber(C.battery);
  const charging = useEntity(C.charging)?.state === 'on';
  const plugged = useEntity(C.plugged)?.state === 'on';
  return (
    <>
      {range === undefined ? '–' : Math.round(range)} km · Battery {battery === undefined ? '–' : Math.round(battery)} % · {charging ? 'Charging' : plugged ? 'Plugged in' : 'Not plugged in'}
    </>
  );
}
