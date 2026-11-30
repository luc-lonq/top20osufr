import {
  ListIcon,
  MoonIcon,
  SignOutIcon,
  SunIcon,
  XIcon,
} from '@phosphor-icons/react'
import { useQueryClient } from '@tanstack/react-query'
import { useTheme } from 'next-themes'
import { useRef } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router'
import { PlayerAvatar } from '@/components/player-avatar'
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
              Top 20 osu! FR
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
              <button
                className="btn btn-ghost btn-square max-md:hidden"

                aria-label="Changer de thème"

                onClick={toggleTheme}
              >
                {resolvedTheme === 'dark' ? <SunIcon /> : <MoonIcon />}
              </button>
              {user ? (
                <>
                  <PlayerAvatar
                    username={user.username}
                    avatarUrl={user.avatarUrl}
                  />
                  <span className="hidden text-sm font-bold sm:inline">
                    {user.username}
                  </span>
                  <button
                    className="btn btn-ghost btn-square max-md:hidden"

                    aria-label="Se déconnecter"

                    onClick={logout}
                  >
                    <SignOutIcon />
                  </button>
                </>
              ) : (
                <a
                  className="btn btn-primary max-md:h-8 max-md:px-3"
                  href={LOGIN_URL}
                >
                  Connexion<span className="max-[359px]:hidden"> osu!</span>
                </a>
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

// Phones: a menu button opening the links in a daisyUI modal on the right.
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
  const dialog = useRef<HTMLDialogElement>(null)
  const close = () => dialog.current?.close()
  return (
    <>
      <button
        className="btn btn-ghost btn-square md:hidden"

        aria-label="Menu"
        aria-haspopup="dialog"

        onClick={() => dialog.current?.showModal()}
      >
        <ListIcon className="size-5" />
      </button>
      <dialog
        ref={dialog}
        aria-labelledby="mobile-menu-title"
        className="modal modal-end md:hidden"
      >
        <div className="modal-box flex h-full max-h-none w-72 max-w-[85vw] flex-col border-l border-rule-2 bg-paper p-0">
          <div className="flex h-14 items-center justify-between border-b border-rule px-4">
            <h2
              id="mobile-menu-title"
              className="font-display text-xl leading-none"
            >
              Menu
            </h2>
            <button
              className="btn btn-ghost btn-square"

              aria-label="Fermer"
              onClick={close}
            >
              <XIcon className="size-5" />
            </button>
          </div>
          <nav>
            <ul className="menu w-full gap-1 p-2 text-lg">
              {links.map((link) => (
                <li key={link.to}>
                  <NavLink
                    to={link.to}
                    end={link.to === '/'}
                    onClick={close}
                    className={({ isActive }) =>
                      cn('py-3 font-medium', isActive && 'menu-active')
                    }
                  >
                    {link.label}
                  </NavLink>
                </li>
              ))}
            </ul>
          </nav>
          <div className="mt-auto flex flex-col gap-1 border-t border-rule p-2">
            <button
              className="btn btn-ghost h-11 justify-start gap-3 px-3 text-base font-medium"

              onClick={onToggleTheme}
            >
              {dark ? <SunIcon /> : <MoonIcon />}
              {dark ? 'Thème clair' : 'Thème sombre'}
            </button>
            {onLogout && (
              <button
                className="btn btn-ghost h-11 justify-start gap-3 px-3 text-base font-medium"

                onClick={() => {
                  close()
                  onLogout()
                }}
              >
                <SignOutIcon />
                Se déconnecter
              </button>
            )}
          </div>
        </div>
        {/* A tap outside closes it. */}
        <form method="dialog" className="modal-backdrop">
          <button aria-label="Fermer le menu">Fermer</button>
        </form>
      </dialog>
    </>
  )
}
