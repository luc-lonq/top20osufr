import { TrashIcon } from '@phosphor-icons/react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { CountryFlag } from '@/components/country-flag'
import { PlayerAvatar } from '@/components/player-avatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { Switch } from '@/components/ui/switch'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useSession } from '@/hooks/use-session'
import { api, type Player, type Result } from '@/lib/api'
import { formatDate, formatNumber, formatRank } from '@/lib/format'
import { cn } from '@/lib/utils'

// Mirrors the backend rule, to highlight low playcounts.
const MIN_CANDIDATE_YEAR_PLAYCOUNT = 5000

export function AdminPage() {
  const session = useSession()
  if (session.isPending) {
    return <Skeleton className="h-60 w-full" />
  }
  if (!session.data?.isAdmin) {
    return <p className="font-semibold">Accès réservé aux admins.</p>
  }

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-black uppercase">Admin</h1>
      <Tabs defaultValue="players">
        <TabsList>
          <TabsTrigger value="players">Joueurs</TabsTrigger>
          <TabsTrigger value="results">Résultats</TabsTrigger>
          <TabsTrigger value="ballots">Bulletins</TabsTrigger>
        </TabsList>
        <TabsContent value="players" className="mt-4">
          <PlayersAdmin />
        </TabsContent>
        <TabsContent value="results" className="mt-4">
          <ResultsAdmin />
        </TabsContent>
        <TabsContent value="ballots" className="mt-4">
          <BallotsAdmin />
        </TabsContent>
      </Tabs>
    </div>
  )
}

