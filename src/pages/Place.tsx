import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Icon } from '../components/Icon'
import { useApp } from '../lib/app'
import { addObservation, placeDetail, placeHistory, registerPhoto, report } from '../lib/api'
import { photoUrl, supabase } from '../lib/supabase'
import { freshness } from '../lib/freshness'
import { prepareImage } from '../lib/image'
import { formatMonthYear, localized, relativeTime } from '../i18n'
import type { ObservationKind, PlaceDetail, ReportReason } from '../lib/types'

const OBS: ObservationKind[] = ['ripe', 'has_food', 'flowering', 'no_food_now', 'exists', 'not_found']
const REASONS: ReportReason[] = ['unsafe', 'privacy', 'private_property', 'sensitive_location', 'wrong', 'duplicate', 'abuse']

export default function Place() {
  const { id = '' } = useParams()
  const { t, i18n } = useTranslation()
  const { session, toast, errorMessage } = useApp()
  const navigate = useNavigate()
  const [place, setPlace] = useState<PlaceDetail | null | undefined>(undefined)
  const [edits, setEdits] = useState(0)
  const [dialog, setDialog] = useState<'obs' | 'report' | null>(null)
  const [busy, setBusy] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)

  const load = useCallback(() => {
    placeDetail(id).then(setPlace).catch(() => setPlace(null))
    placeHistory(id).then((h) => setEdits(h.filter((r) => r.kind === 'edit' || r.kind === 'restore').length)).catch(() => undefined)
  }, [id])
  useEffect(load, [load])

  useEffect(() => {
    if (place) document.title = `${place.name} · Comida Livre`
    return () => {
      document.title = 'Comida Livre'
    }
  }, [place])

  function requireLogin(): boolean {
    if (session) return true
    navigate(`/entrar?next=${encodeURIComponent(`/p/${id}`)}`)
    return false
  }

  async function observe(kind: ObservationKind, note: string) {
    setBusy(true)
    try {
      await addObservation(id, kind, note)
      toast(t('place.thanks'))
      setDialog(null)
      load()
    } catch (e) {
      toast(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  async function sendReport(reason: ReportReason, note: string) {
    setBusy(true)
    try {
      await report('place', id, reason, note)
      toast(t('place.reportSent'))
      setDialog(null)
      load()
    } catch (e) {
      toast(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  async function share() {
    const url = `${window.location.origin}/p/${id}`
    try {
      if (navigator.share) await navigator.share({ title: place?.name, url })
      else {
        await navigator.clipboard.writeText(url)
        toast(t('place.shareCopied'))
      }
    } catch {
      /* cancelled */
    }
  }

  async function uploadPhoto(file: File) {
    if (!supabase || !session) return
    setBusy(true)
    try {
      const { full, thumb } = await prepareImage(file)
      const base = `${session.user.id}/${crypto.randomUUID()}`
      const up1 = await supabase.storage.from('photos').upload(`${base}.webp`, full, { contentType: 'image/webp' })
      if (up1.error) throw up1.error
      const up2 = await supabase.storage.from('photos').upload(`${base}-thumb.webp`, thumb, { contentType: 'image/webp' })
      if (up2.error) throw up2.error
      await registerPhoto(id, `${base}.webp`, `${base}-thumb.webp`)
      load()
    } catch (e) {
      toast(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  if (place === undefined) return <div className="page"><p>{t('common.loading')}</p></div>
  if (place === null)
    return (
      <div className="page">
        <Link to="/" className="ib" aria-label={t('common.back')}><Icon name="back" /></Link>
        <p>{t('common.notFound')}</p>
      </div>
    )

  const cat = place.category
  const catText = localized(cat.i18n)
  const fresh = freshness(place.last_seen_at)
  const month = new Date().getMonth() + 1
  const hero = place.photos[0]
  const speciesWarnings = place.species.map((s) => localized(s.safety_warning ?? undefined)).filter(Boolean) as string[]
  const commonName = place.species[0] ? localized(place.species[0].names)?.[0] : undefined

  let freshText: string
  if (place.source && !place.last_seen_at) freshText = t('place.importedUnconfirmed', { source: place.source.name })
  else if (!place.last_seen_at) freshText = t('fresh.unconfirmed')
  else if (place.confirmations > 0) freshText = t('place.seenBy', { when: relativeTime(place.last_seen_at), count: place.confirmations })
  else freshText = t('place.seenNoConfirm', { when: relativeTime(place.last_seen_at) })
  const lastObs = place.observations[0]

  return (
    <article>
      <div className="place-hero" style={{ background: hero ? undefined : `${cat.color}33` }}>
        {hero ? (
          <img src={photoUrl(hero.path)} alt={place.name} />
        ) : (
          <span style={{ opacity: 0.85 }}><Icon name={cat.icon} size={96} color={cat.color} strokeWidth={1.4} /></span>
        )}
        <Link to={`/?at=${place.lat.toFixed(5)},${place.lng.toFixed(5)},17&p=${place.id}`} className="ib" aria-label={t('common.back')}><Icon name="back" /></Link>
        {hero && <span className="credit">{t('place.photoBy', { author: hero.author ?? t('place.photoAnon'), license: 'CC BY-SA' })}</span>}
      </div>

      <div className="place-body">
        {place.status === 'pending' && <div className="notice notice-info">{t('place.pending')}</div>}
        {place.status === 'suspended' && <div className="notice notice-danger">{t('place.suspended')}</div>}

        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          <span className="kicker">{catText?.name}</span>
          <h1 style={{ fontSize: 30 }}>{place.name}</h1>
          {place.species.length > 0 ? (
            <span style={{ fontSize: 14, fontStyle: 'italic', color: 'var(--muted)' }}>
              {place.species.map((s) => s.scientific_name).join(', ')}
              {commonName && commonName.toLowerCase() !== place.name.toLowerCase() ? ` · ${commonName}` : ''}
            </span>
          ) : cat.family === 'A' ? (
            <span className="muted small">{t('place.noSpecies')}</span>
          ) : null}
        </div>

        <div className={`fresh-line${fresh === 'recent' || fresh === 'aging' ? '' : ' muted'}`}>
          <span className="d" />
          <span>
            {freshText}
            {lastObs && lastObs.kind !== 'exists' ? ` · ${t(`obs.${lastObs.kind}`)}` : ''}
          </span>
        </div>

        <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start', fontSize: 15 }}>
          <Icon name={place.access === 'free' ? 'map' : 'lock'} color="var(--green)" />
          <span>
            <strong>{t(`access.${place.access}`)}.</strong> {place.access_notes ?? ''} {place.description ?? ''}
            {place.opening_hours && <><br /><span className="muted">{t('place.hoursLabel')}: {place.opening_hours}</span></>}
          </span>
        </div>

        {place.location_precision === 'approx' && <div className="notice notice-info">{t('place.approxNote')}</div>}

        {place.months && place.months.length > 0 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <span className="small muted">{t('place.fruitingRegion')}</span>
            <div className="months" aria-label={place.months.map((m) => (t('months', { returnObjects: true }) as string[])[m - 1]).join(', ')}>
              {Array.from({ length: 12 }, (_, i) => <span key={`b${i}`} className={`bar${place.months!.includes(i + 1) ? ' on' : ''}`} />)}
              {t('place.monthsShort').split(',').map((m, i) => <span key={`l${i}`} className={i + 1 === month ? 'cur' : ''}>{m}</span>)}
            </div>
          </div>
        )}

        <div className="notice notice-warn">
          <Icon name="warn" color="var(--warn-ink)" />
          <span>
            {[catText?.safety, ...speciesWarnings].filter(Boolean).join(' ')} {t('place.hypothesis')}{' '}
            <Link to="/seguranca">{t('place.safetyGuide')}</Link>
          </span>
        </div>

        {place.status === 'published' && (
          <button type="button" className="btn btn-primary btn-big" onClick={() => requireLogin() && setDialog('obs')}>{t('place.iWasHere')}</button>
        )}

        <div className="actions">
          <a className="act" href={`https://www.openstreetmap.org/directions?route=%3B${place.lat}%2C${place.lng}#map=17/${place.lat}/${place.lng}`} target="_blank" rel="noopener noreferrer">
            <span className="ac"><Icon name="route" /></span>{t('place.directions')}
          </a>
          <button type="button" className="act" onClick={share}><span className="ac"><Icon name="share" /></span>{t('place.share')}</button>
          <Link className="act" to={`/p/${place.id}/corrigir`}><span className="ac"><Icon name="edit" /></span>{t('place.correct')}</Link>
          <button type="button" className="act" onClick={() => requireLogin() && setDialog('report')}><span className="ac"><Icon name="flag" /></span>{t('place.report')}</button>
        </div>

        {place.photos.length > 1 && (
          <div className="photos">
            {place.photos.slice(1).map((ph) => <img key={ph.id} src={photoUrl(ph.thumb ?? ph.path)} alt="" loading="lazy" />)}
          </div>
        )}
        {place.status === 'published' && (
          <>
            <button type="button" className="btn btn-quiet" disabled={busy} onClick={() => requireLogin() && fileRef.current?.click()}>
              <Icon name="camera" /> {t('place.addPhoto')}
            </button>
            <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => e.target.files?.[0] && uploadPhoto(e.target.files[0])} />
          </>
        )}

        <div className="foot">
          {t('place.registered', { date: formatMonthYear(place.created_at, i18n.language) })}
          {edits > 0 ? ` · ${edits} ${t('place.history')}` : ''}
          {' · '}
          <Link to="/dados">{t('place.sourceLicense')}</Link>
          {place.source && ` (${place.source.attribution}, ${place.source.license})`}
          {' · '}
          <Link to="/privacidade">{t('place.requestRemoval')}</Link>
        </div>
      </div>

      {dialog === 'obs' && <ObservationDialog busy={busy} onClose={() => setDialog(null)} onSend={observe} />}
      {dialog === 'report' && <ReportDialog busy={busy} onClose={() => setDialog(null)} onSend={sendReport} />}
    </article>
  )
}

function ObservationDialog({ busy, onClose, onSend }: { busy: boolean; onClose: () => void; onSend: (k: ObservationKind, note: string) => void }) {
  const { t } = useTranslation()
  const [kind, setKind] = useState<ObservationKind>('exists')
  const [note, setNote] = useState('')
  return (
    <div className="dialog" role="dialog" aria-modal="true" aria-labelledby="obs-title" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div>
        <h2 id="obs-title">{t('place.iWasHereTitle')}</h2>
        <div className="seg-row">
          {OBS.map((k) => <button key={k} type="button" className="seg" aria-pressed={kind === k} onClick={() => setKind(k)}>{t(`obs.${k}`)}</button>)}
        </div>
        <label className="field">
          <span className="label">{t('place.noteOptional')}</span>
          <textarea className="input" maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />
        </label>
        <div style={{ display: 'flex', gap: 8 }}>
          <button type="button" className="btn btn-quiet" onClick={onClose}>{t('common.cancel')}</button>
          <button type="button" className="btn btn-primary" style={{ flex: 1 }} disabled={busy} onClick={() => onSend(kind, note)}>{t('common.send')}</button>
        </div>
      </div>
    </div>
  )
}

function ReportDialog({ busy, onClose, onSend }: { busy: boolean; onClose: () => void; onSend: (r: ReportReason, note: string) => void }) {
  const { t } = useTranslation()
  const [reason, setReason] = useState<ReportReason | null>(null)
  const [note, setNote] = useState('')
  return (
    <div className="dialog" role="dialog" aria-modal="true" aria-labelledby="rep-title" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div>
        <h2 id="rep-title">{t('place.reportTitle')}</h2>
        <p className="small muted">{t('place.reportHint')}</p>
        <fieldset style={{ border: 0, padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: 8 }}>
          <legend className="sr-only">{t('place.reportTitle')}</legend>
          {REASONS.map((r) => (
            <label key={r} className="check card" style={{ padding: '12px 14px' }}>
              <input type="radio" name="reason" checked={reason === r} onChange={() => setReason(r)} />
              {t(`place.reasons.${r}`)}
            </label>
          ))}
        </fieldset>
        <label className="field">
          <span className="label">{t('place.noteOptional')}</span>
          <textarea className="input" maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} />
        </label>
        <div style={{ display: 'flex', gap: 8 }}>
          <button type="button" className="btn btn-quiet" onClick={onClose}>{t('common.cancel')}</button>
          <button type="button" className="btn btn-danger" style={{ flex: 1 }} disabled={busy || !reason} onClick={() => reason && onSend(reason, note)}>{t('common.send')}</button>
        </div>
      </div>
    </div>
  )
}
