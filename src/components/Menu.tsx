import { useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { LogoHorizontal } from './Logo'
import { useApp } from '../lib/app'
import { supabase } from '../lib/supabase'
import { LANGUAGES } from '../i18n'

export function Menu({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t, i18n } = useTranslation()
  const { session, role } = useApp()
  const first = useRef<HTMLAnchorElement>(null)

  useEffect(() => {
    if (!open) return
    first.current?.focus()
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!open) return null
  return (
    <>
      <div className="drawer-backdrop" onClick={onClose} />
      <nav className="drawer" aria-label={t('nav.menu')}>
        <div style={{ padding: '4px 12px 16px' }}><LogoHorizontal size={30} /></div>
        <Link ref={first} to="/" onClick={onClose}>{t('nav.explore')}</Link>
        <Link to="/lista" onClick={onClose}>{t('nav.list')}</Link>
        <Link to="/adicionar" onClick={onClose}>{t('nav.add')}</Link>
        {session ? <Link to="/perfil" onClick={onClose}>{t('nav.profile')}</Link> : <Link to="/entrar" onClick={onClose}>{t('nav.signIn')}</Link>}
        {(role === 'moderator' || role === 'admin') && <Link to="/moderacao" onClick={onClose}>{t('nav.moderation')}</Link>}
        <hr style={{ border: 0, borderBlockStart: '1px solid var(--line)', inlineSize: '100%' }} />
        <Link to="/seguranca" onClick={onClose}>{t('nav.safety')}</Link>
        <Link to="/sobre" onClick={onClose}>{t('nav.about')}</Link>
        <Link to="/dados" onClick={onClose}>{t('nav.data')}</Link>
        <Link to="/privacidade" onClick={onClose}>{t('nav.privacy')}</Link>
        <div className="field" style={{ padding: '12px' }}>
          <label className="label" htmlFor="lang">{t('nav.language')}</label>
          <select id="lang" className="input" value={i18n.language} onChange={(e) => void i18n.changeLanguage(e.target.value)}>
            {LANGUAGES.map((l) => <option key={l.code} value={l.code}>{l.label}</option>)}
          </select>
        </div>
        {session && supabase && (
          <button type="button" className="navlink" onClick={() => { void supabase!.auth.signOut(); onClose() }}>{t('nav.signOut')}</button>
        )}
        <p className="muted small" style={{ padding: '12px', marginBlockStart: 'auto' }}>{t('common.slogan')}</p>
      </nav>
    </>
  )
}
