import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { BackButton } from '../components/PageTop'
import { useApp, loadDraft } from '../lib/app'
import { deleteMyAccount, exportMyData, myCounts, myPlaces, myProfile, setMyProfile } from '../lib/api'
import { supabase } from '../lib/supabase'
import { LANGUAGES, formatMonthYear } from '../i18n'
import { downloadJson } from '../lib/download'

export default function Profile() {
  const { t, i18n } = useTranslation()
  const { session, authReady, toast, errorMessage } = useApp()
  const navigate = useNavigate()
  const [profile, setProfile] = useState<Awaited<ReturnType<typeof myProfile>>>(null)
  const [counts, setCounts] = useState({ places: 0, observations: 0, suggestions: 0 })
  const [places, setPlaces] = useState<Awaited<ReturnType<typeof myPlaces>>>([])
  const [name, setName] = useState('')
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [typed, setTyped] = useState('')
  const draft = loadDraft<{ category: string | null; name: string }>()

  useEffect(() => {
    if (authReady && !session) navigate('/entrar?next=%2Fperfil', { replace: true })
  }, [authReady, session, navigate])

  useEffect(() => {
    if (!session) return
    const uid = session.user.id
    myProfile(uid).then((p) => {
      setProfile(p)
      setName(p?.display_name ?? '')
    })
    myCounts(uid).then(setCounts).catch(() => undefined)
    myPlaces(uid).then(setPlaces).catch(() => undefined)
  }, [session])

  async function saveName() {
    try {
      await setMyProfile(name, i18n.language)
      toast(t('correct.applied'))
    } catch (e) {
      toast(errorMessage(e))
    }
  }

  async function download() {
    try {
      downloadJson(await exportMyData(), 'comidalivre-meus-dados.json')
    } catch (e) {
      toast(errorMessage(e))
    }
  }

  async function remove() {
    try {
      await deleteMyAccount()
      await supabase?.auth.signOut()
      toast(t('profile.deleted'))
      navigate('/')
    } catch (e) {
      toast(errorMessage(e))
    }
  }

  if (!session) return <div className="page"><p>{t('common.loading')}</p></div>
  const initial = (profile?.display_name ?? '?').trim().charAt(0).toUpperCase() || '?'

  return (
    <div className="page">
      <BackButton />
      <div style={{ display: 'flex', gap: 14, alignItems: 'center' }}>
        <span className="avatar" aria-hidden="true">{initial}</span>
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <span style={{ fontFamily: 'var(--serif)', fontSize: 24 }}>{profile?.display_name ?? '—'}</span>
          {profile && <span className="small muted">{t('profile.since', { date: formatMonthYear(profile.created_at, i18n.language) })}</span>}
        </div>
      </div>
      <form className="field" onSubmit={(e) => { e.preventDefault(); void saveName() }}>
        <label className="label" htmlFor="dn">{t('profile.nameLabel')}</label>
        <div style={{ display: 'flex', gap: 8 }}>
          <input id="dn" className="input" maxLength={60} placeholder={t('profile.namePlaceholder')} value={name} onChange={(e) => setName(e.target.value)} />
          <button className="btn btn-outline" type="submit">{t('common.save')}</button>
        </div>
      </form>
      <div className="stats">
        <div className="stat"><b>{counts.places}</b><span>{t('profile.places')}</span></div>
        <div className="stat"><b>{counts.observations}</b><span>{t('profile.visits')}</span></div>
        <div className="stat"><b>{counts.suggestions}</b><span>{t('profile.corrections')}</span></div>
      </div>
      <h2 style={{ fontSize: 20 }}>{t('profile.mine')}</h2>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {draft?.category && <Link className="card" to="/adicionar" style={{ textDecoration: 'none', color: 'var(--ink)' }}>{t('profile.draft')}</Link>}
        {places.length === 0 && <p className="muted">{t('profile.none')}</p>}
        {places.map((p) => (
          <Link key={p.id} to={`/p/${p.id}`} className="card" style={{ textDecoration: 'none', color: 'var(--ink)', display: 'flex', flexDirection: 'column' }}>
            <b>{p.name}</b>
            <span className="small muted">{t(`profile.status.${p.status}`)}</span>
          </Link>
        ))}
      </div>
      <div>
        <div className="lnk">
          <label htmlFor="lang2">{t('nav.language')}</label>
          <select id="lang2" value={i18n.language} onChange={(e) => void i18n.changeLanguage(e.target.value)} style={{ border: 0, background: 'none' }}>
            {LANGUAGES.map((l) => <option key={l.code} value={l.code}>{l.label}</option>)}
          </select>
        </div>
        <button type="button" className="lnk" onClick={download}>{t('profile.download')}<span aria-hidden="true">›</span></button>
        <button type="button" className="lnk" style={{ color: 'var(--terracotta-dark)' }} onClick={() => setConfirmDelete(true)}>{t('profile.delete')}<span aria-hidden="true">›</span></button>
      </div>
      {confirmDelete && (
        <div className="notice notice-danger" style={{ flexDirection: 'column' }}>
          <span>{t('profile.deleteConfirm')}</span>
          <input className="input" aria-label={t('profile.delete')} value={typed} onChange={(e) => setTyped(e.target.value)} />
          <button type="button" className="btn btn-danger" disabled={typed.trim().toUpperCase() !== t('profile.deleteWord')} onClick={remove}>{t('profile.delete')}</button>
        </div>
      )}
      <p className="small muted">{t('profile.noRanking')}</p>
    </div>
  )
}
