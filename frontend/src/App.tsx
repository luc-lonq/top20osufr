import { lazy, Suspense } from 'react'
import { Route, Routes } from 'react-router'
import { Layout } from '@/components/layout'
import { HomePage } from '@/pages/home'
import { PlayerPage } from '@/pages/player'
import { PlayersPage } from '@/pages/players'
import { ScoresPage } from '@/pages/scores'
import { TournamentsPage } from '@/pages/tournaments'

const AdminPage = lazy(() =>
  import('@/pages/admin').then((m) => ({ default: m.AdminPage })),
)
const VotePage = lazy(() =>
  import('@/pages/vote').then((m) => ({ default: m.VotePage })),
)

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<HomePage />} />
        <Route path="players" element={<PlayersPage />} />
        <Route path="players/:id" element={<PlayerPage />} />
        <Route path="scores" element={<ScoresPage />} />
        <Route path="tournaments" element={<TournamentsPage />} />
        <Route
          path="vote"
          element={
            <Suspense fallback={<p role="status">Chargement…</p>}>
              <VotePage />
            </Suspense>
          }
        />
        <Route
          path="admin"
          element={
            <Suspense fallback={<p role="status">Chargement…</p>}>
              <AdminPage />
            </Suspense>
          }
        />
        <Route
          path="*"
          element={<p className="font-semibold">Page introuvable.</p>}
        />
      </Route>
    </Routes>
  )
}
