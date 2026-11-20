import {
  ListIcon,
  MoonIcon,
  SignOutIcon,
  SunIcon,
  XIcon,
} from '@phosphor-icons/react'
import { useQueryClient } from '@tanstack/react-query'
import { useTheme } from 'next-themes'
import { Dialog as DialogPrimitive } from 'radix-ui'
import { useState } from 'react'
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

  function toggleTheme() {
    setTheme(resolvedTheme === 'dark' ? 'light' : 'dark')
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
          <div className="mx-auto flex h-14 max-w-6xl items-center gap-x-8 px-4 sm:px-6">
            <NavLink
              to="/"
              aria-label="Top 20 osu! France 2026, accueil"
              className="font-display text-xl leading-none whitespace-nowrap"
            >
              osu! FR 2026
            </NavLink>
            {/* Phones get the links in a drawer. */}
            <nav className="hidden gap-x-5 md:flex">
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
            <div className="ml-auto flex items-center gap-1 md:gap-2">
              <Button
                variant="ghost"
                size="icon"
                aria-label="Changer de thème"
                className="max-md:hidden"
                onClick={toggleTheme}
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
                    className="max-md:hidden"
                    onClick={logout}
                  >
                    <SignOutIcon />
                  </Button>
                </>
              ) : (
                <Button asChild className="max-md:h-8 max-md:px-3">
                  <a href={LOGIN_URL}>
                    Connexion<span className="max-[359px]:hidden"> osu!</span>
                  </a>
                </Button>
              )}
              <MobileMenu
                links={links}
                dark={resolvedTheme === 'dark'}
                onToggleTheme={toggleTheme}
                onLogout={user ? logout : undefined}
              />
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

// Phones: a menu button opening the links in a drawer from the right.
function MobileMenu({
  links,
  dark,
  onToggleTheme,
  onLogout,
}: {
  links: { to: string; label: string }[]
  dark: boolean
  onToggleTheme: () => void
  // Set when signed in.
  onLogout?: () => void
}) {
  const [open, setOpen] = useState(false)
  return (
    <DialogPrimitive.Root open={open} onOpenChange={setOpen}>
      <DialogPrimitive.Trigger asChild>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Menu"
          className="md:hidden"
        >
          <ListIcon className="size-5" />
        </Button>
      </DialogPrimitive.Trigger>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/50 duration-200 data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0" />
        <DialogPrimitive.Content
          aria-describedby={undefined}
          className="fixed inset-y-0 right-0 z-50 flex w-72 max-w-[85vw] flex-col border-l border-rule-2 bg-paper duration-200 data-open:animate-in data-open:slide-in-from-right data-closed:animate-out data-closed:slide-out-to-right"
        >
          <div className="flex h-14 items-center justify-between border-b border-rule px-4">
            <DialogPrimitive.Title className="font-display text-xl leading-none">
              Menu
            </DialogPrimitive.Title>
            <DialogPrimitive.Close asChild>
              <Button variant="ghost" size="icon" aria-label="Fermer">
                <XIcon className="size-5" />
              </Button>
            </DialogPrimitive.Close>
          </div>
          <nav className="flex flex-col py-2">
            {links.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                end={link.to === '/'}
                onClick={() => setOpen(false)}
                className={({ isActive }) =>
                  cn(
                    'border-l-[3px] px-4 py-3 text-lg font-medium transition-colors',
                    isActive
                      ? 'border-signal bg-paper-2 text-ink'
                      : 'border-transparent text-ink-2 hover:bg-paper-2 hover:text-ink',
                  )
                }
              >
                {link.label}
              </NavLink>
            ))}
          </nav>
          <div className="mt-auto flex flex-col gap-1 border-t border-rule p-2">
            <Button
              variant="ghost"
              className="h-11 justify-start gap-3 px-3 text-base"
              onClick={onToggleTheme}
            >
              {dark ? <SunIcon /> : <MoonIcon />}
              {dark ? 'Thème clair' : 'Thème sombre'}
            </Button>
            {onLogout && (
              <Button
                variant="ghost"
                className="h-11 justify-start gap-3 px-3 text-base"
                onClick={() => {
                  setOpen(false)
                  onLogout()
                }}
              >
                <SignOutIcon />
                Se déconnecter
              </Button>
            )}
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}
