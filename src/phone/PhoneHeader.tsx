/**
 * Phone header, the same on every tab: a small night scene that runs up behind the iPhone status
 * bar (HA's own header is hidden by Kiosk Mode on phones; the "HA Dash phone" theme paints the
 * status-bar strip #101814, the colour at the top of this picture). On it: outdoor temperature and
 * conditions, indoor temperature, the electricity price and the system status. Tapping the
 * weather/indoor/price opens Climate; tapping the status opens Status.
 */
import { mdiLightningBoltOutline, mdiShieldAlertOutline, mdiShieldCheckOutline, mdiThermometer } from '@mdi/js';
import { Icon } from '../ui';
import { alpha, c, tempColour } from '../tokens';
import { E } from '../entities';
import { useEntity, useNumber } from '../hass';
import { CONDITION, conditionIcon, fmtTemp } from '../sections/Weather';
import { usePriceNow } from '../sections/Price';
import { useStatusSummary } from '../sections/Maintenance';
import { num, P } from './ui';

/** Sky colour at the top of the picture; the phone theme uses the same for the status bar. */
export const SKY = '#101814';

function Scene() {
  // Drawn for a 393 × 124 box; "slice" keeps the hills at the bottom on any width/height.
  return (
    <svg aria-hidden="true" viewBox="0 0 393 124" preserveAspectRatio="xMidYMax slice" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}>
      <rect width="393" height="124" fill={SKY} />
      <path d="M-10 56 C 80 22, 170 76, 260 40 S 380 26, 410 22 L 410 46 C 320 58, 260 82, 180 74 S 40 84,-10 94Z" fill="#8CD47E" opacity=".16" />
      <circle cx="350" cy="78" r="9" fill="#eef2ec" opacity=".9" />
      <g fill="#eef2ec" opacity=".5">
        <circle cx="40" cy="64" r="1.1" />
        <circle cx="292" cy="70" r="1" />
        <circle cx="210" cy="62" r="1.2" />
      </g>
      <path d="M0 104 C 80 88, 150 102, 220 94 S 340 86, 393 98 L393 124 L0 124Z" fill="#1c2b21" />
      <g fill="#0e1611">
        <path d="M300 104 l8 -24 l8 24z" />
        <path d="M314 106 l6 -18 l6 18z" />
        <path d="M70 108 l7 -20 l7 20z" />
      </g>
      <path d="M0 118 C 100 110, 200 120, 290 114 S 370 112, 393 116 L393 124 L0 124Z" fill="#d5ddd3" />
    </svg>
  );
}

const glass = 'rgba(11,13,12,.6)';
const pill = { height: 36, borderRadius: 18, padding: '0 10px', display: 'flex', alignItems: 'center', gap: 4, fontSize: 15, fontWeight: 600, flex: 'none', ...num } as const;

export function PhoneHeader({ atTop, onClimate, onStatus }: { atTop: boolean; onClimate: () => void; onStatus: () => void }) {
  const outdoor = useNumber(E.outdoorTemp);
  const cond = useEntity(E.weather)?.state ?? '';
  const indoor = useNumber(E.rooms[0].temp);
  const price = usePriceNow();
  const st = useStatusSummary();
  const level = st.m.overall;
  const statusBg = level === 'alert' ? c.redTint : level === 'warn' ? c.amberTint : glass;

  return (
    <header
      style={{
        position: 'relative',
        flex: 'none',
        overflow: 'hidden',
        background: SKY,
        borderRadius: `0 0 ${P.card + 6}px ${P.card + 6}px`,
        // Under the status bar when the card starts at the top of the screen
        paddingTop: atTop ? 'max(12px, calc(env(safe-area-inset-top) + 4px))' : 12,
        paddingBottom: 22,
        paddingLeft: P.page,
        paddingRight: P.page,
      }}
    >
      <Scene />
      <div style={{ position: 'relative', height: 44, display: 'flex', alignItems: 'center', gap: 8 }}>
        <button onClick={onClimate} aria-label="Outdoor temperature and weather" style={{ flex: 1, minWidth: 0, height: 44, background: 'transparent', display: 'flex', alignItems: 'center', gap: 8, textAlign: 'left', color: c.text }}>
          {cond && <Icon path={conditionIcon(cond, new Date())} size={24} color={outdoor !== undefined && outdoor < 0 ? c.tempCold : c.forecastIcon} />}
          <span style={{ minWidth: 0 }}>
            <span style={{ display: 'block', fontSize: 24, fontWeight: 600, lineHeight: 1, color: '#ffffff', ...num }}>{outdoor === undefined ? '–' : `${fmtTemp(outdoor)}°`}</span>
            <span className="ellipsis" style={{ display: 'block', fontSize: 12, color: c.textSoft, marginTop: 3 }}>
              {CONDITION[cond]?.[0] ?? 'Outdoor'}
            </span>
          </span>
        </button>
        <button onClick={onClimate} aria-label="Indoor temperature" style={{ ...pill, background: glass, color: c.text }}>
          <Icon path={mdiThermometer} size={16} color={tempColour(indoor)} />
          {indoor === undefined ? '–' : `${fmtTemp(indoor)}°`}
        </button>
        <button onClick={onClimate} aria-label="Electricity price now" style={{ ...pill, background: glass, color: c.text }}>
          <Icon path={mdiLightningBoltOutline} size={16} color={price.cents === undefined ? c.icon : price.colour} />
          {price.cents === undefined ? '–' : `${price.cents} c`}
        </button>
        <button onClick={onStatus} aria-label={`System status: ${st.statusWord}`} style={{ ...pill, fontSize: 13, background: statusBg, color: st.statusColour, border: level ? `1px solid ${alpha(st.statusColour, 30)}` : 0 }}>
          <Icon path={level ? mdiShieldAlertOutline : mdiShieldCheckOutline} size={16} color={st.statusColour} />
          {level ? st.m.issues : 'OK'}
        </button>
      </div>
    </header>
  );
}
