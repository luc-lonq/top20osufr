import { MoonIcon, SignOutIcon, SunIcon } from '@phosphor-icons/react'
import { useQueryClient } from '@tanstack/react-query'
import { useTheme } from 'next-themes'
import { NavLink, Outlet, useLocation } from 'react-router'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { useSession } from '@/hooks/use-session'
import { useSyncStatus } from '@/hooks/use-sync-status'
import { api, LOGIN_URL } from '@/lib/api'
import { cn } from '@/lib/utils'

export function Layout() {
  const { data: user } = useSession()
  const queryClient = useQueryClient()
  const { resolvedTheme, setTheme } = useTheme()
  const sync = useSyncStatus()
  // The vote page is a full-screen tool on desktop: no page scroll.
  const fullScreen = useLocation().pathname === '/vote'

  async function logout() {
    await api.logout()
    queryClient.setQueryData(['session'], null)
  }

  const links = [
    { to: '/', label: 'Accueil' },
    { to: '/players', label: 'Joueurs' },
    { to: '/scores', label: 'Top plays' },
    { to: '/tournaments', label: 'Tournois' },
    { to: '/vote', label: 'Voter' },
    ...(user?.isAdmin ? [{ to: '/admin', label: 'Admin' }] : []),
  ]

  return (
    <div className={cn('flex min-h-svh flex-col', fullScreen && 'lg:h-svh')}>
      {/* Stays on screen: the brand stripe and the nav. */}
      <div className="sticky top-0 z-40 bg-paper">
        {/* The brand: bleu, blanc, rouge. */}
        <div className="flex h-1.5" aria-hidden>
          <span className="flex-1 bg-flag-blue" />
          <span className="flex-1 bg-flag-white" />
          <span className="flex-1 bg-flag-red" />
        </div>
        <header className="border-b border-rule">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-8 gap-y-2 px-4 py-3 sm:px-6">
            <NavLink
              to="/"
              aria-label="Top 20 osu! France 2026, accueil"
              className="font-display text-xl leading-none whitespace-nowrap"
            >
              osu! FR 2026
            </NavLink>
            <nav className="flex flex-wrap gap-x-5 gap-y-1">
              {links.map((link) => (
                <NavLink
                  key={link.to}
                  to={link.to}
                  end={link.to === '/'}
                  className={({ isActive }) =>
                    cn(
                      'py-1 text-sm font-medium whitespace-nowrap underline-offset-[0.45em] transition-colors',
                      isActive
                        ? 'text-ink underline decoration-signal decoration-[3px]'
                        : 'text-ink-3 hover:text-ink',
                    )
                  }
                >
                  {link.label}
                </NavLink>
              ))}
            </nav>
            <div className="ml-auto flex items-center gap-2">
              <Button
                variant="ghost"
                size="icon"
                aria-label="Changer de thème"
                onClick={() =>
                  setTheme(resolvedTheme === 'dark' ? 'light' : 'dark')
                }
              >
                {resolvedTheme === 'dark' ? <SunIcon /> : <MoonIcon />}
              </Button>
              {user ? (
                <>
                  <Avatar className="size-8">
                    <AvatarImage src={user.avatarUrl} alt="" />
                    <AvatarFallback>{user.username[0]}</AvatarFallback>
                  </Avatar>
                  <span className="hidden text-sm font-bold sm:inline">
                    {user.username}
                  </span>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label="Se déconnecter"
                    onClick={logout}
                  >
                    <SignOutIcon />
                  </Button>
                </>
              ) : (
                <Button asChild>
                  <a href={LOGIN_URL}>Connexion osu!</a>
                </Button>
              )}
            </div>
          </div>
        </header>
      </div>
      <main
        className={cn(
          'mx-auto w-full max-w-6xl flex-1 px-4 py-10 sm:px-6',
          fullScreen && 'lg:flex lg:min-h-0 lg:flex-col lg:pt-5 lg:pb-0',
        )}
      >
        <Outlet />
      </main>
      <footer
        className={cn('border-t border-rule-2', fullScreen && 'lg:hidden')}
      >
        <div className="mx-auto max-w-6xl space-y-1 px-4 py-5 text-sm text-ink-3 sm:px-6">
          <p>
            Vote communautaire du top 20 des joueurs osu! français, saison 2026.
          </p>
          {sync.label && <p>{sync.label}</p>}
        </div>
      </footer>
    </div>
  )
}
