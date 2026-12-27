import {
  GithubLogoIcon,
  ListIcon,
  MoonIcon,
  SignOutIcon,
  SunIcon,
  XIcon,
} from '@phosphor-icons/react'
import { useQueryClient } from '@tanstack/react-query'
import { useTheme } from 'next-themes'
import { useLayoutEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { NavLink, Outlet, useLocation } from 'react-router'
import logo from '@/assets/logo-20.png'
import { PlayerAvatar } from '@/components/player-avatar'
import { SmallScreenNotice } from '@/components/small-screen-notice'
import { useSession } from '@/hooks/use-session'
import { useVoteLocked } from '@/hooks/use-vote-locked'
import { api, LOGIN_URL } from '@/lib/api'
import { cn } from '@/lib/utils'

const PAGE_TITLES: Record<string, string> = {
  players: 'Joueurs',
  scores: 'Scores',
  tournaments: 'Tournois',
  vote: 'Ton vote',
  admin: 'Admin',
}

function pageTitle(pathname: string) {
  const [section, id] = pathname.split('/').filter(Boolean)
  const name = id ? 'Profil joueur' : PAGE_TITLES[section]
  return name ? `${name} | Top 20 osu! France` : 'Top 20 osu! France 2026'
}

const HEADER_TITLES = ['players', 'scores', 'tournaments', 'vote']

function headerTitle(pathname: string) {
  const [section, id] = pathname.split('/').filter(Boolean)
  return !id && HEADER_TITLES.includes(section) ? PAGE_TITLES[section] : null
}

export function Layout() {
  const { data: user } = useSession()
  const queryClient = useQueryClient()
  const voteLocked = useVoteLocked()
  const { resolvedTheme, setTheme } = useTheme()
  const { pathname } = useLocation()
  const title = headerTitle(pathname)
  const fullScreen = pathname === '/vote'
  const main = useRef<HTMLElement>(null)
  const previousPath = useRef(pathname)

  useLayoutEffect(() => {
    document.title = pageTitle(pathname)
    if (previousPath.current === pathname) {
      return
    }
    previousPath.current = pathname
    window.scrollTo({ top: 0, behavior: 'instant' })
    main.current?.focus({ preventScroll: true })
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      main.current?.animate([{ opacity: 0 }, { opacity: 1 }], {
        duration: 320,
        easing: 'ease-out',
      })
    }
  }, [pathname])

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
    { to: '/scores', label: 'Scores' },
    { to: '/tournaments', label: 'Tournois' },
    { to: '/vote', label: 'Voter', locked: voteLocked },
    ...(user?.isAdmin ? [{ to: '/admin', label: 'Admin' }] : []),
  ]

  return (
    <div className={cn('flex min-h-svh flex-col', fullScreen && 'lg:h-svh')}>
      <a
        href="#contenu"
        className="btn btn-primary fixed top-3 left-3 z-[600] -translate-y-24 focus:translate-y-0"
      >
        Aller au contenu
      </a>
      <div className="verre verre-drapeau sticky top-0 z-40">
        <header className="border-b border-rule">
          <div className="mx-auto flex h-14 max-w-6xl items-center gap-x-4 px-4 max-[359px]:gap-x-2 md:gap-x-8 sm:px-6">
            <NavLink
              to="/"
              className="flex h-11 min-w-11 shrink-0 items-center"
            >
              <span
                aria-hidden
                className="aspect-[402/204] h-6 bg-ink forced-colors:bg-[CanvasText]"
                style={{
                  maskImage: `url("${logo}")`,
                  maskSize: 'contain',
                  maskRepeat: 'no-repeat',
                }}
              />
              <span className="sr-only">Top 20 osu! FR, accueil</span>
            </NavLink>
            {title && (
              <p
                aria-hidden
                className="flex min-w-0 items-center gap-4 font-display text-2xl leading-none max-[359px]:gap-2 max-[359px]:text-lg md:hidden"
              >
                <span className="h-7 w-px shrink-0 bg-ink/30" />
                <span className="truncate">{title}</span>
              </p>
            )}
            <nav
              aria-label="Navigation principale"
              className="hidden h-full gap-x-1 md:flex"
            >
              {links.map((link) =>
                link.locked ? (
                  <span
                    key={link.to}
                    role="link"
                    aria-disabled="true"
                    tabIndex={0}
                    title="Le vote n’est pas ouvert"
                    className="flex cursor-not-allowed items-center px-3 text-sm font-medium whitespace-nowrap text-ink-3/55"
                  >
                    {link.label}
                    <span className="sr-only">, le vote n’est pas ouvert</span>
                  </span>
                ) : (
                  <NavLink
                    key={link.to}
                    to={link.to}
                    end={link.to === '/'}
                    className={({ isActive }) =>
                      cn(
                        'group relative flex items-center px-3 text-sm font-medium whitespace-nowrap transition-colors',
                        isActive ? 'text-ink' : 'text-ink-3 hover:text-ink',
                      )
                    }
                  >
                    {({ isActive }) => (
                      <>
                        {link.label}
                        {isActive ? (
                          <span
                            className="nav-drapeau absolute inset-x-3 bottom-0 flex h-[3px] overflow-hidden rounded-t-sm ring-1 ring-ink/10"
                            aria-hidden
                          >
                            <span className="flex-1 bg-flag-blue" />
                            <span className="flex-1 bg-flag-white" />
                            <span className="flex-1 bg-flag-red" />
                          </span>
                        ) : (
                          <span
                            className="absolute inset-x-3 bottom-0 h-[3px] rounded-t-sm bg-rule-2 opacity-0 group-hover:opacity-100 transition-opacity"
                            aria-hidden
                          />
                        )}
                      </>
                    )}
                  </NavLink>
                ),
              )}
            </nav>
            <div className="ml-auto flex items-center gap-1 md:gap-2">
              <button
                className="btn btn-ghost btn-square max-md:hidden"
                aria-label={
                  resolvedTheme === 'dark'
                    ? 'Passer au thème clair'
                    : 'Passer au thème sombre'
                }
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
                  <span>
                    Connexion
                    <span className="max-[359px]:hidden"> osu!</span>
                  </span>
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
        id="contenu"
        ref={main}
        tabIndex={-1}
        className={cn(
          'mx-auto w-full flex-1 px-4 py-8 outline-none sm:px-6',
          'max-w-6xl',
          title && 'max-md:pt-5',
          fullScreen && 'pb-0 lg:flex lg:min-h-0 lg:flex-col lg:pt-5 lg:pb-0',
        )}
      >
        <Outlet />
      </main>
      <footer className="border-t border-rule-2">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-5 text-sm text-ink-3 sm:px-6">
          <a
            href="https://github.com/luc-lonq/top20osufr"
            target="_blank"
            rel="noreferrer"
            className="inline-flex min-h-11 items-center gap-2 hover:text-ink"
          >
            <GithubLogoIcon weight="fill" className="size-6" aria-hidden />
            GitHub
          </a>
          <p>
            Géré par{' '}
            <a
              href="https://osu.ppy.sh/users/7068158"
              target="_blank"
              rel="noreferrer"
              className="underline hover:text-ink"
            >
              JapWhite
            </a>{' '}
            et{' '}
            <a
              href="https://osu.ppy.sh/users/14165027"
              target="_blank"
              rel="noreferrer"
              className="underline hover:text-ink"
            >
              lonq
            </a>
            .
          </p>
        </div>
      </footer>
      <SmallScreenNotice />
    </div>
  )
}

