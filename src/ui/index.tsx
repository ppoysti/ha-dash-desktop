/**
 * Shared building blocks, so every section uses the same card, area, button, chip and strip
 * (decisions log → Design system). Sizes and colours come from tokens.ts.
 */
import type { CSSProperties, ReactNode } from 'react';
import { c, radius, size, space, levelColour, levelTint, type Level } from '../tokens';

/* ---------- Icon (MDI path) ---------- */
export function Icon({ path, size: s = size.iconInline, color = c.icon, style }: { path: string; size?: number; color?: string; style?: CSSProperties }) {
  return (
    <svg width={s} height={s} viewBox="0 0 24 24" fill={color} aria-hidden="true" style={{ flex: 'none', ...style }}>
      <path d={path} />
    </svg>
  );
}

/**
 * Any MDI icon by name ("mdi:television"), drawn by Home Assistant's own <ha-icon>
 * (so the bundle doesn't carry the whole icon set). Falls back to `fallback` outside HA.
 */
export function HaIcon({ icon, fallback, size: s = size.iconInline, color = c.icon }: { icon?: string; fallback: string; size?: number; color?: string }) {
  if (icon && typeof customElements !== 'undefined' && customElements.get('ha-icon')) {
    return (
      <span style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: s, height: s, color, flex: 'none', lineHeight: 0, ['--mdc-icon-size' as any]: `${s}px` }}>
        {/* @ts-expect-error custom element */}
        <ha-icon icon={icon} style={{ display: 'flex', width: s, height: s }} />
      </span>
    );
  }
  return <Icon path={fallback} size={s} color={color} />;
}

/* ---------- Surfaces ---------- */
/** Section card: #191919, hairline, radius 20, padding 8. */
export function Card({ children, style, className }: { children: ReactNode; style?: CSSProperties; className?: string }) {
  return (
    <section
      className={className}
      style={{
        background: c.card,
        border: `1px solid ${c.hairline}`,
        borderRadius: radius.card,
        padding: space.gap,
        minHeight: 0,
        minWidth: 0,
        display: 'flex',
        flexDirection: 'column',
        gap: space.gap,
        ...style,
      }}
    >
      {children}
    </section>
  );
}

/** Inner grey area: #212121, radius 12, padding 8. */
export function Area({ children, style, tint, className }: { children: ReactNode; style?: CSSProperties; tint?: string; className?: string }) {
  return (
    <div className={className} style={{ background: tint ?? c.area, borderRadius: radius.area, padding: space.gap, minHeight: 0, minWidth: 0, ...style }}>
      {children}
    </div>
  );
}

/* ---------- Text patterns ---------- */
export interface MetaLine {
  label?: string;
  value: ReactNode;
  color?: string;
}

/* ---------- Controls ---------- */
type BtnKind = 'default' | 'primary' | 'on';

/** The older 44 px button (car sheets): default / on / accent looks, optional disabled. */
export function Button({
  children,
  onClick,
  kind = 'default',
  inArea = false,
  disabled = false,
  style,
  label,
}: {
  children: ReactNode;
  onClick?: () => void;
  kind?: BtnKind;
  inArea?: boolean;
  disabled?: boolean;
  style?: CSSProperties;
  label?: string;
}) {
  // A disabled primary action (e.g. Clean with nothing selected) turns grey; other buttons keep their look, dimmed
  const greyOut = disabled && kind === 'primary';
  const bg = greyOut ? c.control : kind === 'default' ? (inArea ? c.controlInArea : c.control) : c.selected;
  const fg = greyOut ? c.disabled : kind === 'default' ? c.textSoft : c.onSelected;
  return (
    <button
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      style={{
        height: size.control,
        borderRadius: radius.control,
        background: bg,
        color: fg,
        fontSize: 15,
        fontWeight: kind === 'primary' && !disabled ? 700 : 500,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: space.iconText,
        minWidth: 0,
        opacity: disabled && !greyOut ? 0.55 : 1,
        ...style,
      }}
    >
      {children}
    </button>
  );
}

/** Small coloured status dot. */
export function Dot({ color }: { color: string }) {
  return <i style={{ width: size.dot, height: size.dot, borderRadius: '50%', background: color, flex: 'none', display: 'inline-block' }} />;
}

/* ---------- Alerts ---------- */
/** Alert strip: tinted, radius 12, dot + 15 px text. */
export function Strip({ level, children }: { level: Exclude<Level, 'ok'>; children: ReactNode }) {
  return (
    <div
      className="appear"
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 10,
        background: levelTint[level],
        borderRadius: radius.area,
        padding: space.gap,
        fontSize: 15,
        color: levelColour[level],
      }}
    >
      <Dot color={levelColour[level]} />
      {children}
    </div>
  );
}

/** Alert chip: 32 px, radius 10, tinted. */
export function Chip({ level, children, onClick, trailing }: { level: Exclude<Level, 'ok'>; children: ReactNode; onClick?: () => void; trailing?: ReactNode }) {
  return (
    <button
      className="appear"
      onClick={onClick}
      style={{
        height: 32,
        padding: trailing ? '0 6px 0 12px' : '0 12px',
        borderRadius: 10,
        background: levelTint[level],
        color: levelColour[level],
        fontSize: 13,
        fontWeight: 500,
        display: 'inline-flex',
        alignItems: 'center',
        gap: 6,
        alignSelf: 'flex-start',
        whiteSpace: 'nowrap',
      }}
    >
      <Dot color={levelColour[level]} />
      {children}
      {trailing}
    </button>
  );
}

