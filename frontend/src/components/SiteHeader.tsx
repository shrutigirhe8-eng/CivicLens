import type { ReactNode } from 'react'
import './site-header.css'

type Props = {
  tagline?: string
  navigation?: ReactNode
  actions?: ReactNode
}

export default function SiteHeader({ tagline, navigation, actions }: Props) {
  return (
    <header className="site-header">
      <div className="civic-container site-header-inner">
        <div className="site-brand">
          <a href="/">CivicLens</a>
          {tagline && <span>{tagline}</span>}
        </div>
        {navigation}
        {actions && <div className="site-header-actions">{actions}</div>}
      </div>
    </header>
  )
}
