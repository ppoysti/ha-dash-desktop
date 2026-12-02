/**
 * Phone building blocks ("Nordic Night", concept canvas "HA Dash – Sleek concept", 30 Nov).
 * Same idea as src/ui but with the phone's sizes: cards radius 22 / padding 16, everything on a
 * card in one grey (c.area = c.control) with radius 14, buttons 44 px / radius 13.
 * Colours come from the phone palette (tokens.ts → phonePalette) via the usual CSS variables.
 */
import type React from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { c } from '../tokens';
import { Icon } from '../ui';

/** MOCKUP (header-mock): dev switches for comparing variants on the canvas (?hdr=1, ?mop=b). */
export const mockFlag = (k: string) => new URLSearchParams(location.search).get(k);

export const P = {
  page: 16, // side padding of a tab page
  gap: 12, // between cards, and between blocks inside a card
  card: 22,
  pad: 16,
  surface: 14, // radius of greys on a card
  btn: 13,
  tile: 16,
  control: 44,
} as const;

/** Big numbers: tabular digits, slightly tight. */
export const num: CSSProperties = { fontVariantNumeric: 'tabular-nums', letterSpacing: -0.5 };

/** A card: radius 22, padding 16, hairline border. `onClick` gets the raw event (taps on empty space). */
export function PCard({ children, style, className, onClick }: { children: ReactNode; style?: CSSProperties; className?: string; onClick?: (e: React.MouseEvent<HTMLElement>) => void }) {
  return (
    <section
      className={className}
      onClick={onClick}
      style={{ position: 'relative', background: c.card, border: `1px solid ${c.hairline}`, borderRadius: P.card, padding: P.pad, display: 'flex', flexDirection: 'column', gap: P.gap, minWidth: 0, ...style }}
    >
      {children}
    </section>
  );
}

/** Icon badge at the top-left of a card (AC, vacuum, light rooms): a rounded square like the buttons. */
export function Badge({ children, bg = c.control, size = 36 }: { children: ReactNode; bg?: string; size?: number }) {
  return <span style={{ width: size, height: size, borderRadius: Math.round(size * 0.33), background: bg, display: 'flex', alignItems: 'center', justifyContent: 'center', flex: 'none' }}>{children}</span>;
}

/**
 * A 44 px button. `on` = selected/active look (white), `accent` = the green primary action,
 * `warm` = lights-on amber. Default is the card grey.
 */
export function PBtn({
  children,
  onClick,
  on,
  accent,
  warm,
  label,
  disabled,
  style,
  pressed,
}: {
  children: ReactNode;
  onClick?: () => void;
  on?: boolean;
  accent?: boolean;
  warm?: boolean;
  label?: string;
  disabled?: boolean;
  style?: CSSProperties;
  pressed?: boolean;
}) {
  const bg = accent ? c.green : warm ? c.warm : on ? c.selected : c.control;
  const fg = accent || warm || on ? c.onSelected : c.text;
  return (
    <button
      aria-label={label}
      aria-pressed={pressed}
      disabled={disabled}
      onClick={onClick}
      style={{
        height: P.control,
        borderRadius: P.btn,
        background: bg,
        color: fg,
        fontSize: 15,
        fontWeight: accent ? 700 : 500,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 6,
        padding: '0 8px',
        minWidth: 0,
        opacity: disabled ? 0.4 : 1,
        ...style,
      }}
    >
      {children}
    </button>
  );
}

/** 13 px grey label. */
export const lbl: CSSProperties = { fontSize: 13, fontWeight: 500, color: c.label };

/**
 * Card header shared by the car, AC and vacuum cards (wall and phone): small label, the state in
 * one bold line, then a quiet meta line. `big` is the phone size (state 20 px), the wall uses 15 px.
 */
export function CardHead({ label, icon, iconColour, state, stateColour = c.text, meta, big = false, children }: { label: string; icon?: string; iconColour?: string; state: ReactNode; stateColour?: string; meta?: ReactNode; big?: boolean; children?: ReactNode }) {
  return (
    <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12, minWidth: 0 }}>
      <div style={{ flex: 1, minWidth: 0 }}>
        {icon ? (
          // Icon + label, like the wall's Outdoor / Indoor / Electricity cards
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <Icon path={icon} size={16} color={iconColour ?? c.icon} />
            <span style={lbl}>{label}</span>
          </div>
        ) : (
          <div style={lbl}>{label}</div>
        )}
        {big ? (
          <>
            <div className="ellipsis" style={{ fontSize: 20, fontWeight: 600, lineHeight: 1.25, marginTop: 2, color: stateColour }}>
              {state}
            </div>
            {meta !== undefined && (
              <div className="ellipsis" style={{ ...lbl, marginTop: 2 }}>
                {meta || '\u00a0'}
              </div>
            )}
          </>
        ) : (
          // Wall: one line — bold state, then the details in the label colour (saves a line for the tiles below)
          <div className="ellipsis" style={{ fontSize: 15, fontWeight: 600, lineHeight: 1.25, marginTop: 2, color: stateColour }}>
            {state}
            {meta ? <span style={{ fontWeight: 500, fontSize: 13, color: c.label }}> · {meta}</span> : null}
          </div>
        )}
      </div>
      {children}
    </div>
  );
}
