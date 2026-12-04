import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import ptBR from './pt-BR'
import en from './en'
import es from './es'

export const LANGUAGES = [
  { code: 'pt-BR', label: 'Português (Brasil)' },
  { code: 'en', label: 'English' },
  { code: 'es', label: 'Español' },
] as const

const STORAGE_KEY = 'cl.lang'

function initialLanguage(): string {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (saved && LANGUAGES.some((l) => l.code === saved)) return saved
  } catch {
    /* storage unavailable */
  }
  const nav = (navigator.languages ?? [navigator.language]).map((l) => l.toLowerCase())
  for (const l of nav) {
    if (l.startsWith('pt')) return 'pt-BR'
    if (l.startsWith('es')) return 'es'
    if (l.startsWith('en')) return 'en'
  }
  return 'pt-BR'
}

void i18n.use(initReactI18next).init({
  resources: { 'pt-BR': { translation: ptBR }, en: { translation: en }, es: { translation: es } },
  lng: initialLanguage(),
  fallbackLng: 'pt-BR',
  interpolation: { escapeValue: false },
  returnObjects: true,
})

i18n.on('languageChanged', (lng) => {
  document.documentElement.lang = lng
  try {
    localStorage.setItem(STORAGE_KEY, lng)
  } catch {
    /* ignore */
  }
})
document.documentElement.lang = i18n.language

/** Relative time ("há 3 semanas") with Intl, in the current language. */
export function relativeTime(iso: string, lang = i18n.language): string {
  const diff = (new Date(iso).getTime() - Date.now()) / 1000
  const rtf = new Intl.RelativeTimeFormat(lang, { numeric: 'auto' })
  const abs = Math.abs(diff)
  if (abs < 3600) return rtf.format(Math.round(diff / 60), 'minute')
  if (abs < 86400) return rtf.format(Math.round(diff / 3600), 'hour')
  if (abs < 86400 * 14) return rtf.format(Math.round(diff / 86400), 'day')
  if (abs < 86400 * 60) return rtf.format(Math.round(diff / (86400 * 7)), 'week')
  if (abs < 86400 * 365) return rtf.format(Math.round(diff / (86400 * 30)), 'month')
  return rtf.format(Math.round(diff / (86400 * 365)), 'year')
}

export function formatDistance(m: number, lang = i18n.language): string {
  if (m < 1000) return `${new Intl.NumberFormat(lang, { maximumFractionDigits: 0 }).format(Math.round(m / 10) * 10)} m`
  return `${new Intl.NumberFormat(lang, { maximumFractionDigits: 1 }).format(m / 1000)} km`
}

export function formatMonthYear(iso: string, lang = i18n.language): string {
  return new Intl.DateTimeFormat(lang, { month: 'short', year: 'numeric' }).format(new Date(iso))
}

export function categoryName(i18nField: Record<string, { name: string }> | undefined, lang = i18n.language): string {
  if (!i18nField) return ''
  return (i18nField[lang] ?? i18nField['pt-BR'] ?? Object.values(i18nField)[0])?.name ?? ''
}

export function localized<T>(field: Record<string, T> | null | undefined, lang = i18n.language): T | undefined {
  if (!field) return undefined
  return field[lang] ?? field[lang.split('-')[0]] ?? field['pt-BR'] ?? Object.values(field)[0]
}

export default i18n
