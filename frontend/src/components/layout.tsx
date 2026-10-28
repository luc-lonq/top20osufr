import { MoonIcon, SignOutIcon, SunIcon } from '@phosphor-icons/react'
import { useQueryClient } from '@tanstack/react-query'
import { useTheme } from 'next-themes'
import { NavLink, Outlet } from 'react-router'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { useSession } from '@/hooks/use-session'
import { api, LOGIN_URL } from '@/lib/api'
import { cn } from '@/lib/utils'

export function Layout() {
  const { data: user } = useSession()
  const queryClient = useQueryClient()
  const { resolvedTheme, setTheme } = useTheme()

  async function logout() {
    await api.logout()
    queryClient.setQueryData(['session'], null)
  }

  const links = [
    { to: '/', label: 'Accueil' },
    { to: '/players', label: 'Joueurs' },
    { to: '/scores', label: 'Top plays' },
    { to: '/vote', label: 'Voter' },
    ...(user?.isAdmin ? [{ to: '/admin', label: 'Admin' }] : []),
  ]

  return (
    <div className="min-h-svh flex flex-col">
      <div className="flex h-1.5" aria-hidden>
        <span className="flex-1 bg-primary" />
        <span className="flex-1 bg-card" />
        <span className="flex-1 bg-secondary" />
      </div>
      <header className="border-b-2 border-border bg-card">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3">
          <NavLink to="/" className="font-black uppercase tracking-tight">
            osu! FR <span className="text-primary">Top 20</span>{' '}
            <span className="font-mono text-secondary">2026</span>
          </NavLink>
          <nav className="flex flex-wrap gap-1">
            {links.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                end={link.to === '/'}
                className={({ isActive }) =>
                  cn(
                    'px-2 py-1 text-sm font-semibold uppercase',
                    isActive
                      ? 'bg-primary text-primary-foreground'
                      : 'hover:bg-muted',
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
                <Avatar className="size-8 border-2 border-border">
                  <AvatarImage src={user.avatarUrl} alt="" />
                  <AvatarFallback>{user.username[0]}</AvatarFallback>
                </Avatar>
                <span className="hidden text-sm font-semibold sm:inline">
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
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
        <Outlet />
      </main>
      <footer className="border-t-2 border-border py-4 text-center text-xs text-muted-foreground">
        Vote communautaire du top 20 des joueurs osu! français — {2026}
      </footer>
    </div>
  )
}
