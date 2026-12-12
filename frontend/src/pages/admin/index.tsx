import { useSession } from '@/hooks/use-session'
import { BadgesAdmin } from './badges'
import { BallotsAdmin } from './ballots'
import { OsuApiAdmin } from './osu-api'
import { PlayersAdmin } from './players'
import { ResultsAdmin } from './results'
import { FreezeSwitch, ScheduleAdmin, VoteSwitch } from './schedule'

export function AdminPage() {
  const session = useSession()
  if (session.isPending) {
    return <div className="skeleton h-60 w-full" />
  }
  if (!session.data?.isAdmin) {
    return <p className="font-semibold">Accès réservé aux admins.</p>
  }

  return (
    <div className="space-y-8">
      <h1 className="text-page">Admin</h1>
      <div className="grid gap-4 lg:grid-cols-2">
        <VoteSwitch />
        <FreezeSwitch />
      </div>
      <ScheduleAdmin />
      {/* daisyUI radio tabs: each tab's panel follows its input. */}
      <div role="tablist" className="tabs tabs-border">
        <input
          type="radio"
          name="admin-tabs"
          role="tab"
          className="tab"
          aria-label="Joueurs"
          defaultChecked
        />
        <div role="tabpanel" className="tab-content pt-6">
          <PlayersAdmin />
        </div>
        <input
          type="radio"
          name="admin-tabs"
          role="tab"
          className="tab"
          aria-label="Résultats"
        />
        <div role="tabpanel" className="tab-content pt-6">
          <ResultsAdmin />
        </div>
        <input
          type="radio"
          name="admin-tabs"
          role="tab"
          className="tab"
          aria-label="Bulletins"
        />
        <div role="tabpanel" className="tab-content pt-6">
          <BallotsAdmin />
        </div>
        <input
          type="radio"
          name="admin-tabs"
          role="tab"
          className="tab"
          aria-label="Badges"
        />
        <div role="tabpanel" className="tab-content pt-6">
          <BadgesAdmin />
        </div>
        <input
          type="radio"
          name="admin-tabs"
          role="tab"
          className="tab"
          aria-label="API osu!"
        />
        <div role="tabpanel" className="tab-content pt-6">
          <OsuApiAdmin />
        </div>
      </div>
    </div>
  )
}
