import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { LogoSymbol } from '../components/Logo'
import { Icon } from '../components/Icon'
import { useApp } from '../lib/app'
import { supabase } from '../lib/supabase'

function safeNext(raw: string | null): string {
  // Only same-site paths, never an absolute URL (no open redirect).
  return raw && raw.startsWith('/') && !raw.startsWith('//') ? raw : '/'
}

export default function SignIn() {
  const { t, i18n } = useTranslation()
  const { session, toast, errorMessage } = useApp()
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const next = safeNext(params.get('next'))
  const [email, setEmail] = useState('')
  const [sent, setSent] = useState(false)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (session) navigate(next, { replace: true })
  }, [session, next, navigate])

  const redirectTo = `${window.location.origin}${next}`

  async function magicLink(e: React.FormEvent) {
    e.preventDefault()
    if (!supabase) return toast(t('errors.backend_not_configured'))
    setBusy(true)
    const { error } = await supabase.auth.signInWithOtp({ email, options: { emailRedirectTo: redirectTo, data: { locale: i18n.language } } })
    setBusy(false)
    if (error) toast(errorMessage(error))
    else setSent(true)
  }

  async function google() {
    if (!supabase) return toast(t('errors.backend_not_configured'))
    const { error } = await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo } })
    if (error) toast(errorMessage(error))
  }

  return (
    <div className="page" style={{ gap: 18 }}>
      <Link to={next} className="ib" aria-label={t('common.close')}><Icon name="close" /></Link>
      <LogoSymbol size={56} />
      <h1>{t('signIn.title')}</h1>
      <p className="muted">{t('signIn.text')}</p>
      {sent ? (
        <div className="notice notice-info" role="status">{t('signIn.checkEmail', { email })}</div>
      ) : (
        <form onSubmit={magicLink} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div className="field">
            <label className="label" htmlFor="em">{t('signIn.email')}</label>
            <input id="em" className="input" type="email" required autoComplete="email" placeholder={t('signIn.emailPlaceholder')} value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <button type="submit" className="btn btn-primary btn-big" disabled={busy}>{t('signIn.sendLink')}</button>
        </form>
      )}
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, color: 'var(--muted)' }}>
        <span style={{ flex: 1, blockSize: 1, background: 'var(--line)' }} />{t('signIn.or')}<span style={{ flex: 1, blockSize: 1, background: 'var(--line)' }} />
      </div>
      <button type="button" className="btn btn-quiet btn-big" onClick={google}>{t('signIn.google')}</button>
      <p className="small muted">{t('signIn.footer')} <Link to="/privacidade">{t('signIn.footerLink')}</Link></p>
    </div>
  )
}
