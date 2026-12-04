export function LogoSymbol({ size = 40, mono = false }: { size?: number; mono?: boolean }) {
  return (
    <svg role="img" aria-label="Comida Livre" width={size} height={(size * 76) / 64} viewBox="0 0 64 76">
      <path d="M32 3C16.5 3 5 14.6 5 29.6 5 48 32 73 32 73s27-25 27-43.4C59 14.6 47.5 3 32 3z" fill={mono ? '#1F2A22' : '#346747'} />
      <circle cx="32" cy="32" r="14" fill={mono ? '#FFFFFF' : '#D8653D'} />
      {!mono && <circle cx="27" cy="27" r="3.2" fill="#F5F3E8" fillOpacity="0.55" />}
      <path d="M32 18c0-3 .6-5.4 2.2-7.4" stroke={mono ? '#FFFFFF' : '#F5F3E8'} strokeWidth="2.4" strokeLinecap="round" fill="none" />
      <path d="M34.5 12.5c4-5.2 10.2-6.4 15.2-4.2-2.2 5.4-8.6 8.2-15.2 4.2z" fill={mono ? '#FFFFFF' : '#A8C97F'} />
    </svg>
  )
}

export function LogoHorizontal({ size = 32 }: { size?: number }) {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
      <LogoSymbol size={size} />
      <span style={{ fontFamily: 'var(--serif)', fontSize: size * 0.8, color: 'var(--green)', lineHeight: 1 }}>
        Comida <span style={{ color: 'var(--terracotta-dark)' }}>Livre</span>
      </span>
    </span>
  )
}
