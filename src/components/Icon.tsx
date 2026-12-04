import { ICONS, UI } from '../lib/icons'

export function Icon({ name, size = 20, color = 'currentColor', strokeWidth = 2 }: { name: string; size?: number; color?: string; strokeWidth?: number }) {
  const paths = UI[name] ?? ICONS[name] ?? ''
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth}
      strokeLinecap="round" strokeLinejoin="round" dangerouslySetInnerHTML={{ __html: paths }} />
  )
}

/** Light icon on dark families, dark icon on the yellow family C (contrast rule). */
export function iconInk(family: string): string {
  return family === 'C' ? '#1F2A22' : '#FFFFFF'
}

export function CategoryDot({ color, icon, family, size = 44 }: { color: string; icon: string; family: string; size?: number }) {
  return (
    <span className="dot" style={{ background: color, inlineSize: size, blockSize: size, borderRadius: size / 2, display: 'flex', alignItems: 'center', justifyContent: 'center', flex: 'none' }}>
      <Icon name={icon} size={Math.round(size * 0.45)} color={iconInk(family)} strokeWidth={2.2} />
    </span>
  )
}
