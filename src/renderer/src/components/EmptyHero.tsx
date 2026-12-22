import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'

export function EmptyHero({
  icon: Icon,
  title,
  children,
  actions
}: {
  icon: LucideIcon
  title: string
  children?: ReactNode
  actions?: ReactNode
}) {
  return (
    <div className="hero">
      <Icon size={26} className="hero-icon" />
      <h2>{title}</h2>
      {children && <p>{children}</p>}
      {actions}
    </div>
  )
}
