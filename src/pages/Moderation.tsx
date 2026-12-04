import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { BackButton } from '../components/PageTop'
import { CategoryDot } from '../components/Icon'
import { useApp } from '../lib/app'
import {
  mergePlaces, moderatePlace, moderationLog, moderationQueue, resolveReport, reviewSuggestion,
  type ModerationQueue,
} from '../lib/api'
import { categoryName, relativeTime } from '../i18n'

type Tab = 'places' | 'reports' | 'suggestions' | 'duplicates' | 'log'
type LogRow = Awaited<ReturnType<typeof moderationLog>>[number]

/** Every moderation action needs a public reason, written once per card. */
function ReasonBox({ id, value, onChange }: { id: string; value: string; onChange: (v: string) => void }) {
  const { t } = useTranslation()
  return (
    <div className="field">
      <label className="label" htmlFor={id}>{t('moderation.reason')}</label>
      <textarea id={id} className="input" maxLength={500} rows={2} value={value} onChange={(e) => onChange(e.target.value)} />
    </div>
  )
}

export default function Moderation() {
  const { t } = useTranslation()
  const { session, authReady, role, categoryBySlug, toast, errorMessage } = useApp()
  const navigate = useNavigate()
  const [tab, setTab] = useState<Tab>('places')
  const [queue, setQueue] = useState<ModerationQueue | null>(null)
  const [log, setLog] = useState<LogRow[]>([])
  const [reasons, setReasons] = useState<Record<string, string>>({})
  const [checks, setChecks] = useState<Record<string, boolean[]>>({})
  const [busy, setBusy] = useState(false)
  const isMod = role === 'moderator' || role === 'admin'
  const checkList = t('moderation.checks', { returnObjects: true }) as unknown as string[]

  useEffect(() => {
    if (authReady && !session) navigate('/entrar?next=%2Fmoderacao', { replace: true })
  }, [authReady, session, navigate])

  const reload = useCallback(() => {
    moderationQueue().then(setQueue).catch((e) => toast(errorMessage(e)))
    moderationLog().then(setLog).catch(() => undefined)
  }, [toast, errorMessage])

  useEffect(() => {
    if (isMod) reload()
  }, [isMod, reload])

  const reason = (key: string) => (reasons[key] ?? '').trim()
  const setReason = (key: string) => (v: string) => setReasons((r) => ({ ...r, [key]: v }))

  async function act(key: string, fn: (reason: string) => Promise<unknown>) {
    const r = reason(key)
    if (!r) return toast(t('errors.reason_required'))
    setBusy(true)
    try {
      await fn(r)
      toast(t('moderation.done'))
      setReasons((x) => ({ ...x, [key]: '' }))
      reload()
    } catch (e) {
      toast(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  if (!session) return <div className="page"><p>{t('common.loading')}</p></div>
  if (!isMod) {
    return (
      <div className="page">
        <BackButton />
        <h1>{t('moderation.title')}</h1>
        <div className="notice notice-info">{t('moderation.noAccess')}</div>
      </div>
    )
  }

  const counts: Record<Tab, number> = {
    places: queue?.pending_places.length ?? 0,
    reports: queue?.reports.length ?? 0,
    suggestions: queue?.suggestions.length ?? 0,
    duplicates: queue?.duplicates.length ?? 0,
    log: 0,
  }
  const empty = <p className="muted">{t('moderation.empty')}</p>

  return (
    <div className="page page-wide">
      <BackButton />
      <h1>{t('moderation.title')}</h1>
      <span className="small muted">{t('moderation.deadline')}</span>
      <div className="tabs" role="tablist" style={{ overflowX: 'auto' }}>
        {(['places', 'reports', 'suggestions', 'duplicates', 'log'] as Tab[]).map((k) => (
          <button key={k} role="tab" type="button" className="tab" aria-selected={tab === k} onClick={() => setTab(k)}>
            {t(`moderation.tabs.${k}`)}{counts[k] > 0 && ` (${counts[k]})`}
          </button>
        ))}
      </div>

      {!queue && tab !== 'log' && <p>{t('common.loading')}</p>}

      {queue && tab === 'places' && (queue.pending_places.length === 0 ? empty : queue.pending_places.map((p) => {
        const cat = categoryBySlug[p.category_slug]
        const key = `place:${p.id}`
        const ticks = checks[p.id] ?? checkList.map(() => false)
        const allTicked = ticks.every(Boolean)
        return (
          <article key={p.id} className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
              {cat && <CategoryDot color={cat.color} icon={cat.icon} family={cat.family} size={40} />}
              <div style={{ display: 'flex', flexDirection: 'column' }}>
                <Link to={`/p/${p.id}`}><b>{p.name}</b></Link>
                <span className="small muted">
                  {cat ? categoryName(cat.i18n) : p.category_slug} · {relativeTime(p.created_at)} · {p.author ?? '—'}
                  {p.author_new && <> · <strong>{t('moderation.newAuthor')}</strong></>}
                </span>
              </div>
            </div>
            {p.description && <p className="small" style={{ margin: 0 }}>{p.description}</p>}
            <dl className="small" style={{ display: 'grid', gridTemplateColumns: 'auto 1fr', gap: '2px 12px', margin: 0 }}>
              <dt className="muted">{t('add.howToGetThere')}</dt><dd style={{ margin: 0 }}>{t(`access.${p.access}`)}</dd>
              {p.opening_hours && <><dt className="muted">{t('add.openingHours')}</dt><dd style={{ margin: 0 }}>{p.opening_hours}</dd></>}
              <dt className="muted">{t('add.stewardAware')}</dt>
              <dd style={{ margin: 0 }}>{p.steward_aware ? t('moderation.stewardYes') : t('moderation.stewardNo')}{p.steward_contact ? ` · ${p.steward_contact}` : ''}</dd>
            </dl>
            <span className={`notice ${p.nearby > 0 ? 'notice-warn' : 'notice-info'}`}>
              {p.nearby > 0 ? t('moderation.nearby', { count: p.nearby }) : t('moderation.noneNearby')}
            </span>
            <fieldset style={{ border: 0, padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: 4 }}>
              <legend className="label">{t('moderation.checklist')}</legend>
              {checkList.map((c, i) => (
                <label key={c} className="check">
                  <input type="checkbox" checked={ticks[i]} onChange={(e) => {
                    const next = [...ticks]
                    next[i] = e.target.checked
                    setChecks((x) => ({ ...x, [p.id]: next }))
                  }} />
                  {c}
                </label>
              ))}
            </fieldset>
            <ReasonBox id={`r-${p.id}`} value={reasons[key] ?? ''} onChange={setReason(key)} />
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button type="button" className="btn btn-primary" disabled={busy || !allTicked} onClick={() => act(key, (r) => moderatePlace(p.id, 'publish', r))}>{t('moderation.approve')}</button>
              <button type="button" className="btn btn-outline" disabled={busy} onClick={() => act(key, (r) => moderatePlace(p.id, 'suspend', r))}>{t('moderation.suspend')}</button>
              <button type="button" className="btn btn-danger" disabled={busy} onClick={() => act(key, (r) => moderatePlace(p.id, 'remove', r))}>{t('moderation.reject')}</button>
            </div>
          </article>
        )
      }))}

      {queue && tab === 'reports' && (queue.reports.length === 0 ? empty : queue.reports.map((r) => {
        const key = `report:${r.id}`
        const isPlace = r.target_type === 'place'
        return (
          <article key={r.id} className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              <b>{t(`place.reasons.${r.reason}`)}</b>
              <span className="small muted">
                {isPlace ? <Link to={`/p/${r.target_id}`}>{r.place_name ?? r.target_id}</Link> : `${r.target_type} ${r.target_id}`}
                {r.place_status && ` · ${t(`profile.status.${r.place_status}`)}`} · {relativeTime(r.created_at)}
              </span>
            </div>
            {r.note && <p className="small" style={{ margin: 0 }}>“{r.note}”</p>}
            <ReasonBox id={`r-rep-${r.id}`} value={reasons[key] ?? ''} onChange={setReason(key)} />
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {isPlace && r.place_status === 'suspended' && (
                <button type="button" className="btn btn-outline" disabled={busy}
                  onClick={() => act(key, async (why) => { await moderatePlace(r.target_id, 'publish', why); await resolveReport(r.id, 'dismissed', why) })}>
                  {t('moderation.restore')}
                </button>
              )}
              {isPlace && r.place_status !== 'removed' && (
                <button type="button" className="btn btn-danger" disabled={busy}
                  onClick={() => act(key, async (why) => { await moderatePlace(r.target_id, 'remove', why); await resolveReport(r.id, 'resolved', why) })}>
                  {t('moderation.reject')}
                </button>
              )}
              <button type="button" className="btn btn-primary" disabled={busy} onClick={() => act(key, (why) => resolveReport(r.id, 'resolved', why))}>{t('moderation.resolve')}</button>
              <button type="button" className="btn btn-quiet" disabled={busy} onClick={() => act(key, (why) => resolveReport(r.id, 'dismissed', why))}>{t('moderation.dismiss')}</button>
            </div>
          </article>
        )
      }))}

      {queue && tab === 'suggestions' && (queue.suggestions.length === 0 ? empty : queue.suggestions.map((s) => {
        const key = `sugg:${s.id}`
        const fields = Object.keys(s.patch).filter((f) => !['lat', 'lng'].includes(f))
        return (
          <article key={s.id} className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              <Link to={`/p/${s.place_id}`}><b>{s.place_name}</b></Link>
              <span className="small muted">{s.author ?? '—'} · {relativeTime(s.created_at)}</span>
            </div>
            {s.summary && <p className="small" style={{ margin: 0 }}>“{s.summary}”</p>}
            {fields.length > 0 && (
              <table className="small" style={{ borderCollapse: 'collapse', inlineSize: '100%' }}>
                <thead><tr><th /><th style={{ textAlign: 'start' }}>{t('moderation.current')}</th><th style={{ textAlign: 'start' }}>{t('moderation.proposed')}</th></tr></thead>
                <tbody>
                  {fields.map((f) => (
                    <tr key={f} style={{ borderBlockStart: '1px solid var(--line)' }}>
                      <th style={{ textAlign: 'start', fontWeight: 500, paddingInlineEnd: 8 }}>{f}</th>
                      <td style={{ color: 'var(--muted)' }}>{show(s.current[f])}</td>
                      <td><b>{show(s.patch[f])}</b></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            {s.moves_location && <span className="notice notice-warn">{t('moderation.movesLocation')}</span>}
            <ReasonBox id={`r-s-${s.id}`} value={reasons[key] ?? ''} onChange={setReason(key)} />
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button type="button" className="btn btn-primary" disabled={busy} onClick={() => act(key, (r) => reviewSuggestion(s.id, true, r))}>{t('moderation.accept')}</button>
              <button type="button" className="btn btn-outline" disabled={busy} onClick={() => act(key, (r) => reviewSuggestion(s.id, false, r))}>{t('moderation.reject')}</button>
            </div>
          </article>
        )
      }))}

      {queue && tab === 'duplicates' && (queue.duplicates.length === 0 ? empty : queue.duplicates.map((d) => {
        const key = `dup:${d.a}:${d.b}`
        return (
          <article key={key} className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <span>1. <Link to={`/p/${d.a}`}>{d.a_name}</Link></span>
              <span>2. <Link to={`/p/${d.b}`}>{d.b_name}</Link></span>
              <span className="small muted">{categoryBySlug[d.category_slug] ? categoryName(categoryBySlug[d.category_slug].i18n) : d.category_slug} · {d.distance_m} m</span>
            </div>
            <ReasonBox id={`r-d-${d.a}-${d.b}`} value={reasons[key] ?? ''} onChange={setReason(key)} />
            <button type="button" className="btn btn-outline" disabled={busy} onClick={() => act(key, (r) => mergePlaces(d.a, d.b, r))}>{t('moderation.merge')}</button>
          </article>
        )
      }))}

      {tab === 'log' && (log.length === 0 ? empty : (
        <ul className="plain">
          {log.map((l) => (
            <li key={l.id} className="small">
              <b>{l.action}</b> · {l.target_type}{' '}
              {l.target_type === 'place' ? <Link to={`/p/${l.target_id}`}>{l.target_id.slice(0, 8)}</Link> : l.target_id.slice(0, 8)}
              {' · '}{relativeTime(l.created_at)}{l.automatic && ` · ${t('moderation.automatic')}`}
              <br /><span className="muted">{l.public_reason}</span>
            </li>
          ))}
        </ul>
      ))}
    </div>
  )
}

function show(v: unknown): string {
  if (v === null || v === undefined || v === '') return '—'
  if (Array.isArray(v)) return v.join(', ')
  if (typeof v === 'object') return JSON.stringify(v)
  return String(v)
}
