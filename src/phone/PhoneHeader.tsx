/**
 * Phone header, the same on every tab: a weather scene (src/scene.ts — weather group, day/night from
 * sunrise/sunset, snowy ground below 0 °C) that runs up behind the iPhone status bar. HA's own header
 * is hidden by Kiosk Mode on phones; the "HA Dash phone" theme paints the status-bar strip (#08110c with the Green palette),
 * so the sky fades from that colour at the top. Text sits on plain sky; the picture is only in the
 * 32 px horizon strip at the bottom.
 *
 * On it: outdoor temperature and conditions, indoor temperature, the electricity price and the
 * system status. Weather/indoor/price open Climate; the status opens Status.
 */
import { mdiLightningBoltOutline, mdiWrenchOutline, mdiThermometer } from '@mdi/js';
import { Icon } from '../ui';
import { alpha, c, tempColour } from '../tokens';
import { E } from '../entities';
import { useNumber } from '../hass';
import { CONDITION, conditionIcon, fmtTemp } from '../sections/Weather';
import { usePriceNow } from '../sections/Price';
import { useStatusSummary } from '../sections/Maintenance';
import { useEffect, useRef, useState } from 'react';
import { phoneStrip, useScene, type SceneGroup } from '../scene';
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

const glass = 'rgba(8,20,13,.6)';
/** Every pill is the same width whatever it holds (room for "125 c" / "12°" / "12"). */
const PILL_W = 74;
const pill = { width: PILL_W, height: 36, borderRadius: 11, padding: '0 6px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 4, fontSize: 15, fontWeight: 600, flex: 'none', whiteSpace: 'nowrap', ...num } as const;

/**
 * HA (with its header hidden) starts the card just below the iPhone status bar, and the strip above
 * shows the theme's background. To make the picture's sky continue up behind the clock/battery, a
 * fixed bar the height of the status bar is painted in the sky colour — only when the header really
 * sits right under that strip, and only if `position: fixed` lands at the top of the screen.
 */
function useStatusFill(header: React.RefObject<HTMLElement>, fill: React.RefObject<HTMLElement>) {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const check = () => {
      const h = header.current?.getBoundingClientRect().top ?? 0;
      const f = fill.current;
      if (!f) return;
      const inset = f.offsetHeight; // = env(safe-area-inset-top)
      const fixedAtTop = Math.abs(f.getBoundingClientRect().top) < 1;
      setShow(inset > 0 && fixedAtTop && h > 0 && Math.abs(h - inset) <= 4);
    };
    check();
    const t = setInterval(check, 1000);
    window.addEventListener('resize', check);
    return () => {
      clearInterval(t);
      window.removeEventListener('resize', check);
    };
  }, [header, fill]);
  return show;
}

/** The picture header; taps on outdoor go to Climate, on the status pill to Status. */
export function PhoneHeader({ atTop, onClimate, onStatus }: { atTop: boolean; onClimate: () => void; onStatus: () => void }) {
  const outdoor = useNumber(E.outdoorTemp);
  const scene = useScene();
  const indoor = useNumber(E.rooms[0].temp);
  const price = usePriceNow();
  const st = useStatusSummary();
  const level = st.m.overall;
  const statusBg = level === 'alert' ? c.redTint : level === 'warn' ? c.amberTint : glass;
  const word = CONDITION[scene.cond]?.[0] ?? 'Outdoor';
  const headerRef = useRef<HTMLElement>(null);
  const fillRef = useRef<HTMLDivElement>(null);
  const fill = useStatusFill(headerRef, fillRef);

  return (
    <>
    <div
      ref={fillRef}
      aria-hidden="true"
      style={{ position: 'fixed', top: 0, left: 0, right: 0, height: 'env(safe-area-inset-top)', background: scene.sky, zIndex: 2, pointerEvents: 'none', opacity: fill ? 1 : 0, transition: 'background-color 600ms ease-out' }}
    />
    <header
      ref={headerRef}
      style={{
        position: 'relative',
        flex: 'none',
        overflow: 'hidden',
        // One flat sky (the status-bar strip above is filled with the same colour, see useStatusFill)
        background: scene.sky,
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
        <button onClick={onStatus} aria-label={`System status: ${st.statusWord}`} style={{ ...pill, fontSize: 13, background: statusBg, color: c.text /* text stays white; only the icon (and border) carry the colour */, border: level ? `1px solid ${alpha(st.statusColour, 30)}` : 0 }}>
          <Icon path={mdiWrenchOutline} size={16} color={st.statusColour} />
          {level ? st.m.issues : 'OK'}
        </button>
      </div>
    </header>
    </>
  );
}
