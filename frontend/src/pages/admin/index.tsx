import { useState, type KeyboardEvent } from 'react'
import { useSession } from '@/hooks/use-session'
import { cn } from '@/lib/utils'
import { BadgesAdmin } from './badges'
import { BallotsAdmin } from './ballots'
import { OsuApiAdmin } from './osu-api'
import { PlayersAdmin } from './players'
import { ResultsAdmin } from './results'
import { ScheduleAdmin } from './schedule'

const TABS = [
  { key: 'players', label: 'Joueurs', Panel: PlayersAdmin },
  { key: 'results', label: 'Résultats', Panel: ResultsAdmin },
  { key: 'ballots', label: 'Bulletins', Panel: BallotsAdmin },
  { key: 'badges', label: 'Badges', Panel: BadgesAdmin },
  { key: 'api', label: 'API osu!', Panel: OsuApiAdmin },
]

export function AdminPage() {
  const session = useSession()
  if (session.isPending) {
    return <div className="skeleton h-60 w-full" />
  }
  if (!session.data?.isAdmin) {
    return <p className="font-semibold">Accès réservé aux admins.</p>
  }

  return (
    <div className="mx-auto max-w-6xl space-y-8">
      <h1 className="sr-only">Admin</h1>
      <ScheduleAdmin />
      <AdminTabs />
    </div>
  )
}

function AdminTabs() {
  const [selected, setSelected] = useState(TABS[0].key)
  const [visited, setVisited] = useState([TABS[0].key])

  function select(key: string) {
    setSelected(key)
    setVisited((keys) => (keys.includes(key) ? keys : [...keys, key]))
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const current = TABS.findIndex((tab) => tab.key === selected)
    const target = {
      ArrowLeft: current - 1,
      ArrowRight: current + 1,
      Home: 0,
      End: TABS.length - 1,
    }[event.key]
    if (target === undefined) {
      return
    }
    event.preventDefault()
    const next = TABS[(target + TABS.length) % TABS.length].key
    select(next)
    document.getElementById(`admin-tab-${next}`)?.focus()
  }

  return (
    <div>
      <div
        role="tablist"
        aria-label="Sections d’administration"
        className="tabs tabs-border border-b border-rule"
        onKeyDown={onKeyDown}
      >
        {TABS.map((tab) => (
          <button
            key={tab.key}
            type="button"
            role="tab"
            id={`admin-tab-${tab.key}`}
            aria-selected={tab.key === selected}
            aria-controls={`admin-panel-${tab.key}`}
            tabIndex={tab.key === selected ? 0 : -1}
            className={cn(
              'tab',
              tab.key === selected ? 'tab-active' : 'text-ink-2!',
            )}
            onClick={() => select(tab.key)}
          >
            {tab.label}
          </button>
        ))}
      </div>
      {TABS.map(({ key, Panel }) => (
        <div
          key={key}
          role="tabpanel"
          id={`admin-panel-${key}`}
          aria-labelledby={`admin-tab-${key}`}
          hidden={key !== selected}
          className="pt-6"
        >
          {visited.includes(key) && <Panel />}
        </div>
      ))}
    </div>
  )
}