function MobileMenu({
  links,
  dark,
  onToggleTheme,
  onLogout,
}: {
  links: { to: string; label: string; locked?: boolean }[]
  dark: boolean
  onToggleTheme: () => void
  onLogout?: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const leaving = useRef(false)
  const entries = () =>
    dialog.current?.querySelectorAll<HTMLElement>('.tiroir-entree') ?? []

  function open() {
    entries().forEach((entry) =>
      entry.getAnimations().forEach((animation) => animation.cancel()),
    )
    leaving.current = false
    dialog.current?.showModal()
  }

  function close(afterwards?: () => void) {
    if (leaving.current) {
      return
    }
    leaving.current = true
    const finish = () => {
      dialog.current?.close()
      afterwards?.()
    }
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      finish()
      return
    }
    entries().forEach((entry, index) =>
      entry.animate(
        [
          { transform: 'translateX(0)', opacity: 1 },
          { transform: 'translateX(-1rem)', opacity: 1, offset: 0.45 },
          { transform: 'translateX(3rem)', opacity: 0 },
        ],
        {
          duration: 300,
          delay: index * 25,
          easing: 'ease-in-out',
          fill: 'forwards',
        },
      ),
    )
    setTimeout(finish, 280)
  }

  const closeOnceRendered = () =>
    requestAnimationFrame(() =>
      requestAnimationFrame(() =>
        close(() =>
          document.getElementById('contenu')?.focus({ preventScroll: true }),
        ),
      ),
    )
  return (
    <>
      <button
        className="btn btn-ghost btn-square md:hidden"
        aria-label="Menu"
        aria-haspopup="dialog"
        onClick={open}
      >
        <ListIcon className="size-5" />
      </button>
      {createPortal(
        <dialog
          ref={dialog}
          aria-labelledby="mobile-menu-title"
          className="modal modal-end md:hidden"
          onCancel={(event) => {
            event.preventDefault()
            close()
          }}
        >
          <div className="modal-box verre tiroir relative flex h-full max-h-none w-80 max-w-[86vw] flex-col overflow-x-hidden rounded-l-3xl border-l border-rule-2 p-0">
            <div className="tiroir-bandes" aria-hidden>
              <span className="bg-flag-blue" />
              <span className="bg-flag-white" />
              <span className="bg-flag-red" />
            </div>
            <div className="flex h-16 shrink-0 items-center justify-between pr-3 pl-6">
              <h2 id="mobile-menu-title" className="text-sm text-ink-2">
                Menu
              </h2>
              <button
                className="btn btn-ghost btn-circle tiroir-fermer"
                aria-label="Fermer"
                onClick={() => close()}
              >
                <XIcon className="size-5" />
              </button>
            </div>
            <nav aria-label="Navigation principale">
              <ul className="px-3">
                {links.map((link, index) => (
                  <li
                    key={link.to}
                    className="tiroir-entree"
                    style={{ animationDelay: `${330 + index * 40}ms` }}
                  >
                    {link.locked ? (
                      <span
                        role="link"
                        aria-disabled="true"
                        tabIndex={0}
                        className="flex min-h-14 flex-col justify-center rounded-2xl px-3 py-2 font-display text-3xl leading-none text-ink-3/55"
                      >
                        {link.label}
                        <span className="font-body text-sm leading-tight font-normal tracking-normal [word-spacing:normal]">
                          Le vote n’est pas ouvert
                        </span>
                      </span>
                    ) : (
                      <NavLink
                        to={link.to}
                        end={link.to === '/'}
                        onClick={closeOnceRendered}
                        className={({ isActive }) =>
                          cn(
                            'group flex min-h-14 flex-col justify-center rounded-2xl px-3 font-display text-3xl leading-none transition-colors active:bg-ink/10',
                            isActive ? 'text-ink' : 'text-ink-2 hover:text-ink',
                          )
                        }
                      >
                        {({ isActive }) => (
                          <>
                            {link.label}
                            {isActive && (
                              <span
                                className="tiroir-drapeau mt-2 flex h-1 w-12 overflow-hidden rounded-full"
                                aria-hidden
                              >
                                <span className="flex-1 bg-flag-blue" />
                                <span className="flex-1 bg-flag-white" />
                                <span className="flex-1 bg-flag-red" />
                              </span>
                            )}
                          </>
                        )}
                      </NavLink>
                    )}
                  </li>
                ))}
              </ul>
            </nav>
            <div
              className="tiroir-entree mt-auto flex flex-col gap-1 border-t border-rule p-3"
              style={{ animationDelay: `${330 + links.length * 40}ms` }}
            >
              <button
                className="btn btn-ghost h-11 justify-start gap-3 rounded-xl px-3 text-base font-medium"
                onClick={onToggleTheme}
              >
                {dark ? <SunIcon /> : <MoonIcon />}
                {dark ? 'Thème clair' : 'Thème sombre'}
              </button>
              {onLogout && (
                <button
                  className="btn btn-ghost h-11 justify-start gap-3 rounded-xl px-3 text-base font-medium"
                  onClick={() => close(onLogout)}
                >
                  <SignOutIcon />
                  Se déconnecter
                </button>
              )}
            </div>
          </div>
          <div className="modal-backdrop">
            <button
              type="button"
              aria-label="Fermer le menu"
              onClick={() => close()}
            >
              Fermer
            </button>
          </div>
        </dialog>,
        document.body,
      )}
    </>
  )
}