function PlayersAdmin() {
  const queryClient = useQueryClient()
  const players = useQuery({ queryKey: ['players'], queryFn: api.players })
  const [user, setUser] = useState('')
  const [importCount, setImportCount] = useState(100)

  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: ['players'] })
  const onError = (error: Error) => toast.error(error.message)

  const add = useMutation({
    mutationFn: () => api.addPlayer(user),
    onSuccess: (player) => {
      toast.success(`${player.username} ajouté`)
      setUser('')
      invalidate()
    },
    onError,
  })
  const importPlayers = useMutation({
    mutationFn: () => api.importPlayers(importCount),
    onSuccess: (imported) => {
      toast.success(`${imported.length} joueurs importés`)
      invalidate()
    },
    onError,
  })
  const refresh = useMutation({
    mutationFn: api.refreshPlayers,
    onSuccess: () => {
      toast.success('Stats mises à jour')
      invalidate()
    },
    onError,
  })

  return (
    <div className="space-y-6">
      <div className="grid gap-4 md:grid-cols-3">
        <Card className="border-2 shadow-md">
          <CardHeader>
            <CardTitle>Ajouter un joueur</CardTitle>
          </CardHeader>
          <CardContent>
            <form
              className="flex gap-2"
              onSubmit={(event) => {
                event.preventDefault()
                add.mutate()
              }}
            >
              <Input
                className="border-2"
                placeholder="Pseudo ou id osu!"
                value={user}
                onChange={(event) => setUser(event.target.value)}
              />
              <Button type="submit" disabled={!user.trim() || add.isPending}>
                Ajouter
              </Button>
            </form>
          </CardContent>
        </Card>
        <Card className="border-2 shadow-md">
          <CardHeader>
            <CardTitle>Importer le classement FR</CardTitle>
          </CardHeader>
          <CardContent className="flex gap-2">
            <Input
              className="w-24 border-2"
              type="number"
              min={1}
              max={500}
              value={importCount}
              onChange={(event) => setImportCount(Number(event.target.value))}
            />
            <Button
              disabled={importPlayers.isPending}
              onClick={() => importPlayers.mutate()}
            >
              {importPlayers.isPending ? 'Import…' : 'Importer le top'}
            </Button>
          </CardContent>
        </Card>
        <Card className="border-2 shadow-md">
          <CardHeader>
            <CardTitle>Stats osu!</CardTitle>
          </CardHeader>
          <CardContent>
            <Button
              variant="secondary"
              disabled={refresh.isPending}
              onClick={() => refresh.mutate()}
            >
              {refresh.isPending ? 'Mise à jour…' : 'Rafraîchir tous les joueurs'}
            </Button>
          </CardContent>
        </Card>
      </div>

      <div className="overflow-x-auto border-2 border-border bg-card shadow-md">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Joueur</TableHead>
              <TableHead className="text-right">Rang</TableHead>
              <TableHead className="text-right">Playcount 2026</TableHead>
              <TableHead>Statut</TableHead>
              <TableHead>Éligible</TableHead>
              <TableHead>Note admin</TableHead>
              <TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {players.isPending && (
              <TableRow>
                <TableCell colSpan={7}>
                  <Skeleton className="h-8 w-full" />
                </TableCell>
              </TableRow>
            )}
            {players.data?.map((player) => (
              <PlayerAdminRow
                key={player.id}
                player={player}
                onChanged={invalidate}
              />
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}

function PlayerAdminRow({
  player,
  onChanged,
}: {
  player: Player
  onChanged: () => void
}) {
  const [note, setNote] = useState(player.adminNote)
  const update = useMutation({
    mutationFn: (changes: {
      eligible?: boolean | null
      adminNote?: string
    }) => api.updatePlayer(player.id, changes),
    onSuccess: onChanged,
    onError: (error) => toast.error(error.message),
  })
  const remove = useMutation({
    mutationFn: () => api.deletePlayer(player.id),
    onSuccess: onChanged,
    onError: (error) => toast.error(error.message),
  })

  return (
    <TableRow>
      <TableCell>
        <Link
          to={`/players/${player.id}`}
          className="flex items-center gap-2 font-semibold hover:text-primary"
        >
          <PlayerAvatar
            username={player.username}
            avatarUrl={player.avatarUrl}
            className="size-7"
          />
          <CountryFlag countryCode={player.countryCode} /> {player.username}
        </Link>
      </TableCell>
      <TableCell className="text-right font-mono">
        {formatRank(player.globalRank)}
      </TableCell>
      <TableCell
        className={cn(
          'text-right font-mono',
          player.yearPlayCount < MIN_CANDIDATE_YEAR_PLAYCOUNT &&
            'text-secondary',
        )}
      >
        {formatNumber(player.yearPlayCount)}
      </TableCell>
      <TableCell>
        {player.votable ? (
          <Badge>Votable</Badge>
        ) : (
          <Badge
            variant="destructive"
            title={player.ineligibilityReasons.join(' · ')}
          >
            {player.ineligibilityReasons.join(' · ')}
          </Badge>
        )}
      </TableCell>
      <TableCell>
        <div className="flex items-center gap-2">
          <Switch
            checked={player.eligible}
            disabled={update.isPending}
            onCheckedChange={(eligible) => update.mutate({ eligible })}
          />
          {player.eligibilityOverridden ? (
            <Button
              variant="link"
              size="xs"
              className="px-0"
              title="Revenir à la règle des 5 000 playcount"
              disabled={update.isPending}
              onClick={() => update.mutate({ eligible: null })}
            >
              manuel · auto ↺
            </Button>
          ) : (
            <span className="text-xs text-muted-foreground">auto</span>
          )}
        </div>
      </TableCell>
      <TableCell>
        <Input
          className="h-8 min-w-48"
          placeholder="Raison, ex. restricted 6 mois"
          value={note}
          onChange={(event) => setNote(event.target.value)}
          onBlur={() => {
            if (note !== player.adminNote) {
              update.mutate({ adminNote: note })
            }
          }}
        />
      </TableCell>
      <TableCell>
        <Button
          variant="ghost"
          size="icon"
          aria-label={`Retirer ${player.username}`}
          disabled={remove.isPending}
          onClick={() => {
            if (confirm(`Retirer ${player.username} de la liste ?`)) {
              remove.mutate()
            }
          }}
        >
          <TrashIcon />
        </Button>
      </TableCell>
    </TableRow>
  )
}

function ResultsAdmin() {
  const results = useQuery({ queryKey: ['results'], queryFn: api.results })

  if (results.isPending) {
    return <Skeleton className="h-60 w-full" />
  }
  if (results.error) {
    return <p className="text-destructive">{results.error.message}</p>
  }
  const { countedBallots, excludedBallots } = results.data

  return (
    <div className="space-y-4">
      <p className="text-sm">
        <span className="font-bold">{countedBallots}</span> bulletin(s)
        comptés, <span className="font-bold">{excludedBallots}</span>{' '}
        exclu(s).
      </p>
      <ol className="grid gap-3 md:grid-cols-2">
        {results.data.results.map((result, index) => (
          <li key={result.playerId}>
            <ResultCard result={result} position={index + 1} />
          </li>
        ))}
      </ol>
    </div>
  )
}

function ResultCard({
  result,
  position,
}: {
  result: Result
  position: number
}) {
  const inTop = position <= 20
  return (
    <div
      className={cn(
        'flex items-center gap-4 border-2 border-border bg-card p-3',
        inTop ? 'shadow-md' : 'opacity-60',
      )}
    >
      <span
        className={cn(
          'flex size-12 shrink-0 items-center justify-center border-2 border-border font-mono text-xl font-bold',
          position === 1 && 'bg-primary text-primary-foreground',
          position === 2 && 'bg-card',
          position === 3 && 'bg-secondary text-secondary-foreground',
        )}
      >
        {position}
      </span>
      <PlayerAvatar
        username={result.username}
        avatarUrl={result.avatarUrl}
        className="size-12 shrink-0"
      />
      <div className="min-w-0 flex-1">
        <Link
          to={`/players/${result.playerId}`}
          className="block truncate text-lg font-black hover:text-primary"
        >
          {result.username}
        </Link>
        <p className="truncate font-mono text-xs text-muted-foreground">
          {Object.entries(result.pointsBreakdown)
            .sort(([a], [b]) => Number(b) - Number(a))
            .map(([points, count]) => `${points}pts×${count}`)
            .join(' · ')}
        </p>
      </div>
      <div className="shrink-0 text-right">
        <p className="font-mono text-2xl font-bold text-primary">
          {result.points}
        </p>
        <p className="text-xs text-muted-foreground">
          {result.votes} vote{result.votes > 1 ? 's' : ''}
        </p>
      </div>
    </div>
  )
}

function BallotsAdmin() {
  const queryClient = useQueryClient()
  const ballots = useQuery({ queryKey: ['ballots'], queryFn: api.ballots })
  const players = useQuery({ queryKey: ['players'], queryFn: api.players })
  const setExcluded = useMutation({
    mutationFn: ({ id, excluded }: { id: number; excluded: boolean }) =>
      api.setBallotExcluded(id, excluded),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['ballots'] })
      queryClient.invalidateQueries({ queryKey: ['results'] })
    },
    onError: (error) => toast.error(error.message),
  })

  if (ballots.isPending) {
    return <Skeleton className="h-60 w-full" />
  }
  if (ballots.error) {
    return <p className="text-destructive">{ballots.error.message}</p>
  }
  const usernames = new Map(players.data?.map((p) => [p.id, p.username]))

  return (
    <div className="overflow-x-auto border-2 border-border bg-card shadow-md">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Votant</TableHead>
            <TableHead>Date</TableHead>
            <TableHead>Bulletin</TableHead>
            <TableHead>Compté</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {ballots.data.map((ballot) => (
            <TableRow
              key={ballot.id}
              className={ballot.excluded ? 'opacity-50' : undefined}
            >
              <TableCell className="font-semibold">
                <a
                  href={`https://osu.ppy.sh/users/${ballot.voterId}`}
                  target="_blank"
                  rel="noreferrer"
                  className="hover:text-primary"
                >
                  <CountryFlag countryCode={ballot.voterCountryCode} /> {ballot.voterUsername}
                </a>
              </TableCell>
              <TableCell className="text-sm">
                {formatDate(ballot.updatedAt)}
              </TableCell>
              <TableCell className="max-w-xl text-xs">
                {ballot.entries
                  .map(
                    (entry) =>
                      `${entry.points} ${usernames.get(entry.playerId) ?? `#${entry.playerId}`}`,
                  )
                  .join(' · ')}
              </TableCell>
              <TableCell>
                <Switch
                  checked={!ballot.excluded}
                  onCheckedChange={(counted) =>
                    setExcluded.mutate({ id: ballot.id, excluded: !counted })
                  }
                />
              </TableCell>
            </TableRow>
          ))}
          {ballots.data.length === 0 && (
            <TableRow>
              <TableCell
                colSpan={4}
                className="py-8 text-center text-muted-foreground"
              >
                Aucun bulletin pour l’instant.
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
    </div>
  )
}
