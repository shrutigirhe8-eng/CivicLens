import type { CSSProperties, ReactNode } from 'react'
import background from '../../../docs/images/background.png'
import './account-frame.css'

export function AccountScene({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <main className={`account-scene ${className}`} style={{ '--account-image': `url("${background}")` } as CSSProperties}>
      {children}
    </main>
  )
}

export default function AccountFrame({ children }: { children: ReactNode }) {
  return (
    <div className="account-frame">
      <AccountScene>
        <div className="account-card">{children}</div>
      </AccountScene>
    </div>
  )
}
