# Top 20 osu! France

The community vote for the 20 best French osu! (standard) players.
The site lists the candidates with their year in numbers (pp, ranks, top
plays, tournaments, badges), then lets the community vote once the year is
over.

## How the vote works

- **Candidates**: French players in the world top 10 000 with at least 5 000
  plays in 2026. Admins can import the FR ranking, add or remove players, and
  override eligibility.
- **Voters**: osu! accounts from a French-speaking country with at least
  20 000 total plays and an unrestricted account, signed in with osu! OAuth.
- **Ballot**: exactly 20 players placed in point tiers (10, 9, 8 ×2, 7 ×2,
  6 ×2, 5 ×2, 4 ×3, 3 ×3, 2 ×4). Saved automatically; a voter can change it
  until the vote closes.
- **Timeline**: the osu! data is synced every 6 hours until the freeze
  (1 January 2027, 00:00 French time by default). The freeze runs one final
  sync, writes a snapshot for next year, and opens the vote. The vote closes
  at its close date or from the admin switch.
- **Admin page** (`/admin`): freeze and vote switches, both dates, players,
  live results, ballots (exclude troll ballots), badges to hide.

The rules live in [`backend/src/common/vote-rules.ts`](backend/src/common/vote-rules.ts).

## Stack

| Part     | Tech                                                         |
| -------- | ------------------------------------------------------------ |
| Backend  | NestJS 11, TypeORM, PostgreSQL 17, osu! API v2               |
| Frontend | React 19, Vite, TanStack Query, Tailwind CSS 4 + daisyUI 5   |
| Serving  | Docker Compose; Caddy serves the app and proxies `/api`, behind the server's Caddy (HTTPS) |

```
backend/src/
  auth/         osu! OAuth sign-in, session cookie, guards
  osu-api/      osu! API client with a shared, prioritised rate limit
  players/      candidates, plays, badges, the sync schedule and the freeze
  votes/        ballots, vote status, results
  tournaments/  2026 tournaments and world cups (data in code)
  legacy/       last year's stats, to show each player's evolution
  common/       vote rules, last year's top 20, pagination
frontend/src/
  pages/        one file per page; admin/ has one file per section
  components/   shared UI
  hooks/, lib/  data hooks, API client, formatting, Paris time
```

Fonts (Clash Display, Satoshi) are loaded from Fontshare in
`frontend/index.html`.

To add a badge before osu! grants it: put the image in
`frontend/src/assets/manual-badges/` and add an entry in
`frontend/src/lib/manual-badges.ts`.

## Run it locally

You need Docker and an osu! OAuth application
(<https://osu.ppy.sh/home/account/edit#oauth>) with the callback
`http://localhost:5173/api/auth/callback`.

```sh
cp .env.example .env
# Fill in OSU_CLIENT_ID, OSU_CLIENT_SECRET, JWT_SECRET (`openssl rand -hex 32`)
# and ADMIN_OSU_IDS (your osu! id, to open /admin).
docker compose up
```

The site runs on <http://localhost:5173> (Vite proxies `/api` to the backend
on port 3000), Postgres on port 5432. Code changes reload on their own.

Optional: put last year's export at `backend/database.sqlite` to show each
player's evolution since 1 January 2026. It holds personal data: it is
git-ignored and never baked into an image.

## Configuration

Set in `.env` (see [`.env.example`](.env.example)):

| Variable                       | Purpose                                                        |
| ------------------------------ | -------------------------------------------------------------- |
| `OSU_CLIENT_ID`, `OSU_CLIENT_SECRET` | osu! OAuth application                                   |
| `JWT_SECRET`                   | Signs the session cookie                                       |
| `ADMIN_OSU_IDS`                | Comma-separated osu! ids allowed on `/admin`, checked on every request |
| `LEGACY_DB_PATH`               | Last year's SQLite export (default `database.sqlite`)          |
| `OSU_API_REQUESTS_PER_MINUTE`, `OSU_API_BURST` | osu! API budget (default 30/min, bursts of 5)  |
| `DB_USER`, `DB_PASSWORD`, `DB_NAME` | Postgres (default `osufr` for all three in dev)           |
| `DOMAIN`, `WEB_PORT`           | Production only (`docker-compose.prod.yml`)                    |

## Tests and checks

```sh
cd backend
npm test                  # Jest
npx eslint "src/**/*.ts"
npm run build

cd ../frontend
npm run lint              # oxlint
npm run build             # type-check + build
```

GitHub Actions runs all of these on every push to `main` and every pull
request, then deploys `main` to the server over SSH
([`.github/workflows/ci.yml`](.github/workflows/ci.yml),
[`scripts/deploy.sh`](scripts/deploy.sh)).
