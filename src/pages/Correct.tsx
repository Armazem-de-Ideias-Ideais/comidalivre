import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import type { Map as MLMap } from 'maplibre-gl'
import { PageTop } from '../components/PageTop'
import { PickMap } from '../components/PickMap'
import { useApp } from '../lib/app'
import { addObservation, placeDetail, updatePlace } from '../lib/api'
import type { Access, PlaceDetail } from '../lib/types'

type What = 'species' | 'position' | 'access' | 'gone' | 'other'

export default function Correct() {
  const { id = '' } = useParams()
  const { t } = useTranslation()
  const { session, authReady, toast, errorMessage } = useApp()
  const navigate = useNavigate()
  const [place, setPlace] = useState<PlaceDetail | null>(null)
  const [what, setWhat] = useState<What>('access')
  const [text, setText] = useState('')
  const [name, setName] = useState('')
  const [access, setAccess] = useState<Access>('free')
  const [pos, setPos] = useState<{ lat: number; lng: number } | null>(null)
  const [busy, setBusy] = useState(false)
  const mapRef = useRef<MLMap | null>(null)

  useEffect(() => {
    placeDetail(id).then((p) => {
      setPlace(p)
      if (p) {
        setName(p.name)
        setAccess(p.access)
      }
    })
  }, [id])

  useEffect(() => {
    if (authReady && !session) navigate(`/entrar?next=${encodeURIComponent(`/p/${id}/corrigir`)}`, { replace: true })
  }, [authReady, session, id, navigate])

  async function send() {
    setBusy(true)
    try {
      let result: 'applied' | 'suggested' = 'suggested'
      if (what === 'gone') {
        await addObservation(id, 'not_found', text)
      } else {
        const patch: Record<string, unknown> = {}
        if (what === 'species' && name.trim()) patch.name = name.trim()
        if (what === 'access') {
          patch.access = access
          if (text.trim()) patch.access_notes = text.trim()
        }
        if (what === 'position' && pos) Object.assign(patch, pos)
        result = await updatePlace(id, patch, text.trim() || t(`correct.options.${what}`))
      }
      toast(result === 'applied' ? t('correct.applied') : t('correct.sent'))
      navigate(`/p/${id}`)
    } catch (e) {
      toast(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  if (!place) return <div className="page"><p>{t('common.loading')}</p></div>

  return (
    <div className="page">
      <PageTop to={`/p/${id}`} kicker={place.name} title={t('correct.title')} />
      <fieldset className="card" style={{ border: 0, display: 'flex', flexDirection: 'column', gap: 4 }}>
        <legend className="label" style={{ paddingBlockEnd: 8 }}>{t('correct.what')}</legend>
        {(['species', 'position', 'access', 'gone', 'other'] as What[]).map((w) => (
          <label key={w} className="check" style={{ minBlockSize: 40, alignItems: 'center' }}>
            <input type="radio" name="what" checked={what === w} onChange={() => setWhat(w)} />
            {t(`correct.options.${w}`)}
          </label>
        ))}
      </fieldset>

      {what === 'species' && (
        <div className="field">
          <label className="label" htmlFor="nm">{t('correct.newName')}</label>
          <input id="nm" className="input" value={name} maxLength={120} onChange={(e) => setName(e.target.value)} />
        </div>
      )}
      {what === 'access' && (
        <div className="seg-row">
          {(['free', 'hours', 'permission'] as Access[]).map((a) => (
            <button key={a} type="button" className="seg" aria-pressed={access === a} onClick={() => setAccess(a)}>{t(`access.${a}`)}</button>
          ))}
        </div>
      )}
      {what === 'position' && (
        <div className="add-map" style={{ borderRadius: 16, overflow: 'hidden' }}>
          <PickMap lat={place.lat} lng={place.lng} zoom={18} color={place.category.color} label={t('correct.newPosition')} mapRef={mapRef}
            onChange={(lat, lng) => setPos({ lat, lng })} />
        </div>
      )}

      <div className="field">
        <label className="label" htmlFor="mud">{t('correct.tell')}</label>
        <textarea id="mud" className="input" maxLength={500} value={text} onChange={(e) => setText(e.target.value)} />
      </div>
      <p className="small muted">{t('correct.reviewNote')}</p>
      <div className="notice notice-danger">
        <span><strong>{t('correct.risk')}</strong> <Link to={`/p/${id}`}>{t('correct.riskLink')}</Link>{t('correct.riskText')}</span>
      </div>
      <button type="button" className="btn btn-primary btn-big" disabled={busy || (what === 'position' && !pos)} onClick={send}>{t('correct.send')}</button>
    </div>
  )
}
