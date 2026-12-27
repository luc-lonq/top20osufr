import { useTitleScrolling } from '@/hooks/use-title-scrolling'
import type { PlayerBadge } from '@/lib/api'
import { formatDate } from '@/lib/format'
import { cn } from '@/lib/utils'

// A badge image, linking to the tournament's page when it has one.
function BadgeLink({
  badge,
  className,
  children,
}: {
  badge: PlayerBadge
  className?: string
  children: React.ReactNode
}) {
  if (!badge.url) {
    return <div className={className}>{children}</div>
  }
  return (
    <a
      href={badge.url}
      target="_blank"
      rel="noreferrer"
      className={cn('underline-offset-4 hover:underline', className)}
    >
      {children}
    </a>
  )
}

// The full list, for the player page: image, tournament, date.
export function BadgeList({ badges }: { badges: PlayerBadge[] }) {
  if (badges.length === 0) {
    return <p className="text-ink-3">Aucun badge</p>
  }
  return (
    <ul className="ruled border-b border-b-rule">
      {badges.map((badge) => (
        <li key={badge.imageUrl}>
          <BadgeLink badge={badge} className="flex items-center gap-4 py-3">
            <img
              src={badge.imageUrl}
              alt=""
              width={86}
              height={40}
              className="h-10 w-[86px] shrink-0"
            />
            <span className="min-w-0 flex-1 font-medium">
              {badge.description}
            </span>
            <span className="shrink-0 text-sm text-ink-3">
              {formatDate(badge.awardedAt)}
            </span>
          </BadgeLink>
        </li>
      ))}
    </ul>
  )
}

// Small images only, for the player cards.
export function BadgeStrip({ badges }: { badges: PlayerBadge[] }) {
  const [animated] = useTitleScrolling()
  if (badges.length === 0) {
    return null
  }
  return (
    <ul className="relative z-10 flex flex-wrap gap-1.5">
      {badges.map((badge) => (
        <li key={badge.imageUrl} className={cn('badge-carte', animated && 'badge-reflet')}>
          <BadgeLink badge={badge} className="block">
            <img
              src={badge.imageUrl}
              alt={badge.description}
              title={badge.description}
              width={86}
              height={40}
              className="h-6 w-auto"
            />
          </BadgeLink>
        </li>
      ))}
    </ul>
  )
}
