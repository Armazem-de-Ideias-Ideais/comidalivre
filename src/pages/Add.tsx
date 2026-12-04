import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import type { Map as MLMap } from 'maplibre-gl'
import { PickMap } from '../components/PickMap'
import { CategoryDot, Icon } from '../components/Icon'
import { clearDraft, loadDraft, loadLastView, saveDraft, useApp } from '../lib/app'
import { addObservation, createPlace, nearbyPlaces, registerPhoto, searchSpecies } from '../lib/api'
import { supabase } from '../lib/supabase'
import { prepareImage } from '../lib/image'
import { parseMapState } from '../lib/urlState'
import { geocode, reverseCountry } from '../lib/geo'
import { categoryName, localized } from '../i18n'
import type { Access, Species } from '../lib/types'

const PRIMARY = ['arvores-frutiferas', 'pancs', 'arbustos-trepadeiras', 'hortas-comunitarias', 'pomares-publicos', 'agua-potavel', 'banheiros-publicos', 'mudas-estacas']

interface Draft {
  lat: number
  lng: number
  zoom: number
  category: string | null
  name: string
  species: Species | null
  access: Access
  accessNotes: string
  openingHours: string
  description: string
  months: number[]
  approx: boolean
  stewardAware: boolean
  stewardContact: string
}

