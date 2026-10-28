import { Link } from 'react-router'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

const TIERS = [
  ['1ère place', 10],
  ['2ème place', 9],
  ['3/4ème place', 8],
  ['5/6ème place', 7],
  ['7/8ème place', 6],
  ['9/10ème place', 5],
  ['11/12/13ème place', 4],
  ['14/15/16ème place', 3],
  ['17/18/19/20ème place', 2],
] as const

const RULES = [
  'Impossible de voter pour un joueur restricted au moins 6 mois cette année pour cheat.',
  'Impossible de voter pour un joueur ayant moins de 5 000 de playcount cumulé sur l’année.',
  'Impossible de voter pour un joueur actuellement restricted.',
  'Impossible de voter pour un joueur n’ayant jamais été sous les 9 999 BWS durant l’année.',
  'Il faut au moins 20 000 de playcount total pour pouvoir voter.',
  'Seuls les francophones peuvent voter : France, Belgique, Suisse, Luxembourg, Canada et les autres pays ayant le français pour langue officielle.',
  'Il est possible de voter pour un joueur d’Outre-Mer.',
  'Soyez le plus objectif possible : ce n’est pas un concours de popularité. Les votes « troll » pourront ne pas être comptés.',
]

export function HomePage() {
  return (
    <div className="space-y-10">
      <section className="space-y-4">
        <Badge variant="secondary" className="font-mono">
          Saison 2026
        </Badge>
        <h1 className="text-4xl font-black uppercase leading-none tracking-tight sm:text-6xl">
          Top 20 des joueurs
          <br />
          <span className="text-primary">osu! français</span>
        </h1>
        <p className="max-w-2xl text-lg text-muted-foreground">
          Consulte les stats des candidats, leur progression depuis le 1er
          janvier et leurs meilleures plays de l’année, puis vote pour les 20
          joueurs qui ont le plus marqué 2026.
        </p>
        <div className="flex flex-wrap gap-3">
          <Button asChild size="lg" className="shadow-md">
            <Link to="/vote">Voter</Link>
          </Button>
          <Button asChild size="lg" variant="outline" className="shadow-md">
            <Link to="/players">Voir les joueurs</Link>
          </Button>
        </div>
      </section>

      <div className="grid gap-6 md:grid-cols-2">
        <Card className="border-2 shadow-md">
          <CardHeader>
            <CardTitle className="uppercase">Répartition des points</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <ul className="divide-y divide-border/20">
              {TIERS.map(([label, points]) => (
                <li key={label} className="flex justify-between py-1.5">
                  <span>{label}</span>
                  <span className="font-mono font-bold text-primary">
                    {points} pts
                  </span>
                </li>
              ))}
            </ul>
            <p className="text-sm text-muted-foreground">
              Tu peux voter pour 20 joueurs maximum, et chaque palier de
              points doit avoir au moins un joueur : il faut donc au minimum
              9 joueurs.
            </p>
          </CardContent>
        </Card>

        <Card className="border-2 shadow-md">
          <CardHeader>
            <CardTitle className="uppercase">Règles du vote</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="list-disc space-y-2 pl-5 text-sm">
              {RULES.map((rule) => (
                <li key={rule}>{rule}</li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
