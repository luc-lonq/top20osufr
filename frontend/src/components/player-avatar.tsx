import { useState } from 'react'
import { cn } from '@/lib/utils'

// A daisyUI avatar: the osu! picture, or the initial when it fails to load.
export function PlayerAvatar({
  username,
  avatarUrl,
  className,
}: {
  username: string
  avatarUrl: string
  className?: string
}) {
  const [failed, setFailed] = useState(false)
  return (
    <span
      className={cn(
        'avatar size-8 shrink-0 overflow-hidden rounded-full bg-base-300',
        failed && 'avatar-placeholder',
        className,
      )}
    >
      {failed ? (
        <span className="text-sm text-ink-3">{username[0]}</span>
      ) : (
        <img
          src={avatarUrl}
          alt=""
          loading="lazy"
          onError={() => setFailed(true)}
          className="size-full object-cover"
        />
      )}
    </span>
  )
}
