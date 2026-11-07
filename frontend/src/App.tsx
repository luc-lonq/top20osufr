import { Route, Routes } from 'react-router'
import { Layout } from '@/components/layout'
import { AdminPage } from '@/pages/admin'
import { HomePage } from '@/pages/home'
import { PlayerPage } from '@/pages/player'
import { PlayersPage } from '@/pages/players'
import { ScoresPage } from '@/pages/scores'
import { TournamentsPage } from '@/pages/tournaments'
import { VotePage } from '@/pages/vote'

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<HomePage />} />
        <Route path="players" element={<PlayersPage />} />
        <Route path="players/:id" element={<PlayerPage />} />
        <Route path="scores" element={<ScoresPage />} />
        <Route path="tournaments" element={<TournamentsPage />} />
        <Route path="vote" element={<VotePage />} />
        <Route path="admin" element={<AdminPage />} />
        <Route
          path="*"
          element={<p className="font-semibold">Page introuvable.</p>}
        />
      </Route>
    </Routes>
  )
}
