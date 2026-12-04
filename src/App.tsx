import { lazy, Suspense, useEffect } from 'react'
import { Route, Routes, useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import Explore from './pages/Explore'
import { About, OpenData, Privacy, Safety } from './pages/Info'
import { BackButton } from './components/PageTop'

// The map screens load first; forms and moderation load on demand.
const Place = lazy(() => import('./pages/Place'))
const Add = lazy(() => import('./pages/Add'))
const Correct = lazy(() => import('./pages/Correct'))
const SignIn = lazy(() => import('./pages/SignIn'))
const Profile = lazy(() => import('./pages/Profile'))
const Moderation = lazy(() => import('./pages/Moderation'))

function NotFound() {
  const { t } = useTranslation()
  return (
    <div className="page">
      <BackButton />
      <h1>404</h1>
      <p>{t('errors.not_found')}</p>
    </div>
  )
}

function Loading() {
  const { t } = useTranslation()
  return <div className="page"><p>{t('common.loading')}</p></div>
}

export default function App() {
  const { i18n } = useTranslation()
  const { pathname } = useLocation()

  useEffect(() => {
    document.documentElement.lang = i18n.language
  }, [i18n.language])

  useEffect(() => {
    if (pathname !== '/' && pathname !== '/lista') window.scrollTo(0, 0)
  }, [pathname])

  return (
    <Suspense fallback={<Loading />}>
      <Routes>
        <Route path="/" element={<Explore />} />
        <Route path="/lista" element={<Explore listMode />} />
        <Route path="/p/:id" element={<Place />} />
        <Route path="/p/:id/corrigir" element={<Correct />} />
        <Route path="/adicionar" element={<Add />} />
        <Route path="/entrar" element={<SignIn />} />
        <Route path="/perfil" element={<Profile />} />
        <Route path="/sobre" element={<About />} />
        <Route path="/seguranca" element={<Safety />} />
        <Route path="/privacidade" element={<Privacy />} />
        <Route path="/dados" element={<OpenData />} />
        <Route path="/moderacao" element={<Moderation />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </Suspense>
  )
}
