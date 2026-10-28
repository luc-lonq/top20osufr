import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { cn } from '@/lib/utils'

export function PlayerAvatar({
  username,
  avatarUrl,
  className,
}: {
  username: string
  avatarUrl: string
  className?: string
}) {
  return (
    <Avatar className={cn('border-2 border-border', className)}>
      <AvatarImage src={avatarUrl} alt="" />
      <AvatarFallback>{username[0]}</AvatarFallback>
    </Avatar>
  )
}
