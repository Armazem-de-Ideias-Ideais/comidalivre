import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Icon } from './Icon'

export function BackButton({ to = '/', label }: { to?: string; label?: string }) {
  const { t } = useTranslation()
  return (
    <Link to={to} className="ib" aria-label={label ?? t('common.back')}>
      <Icon name="back" />
    </Link>
  )
}

export function PageTop({ to, kicker, title }: { to?: string; kicker?: string; title?: string }) {
  return (
    <div className="page-top">
      <BackButton to={to} />
      {(kicker || title) && (
        <div className="titles">
          {kicker && <span>{kicker}</span>}
          {title && <span>{title}</span>}
        </div>
      )}
    </div>
  )
}
