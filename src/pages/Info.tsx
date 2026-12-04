import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { BackButton } from '../components/PageTop'
import { Icon } from '../components/Icon'
import { LogoSymbol } from '../components/Logo'
import { useApp } from '../lib/app'
import { exportMyData, publicStats } from '../lib/api'
import { backendConfigured } from '../lib/supabase'
import { downloadJson } from '../lib/download'

function useList<T = string>(key: string): T[] {
  const { t } = useTranslation()
  const v = t(key, { returnObjects: true })
  return Array.isArray(v) ? (v as T[]) : []
}

export function About() {
  const { t } = useTranslation()
  const pillars = useList<[string, string]>('about.pillars')
  const principles = useList('about.principles')
  return (
    <div className="page">
      <BackButton />
      <LogoSymbol size={48} />
      <span className="cap" style={{ color: 'var(--terracotta-dark)' }}>{t('about.kicker')}</span>
      <h1 style={{ fontSize: 32 }}>{t('about.title')}</h1>
      <p style={{ fontSize: 17 }}>{t('about.text')}</p>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 8 }}>
        {pillars.map(([title, sub]) => (
          <div key={title} className="card" style={{ display: 'flex', flexDirection: 'column' }}>
            <span style={{ fontFamily: 'var(--serif)', fontSize: 20, color: 'var(--green)' }}>{title}</span>
            <span className="small muted">{sub}</span>
          </div>
        ))}
      </div>
      <h2>{t('about.charter')}</h2>
      <ul className="plain">{principles.map((p) => <li key={p}>{p}</li>)}</ul>
      <p className="small muted">
        {t('about.credits')} <Link to="/dados">{t('about.dataLink')}</Link> · {t('about.code')}
      </p>
      <p style={{ fontFamily: 'var(--serif)', fontStyle: 'italic', color: 'var(--green)' }}>{t('common.slogan')}</p>
    </div>
  )
}

export function Safety() {
  const { t } = useTranslation()
  const rules = useList('safety.rules')
  const tips = useList('safety.tips')
  return (
    <div className="page">
      <BackButton />
      <h1>{t('safety.title')}</h1>
      <span className="cap">{t('safety.harvest')}</span>
      <div className="num-list">
        {rules.map((r, i) => <div className="r" key={r}><span className="n">{i + 1}</span>{r}</div>)}
      </div>
      <div className="notice notice-warn" style={{ flexDirection: 'column' }}>
        <strong style={{ display: 'flex', gap: 8, alignItems: 'center' }}><Icon name="warn" color="var(--warn-ink)" />{t('safety.beforeEating')}</strong>
        <span>{t('safety.beforeText')} <strong>{t('safety.beforeStrong')}</strong></span>
        <ul className="plain">{tips.map((x) => <li key={x}>{x}</li>)}</ul>
      </div>
      <div className="notice notice-danger" style={{ flexDirection: 'column' }}>
        <strong>{t('safety.never')}</strong>
        <span>{t('safety.neverText')}</span>
      </div>
    </div>
  )
}

export function Privacy() {
  const { t } = useTranslation()
  const { session, toast, errorMessage } = useApp()
  const navigate = useNavigate()
  const [tab, setTab] = useState<'privacy' | 'terms'>('privacy')
  const [removalOpen, setRemovalOpen] = useState(false)
  const items = useList<[string, string]>(tab === 'privacy' ? 'privacy.q' : 'privacy.terms')

  async function download() {
    if (!session) return navigate('/entrar?next=%2Fprivacidade')
    try {
      downloadJson(await exportMyData(), 'comidalivre-meus-dados.json')
    } catch (e) {
      toast(errorMessage(e))
    }
  }

  return (
    <div className="page">
      <BackButton />
      <h1>{t('privacy.title')}</h1>
      <div className="tabs" role="tablist">
        <button role="tab" type="button" className="tab" aria-selected={tab === 'privacy'} onClick={() => setTab('privacy')}>{t('privacy.tabPrivacy')}</button>
        <button role="tab" type="button" className="tab" aria-selected={tab === 'terms'} onClick={() => setTab('terms')}>{t('privacy.tabTerms')}</button>
      </div>
      {items.map(([q, a]) => (
        <div key={q} className="card" style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          <span style={{ fontWeight: 600 }}>{q}</span>
          <span className="small" style={{ color: 'var(--ink-2)' }}>{a}</span>
        </div>
      ))}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBlockStart: 'auto' }}>
        <button type="button" className="btn btn-outline" onClick={() => setRemovalOpen((v) => !v)}>{t('privacy.removal')}</button>
        {removalOpen && <div className="notice notice-info">{t('privacy.removalHelp')}</div>}
        <div style={{ display: 'flex', gap: 8 }}>
          <button type="button" className="btn btn-quiet" style={{ flex: 1 }} onClick={download}>{t('privacy.download')}</button>
          <Link to={session ? '/perfil' : '/entrar?next=%2Fperfil'} className="btn btn-danger" style={{ flex: 1 }}>{t('privacy.delete')}</Link>
        </div>
      </div>
    </div>
  )
}

export function OpenData() {
  const { t } = useTranslation()
  const licenses = useList<[string, string]>('data.licenses')
  const method = useList('data.method')
  const [stats, setStats] = useState<{ places: number; seen_last_90_days: number } | null>(null)
  useEffect(() => {
    if (backendConfigured) publicStats().then(setStats).catch(() => undefined)
  }, [])
  return (
    <div className="page">
      <BackButton to="/sobre" />
      <h1>{t('data.title')}</h1>
      <p>{t('data.text')}</p>
      <div className="lic">{licenses.map(([a, b]) => <div key={a}><b>{a}</b><span>{b}</span></div>)}</div>
      <div style={{ display: 'flex', gap: 8 }}>
        <a className="btn btn-primary" style={{ flex: 1 }} href="/export/places.geojson" download><Icon name="download" color="#fff" />GeoJSON</a>
        <a className="btn btn-outline" style={{ flex: 1 }} href="/export/places.csv" download><Icon name="download" />CSV</a>
      </div>
      <span className="small muted">{t('data.generated')}</span>
      {stats && <p className="small">{t('data.stats', { places: stats.places, recent: stats.seen_last_90_days })}</p>}
      <h2 style={{ fontSize: 20 }}>{t('data.how')}</h2>
      <ul className="plain">{method.map((m) => <li key={m}>{m}</li>)}</ul>
      <p className="small muted">{t('data.osm')}</p>
    </div>
  )
}
