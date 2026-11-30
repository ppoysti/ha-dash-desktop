/**
 * Phone header, the same on every tab: a weather scene (src/scene.ts — weather group, day/night from
 * sunrise/sunset, snowy ground below 0 °C) that runs up behind the iPhone status bar. HA's own header
 * is hidden by Kiosk Mode on phones; the "HA Dash phone" theme paints the status-bar strip #101814,
 * so the sky fades from that colour at the top. Text sits on plain sky; the picture is only in the
 * 32 px horizon strip at the bottom.
 *
 * On it: outdoor temperature and conditions, indoor temperature, the electricity price and the
 * system status. Weather/indoor/price open Climate; the status opens Status.
 */
import { mdiLightningBoltOutline, mdiShieldAlertOutline, mdiShieldCheckOutline, mdiThermometer } from '@mdi/js';
import { Icon } from '../ui';
import { alpha, c, tempColour } from '../tokens';
import { E } from '../entities';
import { useNumber } from '../hass';
import { CONDITION, conditionIcon, fmtTemp } from '../sections/Weather';
import { usePriceNow } from '../sections/Price';
import { useStatusSummary } from '../sections/Maintenance';
import { phoneStrip, SCENE_TOP, useScene, type SceneGroup } from '../scene';
import { num, P } from './ui';

/** Height of the picture strip at the bottom of the header. */
const STRIP = 32;

/** Condition icon colour on the scene (same as the concept board). */
function iconColour(g: SceneGroup, day: boolean) {
  if (g === 'clear') return day ? c.amber : c.textSoft;
  if (g === 'rain' || g === 'snow') return c.blue;
  if (g === 'storm') return c.amber;
  return c.forecastIcon;
}

const glass = 'rgba(11,13,12,.6)';
const pill = { height: 36, borderRadius: 18, padding: '0 10px', display: 'flex', alignItems: 'center', gap: 4, fontSize: 15, fontWeight: 600, flex: 'none', ...num } as const;

export function PhoneHeader({ atTop, onClimate, onStatus }: { atTop: boolean; onClimate: () => void; onStatus: () => void }) {
  const outdoor = useNumber(E.outdoorTemp);
  const scene = useScene();
  const indoor = useNumber(E.rooms[0].temp);
  const price = usePriceNow();
  const st = useStatusSummary();
  const level = st.m.overall;
  const statusBg = level === 'alert' ? c.redTint : level === 'warn' ? c.amberTint : glass;
  const word = CONDITION[scene.cond]?.[0] ?? 'Outdoor';

  return (
    <header
      style={{
        position: 'relative',
        flex: 'none',
        overflow: 'hidden',
        // Under the status bar: fade from the theme's strip colour into the scene's sky
        background: atTop ? `linear-gradient(${SCENE_TOP} 0px, ${scene.sky} calc(env(safe-area-inset-top) + 4px))` : scene.sky,
        borderRadius: `0 0 ${P.card + 6}px ${P.card + 6}px`,
        paddingTop: atTop ? 'max(12px, calc(env(safe-area-inset-top) + 4px))' : 12,
        paddingBottom: STRIP + 2,
        paddingLeft: P.page,
        paddingRight: P.page,
        transition: 'background-color 600ms ease-out',
      }}
    >
      <svg
        aria-hidden="true"
        viewBox={`0 0 393 ${STRIP}`}
        preserveAspectRatio="xMidYMax slice"
        style={{ position: 'absolute', left: 0, right: 0, bottom: 0, width: '100%', height: STRIP }}
        // Fixed drawing from src/scene.ts (numbers only, no user data)
        dangerouslySetInnerHTML={{ __html: phoneStrip(scene.group, scene.day, scene.cold) }}
      />
      <div style={{ position: 'relative', height: 44, display: 'flex', alignItems: 'center', gap: 8 }}>
        <button onClick={onClimate} aria-label={`Outdoor ${outdoor === undefined ? '' : `${fmtTemp(outdoor)}°, `}${word}`} style={{ flex: 1, minWidth: 0, height: 44, background: 'transparent', display: 'flex', alignItems: 'center', gap: 8, textAlign: 'left', color: c.text }}>
          {scene.cond && <Icon path={conditionIcon(scene.cond, new Date(), !scene.day)} size={22} color={iconColour(scene.group, scene.day)} />}
          <span style={{ minWidth: 0 }}>
            <span style={{ display: 'block', fontSize: 24, fontWeight: 600, lineHeight: 1, color: '#ffffff', ...num }}>{outdoor === undefined ? '–' : `${fmtTemp(outdoor)}°`}</span>
            <span className="ellipsis" style={{ display: 'block', fontSize: 12, color: '#e3e8e4', marginTop: 3 }}>
              {word}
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