export default function Add() {
  const { t, i18n } = useTranslation()
  const { categories, categoryBySlug, session, toast, errorMessage } = useApp()
  const navigate = useNavigate()
  const location = useLocation()
  const mapRef = useRef<MLMap | null>(null)

  const [d, setD] = useState<Draft>(() => {
    const saved = loadDraft<Draft>()
    if (saved) return saved
    const u = parseMapState(location.search)
    const last = loadLastView()
    return {
      lat: u.lat ?? last?.lat ?? -29.6842, lng: u.lng ?? last?.lng ?? -53.8069, zoom: Math.max(u.zoom ?? last?.zoom ?? 16, 16),
      category: null, name: '', species: null, access: 'free', accessNotes: '', openingHours: '', description: '',
      months: [], approx: false, stewardAware: false, stewardContact: '',
    }
  })
  const [step, setStep] = useState<1 | 2>(1)
  const [showAll, setShowAll] = useState(false)
  const [dup, setDup] = useState<{ id: string; name: string; distance_m: number } | null>(null)
  const [dupDismissed, setDupDismissed] = useState<string | null>(null)
  const [speciesQ, setSpeciesQ] = useState('')
  const [speciesOpts, setSpeciesOpts] = useState<Species[]>([])
  const [truthful, setTruthful] = useState(false)
  const [photo, setPhoto] = useState<{ full: Blob; thumb: Blob } | null>(null)
  const [busy, setBusy] = useState(false)
  const [addrOpen, setAddrOpen] = useState(false)
  const [addr, setAddr] = useState('')

  const update = (patch: Partial<Draft>) => setD((prev) => ({ ...prev, ...patch }))
  useEffect(() => saveDraft(d), [d])

  const cat = d.category ? categoryBySlug[d.category] : undefined
  const forcedApprox = cat?.default_precision === 'approx'
  const isTreeLike = cat?.family === 'A'

  // Proximity deduplication (25 m, same category).
  useEffect(() => {
    if (!d.category) return
    const handle = window.setTimeout(() => {
      nearbyPlaces(d.lat, d.lng, d.category!).then((rows) => setDup(rows[0] ?? null)).catch(() => setDup(null))
    }, 300)
    return () => window.clearTimeout(handle)
  }, [d.lat, d.lng, d.category])

  useEffect(() => {
    const handle = window.setTimeout(() => {
      searchSpecies(speciesQ).then(setSpeciesOpts).catch(() => setSpeciesOpts([]))
    }, 250)
    return () => window.clearTimeout(handle)
  }, [speciesQ])

  const visibleCats = useMemo(
    () => categories.filter((c) => c.active && (showAll || PRIMARY.includes(c.slug))),
    [categories, showAll],
  )

  function useMyLocation() {
    navigator.geolocation?.getCurrentPosition(
      (pos) => mapRef.current?.flyTo({ center: [pos.coords.longitude, pos.coords.latitude], zoom: 18 }),
      () => toast(t('explore.locationDenied')),
      { enableHighAccuracy: true, timeout: 10000 },
    )
  }

  async function findAddress() {
    const r = await geocode(addr, i18n.language).catch(() => [])
    if (r[0]) mapRef.current?.flyTo({ center: [r[0].lng, r[0].lat], zoom: 18 })
    else toast(t('explore.noResults'))
  }

  async function confirmSame() {
    if (!dup) return
    if (!session) {
      navigate(`/entrar?next=${encodeURIComponent(`/p/${dup.id}`)}`)
      return
    }
    try {
      await addObservation(dup.id, 'exists')
      toast(t('place.thanks'))
    } catch (e) {
      toast(errorMessage(e))
    }
    clearDraft()
    navigate(`/p/${dup.id}`)
  }

  async function publish() {
    if (!session) {
      saveDraft(d)
      toast(t('add.draftSaved'))
      navigate(`/entrar?next=${encodeURIComponent('/adicionar')}`)
      return
    }
    if (!d.category) return
    setBusy(true)
    try {
      const name = d.name.trim() || (d.species ? localized(d.species.names)?.[0] ?? d.species.scientific_name : categoryName(cat?.i18n))
      const country = await reverseCountry(d.lat, d.lng)
      const id = await createPlace({
        category: d.category,
        name: name.charAt(0).toUpperCase() + name.slice(1),
        lat: d.lat,
        lng: d.lng,
        access: d.access,
        description: d.description,
        accessNotes: d.accessNotes,
        openingHours: d.access === 'hours' ? d.openingHours : undefined,
        months: d.months,
        speciesIds: d.species ? [d.species.id] : [],
        precision: d.approx || forcedApprox ? 'approx' : 'exact',
        stewardAware: d.stewardAware,
        stewardContact: d.stewardContact,
        lang: i18n.language,
        country,
      })
      if (photo && supabase) {
        const base = `${session.user.id}/${crypto.randomUUID()}`
        const a = await supabase.storage.from('photos').upload(`${base}.webp`, photo.full, { contentType: 'image/webp' })
        const b = await supabase.storage.from('photos').upload(`${base}-thumb.webp`, photo.thumb, { contentType: 'image/webp' })
        if (!a.error && !b.error) await registerPhoto(id, `${base}.webp`, `${base}-thumb.webp`).catch(() => undefined)
      }
      clearDraft()
      toast(cat?.moderation === 'pre' ? t('add.sentForReview') : t('add.published'))
      navigate(`/p/${id}`)
    } catch (e) {
      toast(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  if (step === 1) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', minBlockSize: '100dvh' }}>
        <div className="add-map">
          <PickMap lat={d.lat} lng={d.lng} zoom={d.zoom} color={cat?.color} label={t('add.dragHint')} mapRef={mapRef}
            onChange={(lat, lng, zoom) => update({ lat, lng, zoom })} />
          <div className="bar">
            <Link to="/" className="ib" aria-label={t('common.cancel')} onClick={() => clearDraft()}><Icon name="close" /></Link>
            <span>{t('add.stepOf', { step: 1 })}</span>
            <span style={{ inlineSize: 44, background: 'none', boxShadow: 'none' }} />
          </div>
          <div className="tools">
            <button type="button" className="sm" onClick={useMyLocation}><Icon name="locate" size={16} />{t('add.useMyLocation')}</button>
            <button type="button" className="sm" onClick={() => setAddrOpen((v) => !v)}><Icon name="search" size={16} />{t('add.addressOrZip')}</button>
          </div>
        </div>
        <div className="page" style={{ paddingBlockStart: 16 }}>
          {addrOpen && (
            <form style={{ display: 'flex', gap: 8 }} onSubmit={(e) => { e.preventDefault(); void findAddress() }}>
              <label className="sr-only" htmlFor="addr">{t('add.addressOrZip')}</label>
              <input id="addr" className="input" value={addr} onChange={(e) => setAddr(e.target.value)} autoFocus />
              <button className="btn btn-outline" type="submit">{t('explore.search')}</button>
            </form>
          )}
          <p className="small muted">{t('add.dragHint')}</p>
          {dup && dupDismissed !== dup.id && (
            <div className="notice notice-warn" style={{ flexDirection: 'column' }}>
              <div><strong>{t('add.duplicate', { name: dup.name, distance: Math.round(dup.distance_m) })}</strong> {t('add.duplicateHelp')}</div>
              <div style={{ display: 'flex', gap: 8 }}>
                <button type="button" className="sm" onClick={confirmSame}>{t('add.sameOne')}</button>
                <button type="button" className="sm" onClick={() => setDupDismissed(dup.id)}>{t('add.differentOne')}</button>
              </div>
            </div>
          )}
          <h2 style={{ fontSize: 20 }}>{t('add.whatIsHere')}</h2>
          <div className="cat-grid" role="group" aria-label={t('add.whatIsHere')}>
            {visibleCats.map((c) => (
              <button key={c.slug} type="button" className="cat" aria-pressed={d.category === c.slug} onClick={() => update({ category: c.slug })}>
                <CategoryDot color={c.color} icon={c.icon} family={c.family} size={32} />
                {categoryName(c.i18n)}
              </button>
            ))}
            <button type="button" className="cat" onClick={() => setShowAll((v) => !v)}>
              <span className="cd" style={{ background: 'var(--sand)' }}><Icon name="plus" size={16} /></span>
              {showAll ? t('add.fewerCategories') : t('add.moreCategories')}
            </button>
          </div>
          <p className="small muted">{t('add.fungiBlocked')}</p>
          <button type="button" className="btn btn-primary btn-big" disabled={!d.category} onClick={() => setStep(2)}>{t('common.continue')}</button>
        </div>
      </div>
    )
  }

  return (
    <div className="page">
      <div className="page-top">
        <button type="button" className="ib" aria-label={t('common.back')} onClick={() => setStep(1)}><Icon name="back" /></button>
        <div className="titles"><span>{t('add.stepOf', { step: 2 })}</span><span>{categoryName(cat?.i18n)}</span></div>
      </div>

      {cat?.moderation === 'pre' && <div className="notice notice-info">{t('add.preModeration')}</div>}

      {isTreeLike && (
        <div className="field">
          <label className="label" htmlFor="esp">{t('add.whichSpecies')}</label>
          {d.species ? (
            <div className="card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span><strong>{localized(d.species.names)?.[0]}</strong> <i className="muted">{d.species.scientific_name}</i></span>
              <button type="button" className="link-btn" onClick={() => update({ species: null })}>{t('common.close')}</button>
            </div>
          ) : (
            <>
              <input id="esp" className="input" placeholder={t('add.speciesPlaceholder')} value={speciesQ} onChange={(e) => setSpeciesQ(e.target.value)} />
              {speciesQ.length >= 2 && (
                <div className="suggest">
                  {speciesOpts.map((s) => (
                    <button key={s.id} type="button" onClick={() => { update({ species: s, name: d.name || (localized(s.names)?.[0] ?? '') }); setSpeciesQ('') }}>
                      <strong>{localized(s.names)?.[0]}</strong> <i>{s.scientific_name}</i>
                    </button>
                  ))}
                  <button type="button" onClick={() => setSpeciesQ('')}><span className="muted">{t('add.unknownSpecies')}</span></button>
                </div>
              )}
            </>
          )}
          {d.species?.safety_warning && <div className="notice notice-warn"><Icon name="warn" color="var(--warn-ink)" />{localized(d.species.safety_warning)}</div>}
        </div>
      )}

      <div className="field">
        <label className="label" htmlFor="name">{t('add.name')}</label>
        <input id="name" className="input" maxLength={120} placeholder={t('add.namePlaceholder')} value={d.name} onChange={(e) => update({ name: e.target.value })} />
      </div>

      <div className="field">
        <span className="label" id="acc-l">{t('add.howToGetThere')}</span>
        <div className="seg-row" role="group" aria-labelledby="acc-l">
          {(['free', 'hours', 'permission'] as Access[]).map((a) => (
            <button key={a} type="button" className="seg" aria-pressed={d.access === a} onClick={() => update({ access: a })}>{t(`access.${a}`)}</button>
          ))}
        </div>
        <span className="small muted">{t(`add.accessHint.${d.access}`)}</span>
      </div>
      {d.access === 'hours' && (
        <div className="field">
          <label className="label" htmlFor="oh">{t('add.openingHours')}</label>
          <input id="oh" className="input" maxLength={255} placeholder={t('add.openingHoursPlaceholder')} value={d.openingHours} onChange={(e) => update({ openingHours: e.target.value })} />
        </div>
      )}

      <div className="field">
        <label className="label" htmlFor="desc">{t('add.description')}</label>
        <textarea id="desc" className="input" maxLength={2000} placeholder={t('add.descriptionPlaceholder')} value={d.description} onChange={(e) => update({ description: e.target.value })} />
      </div>

      {(cat?.family === 'A' || cat?.family === 'B') && (
        <div className="field">
          <span className="label" id="m-l">{t('add.months')}</span>
          <div className="seg-row" role="group" aria-labelledby="m-l">
            {(t('months', { returnObjects: true }) as string[]).map((m, i) => (
              <button key={m} type="button" className="seg" style={{ minInlineSize: 52 }} aria-pressed={d.months.includes(i + 1)}
                onClick={() => update({ months: d.months.includes(i + 1) ? d.months.filter((x) => x !== i + 1) : [...d.months, i + 1].sort((a, b) => a - b) })}>
                {m}
              </button>
            ))}
          </div>
        </div>
      )}

      {(cat?.family === 'C' || cat?.family === 'D' || cat?.family === 'E') && (
        <>
          <label className="check"><input type="checkbox" checked={d.stewardAware} onChange={(e) => update({ stewardAware: e.target.checked })} />{t('add.stewardAware')}</label>
          <div className="field">
            <label className="label" htmlFor="sc">{t('add.stewardContact')}</label>
            <input id="sc" className="input" maxLength={300} value={d.stewardContact} onChange={(e) => update({ stewardContact: e.target.value })} />
          </div>
        </>
      )}

      {forcedApprox ? (
        <p className="small muted">{t('add.approximateForced')}</p>
      ) : (
        <label className="check"><input type="checkbox" checked={d.approx} onChange={(e) => update({ approx: e.target.checked })} />{t('add.approximate')}</label>
      )}

      <label className="btn btn-quiet" style={{ cursor: 'pointer' }}>
        <Icon name="camera" /> {photo ? t('add.photoReady') : t('add.photo')}
        <input type="file" accept="image/*" hidden onChange={async (e) => {
          const f = e.target.files?.[0]
          if (!f) return
          try {
            setPhoto(await prepareImage(f))
          } catch (err) {
            toast(errorMessage(err))
          }
        }} />
      </label>

      <label className="check"><input type="checkbox" checked={truthful} onChange={(e) => setTruthful(e.target.checked)} />{t('add.truthful')}</label>
      <p className="small muted">{t('add.license')} <Link to="/dados">ODbL · CC BY-SA 4.0</Link></p>
      <button type="button" className="btn btn-primary btn-big" disabled={!truthful || busy} onClick={publish}>{t('add.publish')}</button>
    </div>
  )
}
