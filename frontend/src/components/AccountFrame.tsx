import type { CSSProperties, ReactNode } from 'react'
import background from '../../../docs/images/background.png'
import './account-frame.css'

export default function AccountFrame({ children }: { children: ReactNode }) {
  return (
    <div className="account-frame" style={{ '--account-image': `url("${background}")` } as CSSProperties}>
      <main className="account-scene">
        <div className="account-card">{children}</div>
      </main>
    </div>
  )
}
