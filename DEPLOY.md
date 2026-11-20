# Déploiement

Un VPS avec Docker, derrière le nginx du serveur. Le conteneur `web` (Caddy)
sert le site et envoie `/api` au backend, en HTTP sur `127.0.0.1:8080`
(`WEB_PORT`). nginx garde le domaine et le HTTPS, comme pour les autres sites.

## Avant de commencer

- Le domaine pointe vers l'IP du serveur (enregistrement DNS `A`, et `AAAA`
  en IPv6).
- Une application OAuth osu! pour la prod
  (https://osu.ppy.sh/home/account/edit#oauth) avec comme callback
  `https://<domaine>/api/auth/callback`. osu! n'accepte qu'un callback par
  application : garder celle de dev pour `localhost`.

## Premier déploiement

Sur le serveur :

```sh
git clone git@github.com:luc-lonq/osufr20-2026.git
cd osufr20-2026
cp .env.example .env
# Remplir .env : OSU_CLIENT_ID / OSU_CLIENT_SECRET (appli de prod),
# JWT_SECRET, ADMIN_OSU_IDS, DOMAIN, DB_PASSWORD.
```

Depuis ta machine, copier l'export de l'an dernier (pas dans git, il contient
des données personnelles) :

```sh
scp backend/database.sqlite <serveur>:osufr20-2026/backend/database.sqlite
# Sur le serveur : lisible par l'utilisateur du conteneur
chmod 644 backend/database.sqlite
```

Puis sur le serveur :

```sh
docker compose -f docker-compose.prod.yml up -d --build
```

### nginx

`/etc/nginx/sites-available/<domaine>` :

```nginx
server {
    listen 80;
    server_name <domaine>;

    location / {
        proxy_pass http://127.0.0.1:8080;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

```sh
sudo ln -s /etc/nginx/sites-available/<domaine> /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
# Certificat HTTPS (ajoute le bloc 443 et la redirection http -> https)
sudo certbot --nginx -d <domaine>
```

### Reprendre les données de dev (facultatif)

Pour garder la liste des joueurs et les réglages admin (éligibilité, notes)
au lieu de repartir de zéro, avant le premier lancement du backend :

```sh
# Sur ta machine
docker compose exec -T db pg_dump -U osufr --clean --if-exists osufr > dump.sql
scp dump.sql <serveur>:osufr20-2026/

# Sur le serveur
docker compose -f docker-compose.prod.yml up -d db
docker compose -f docker-compose.prod.yml exec -T db psql -U osufr osufr < dump.sql
docker compose -f docker-compose.prod.yml up -d --build
```

## Mettre à jour

```sh
git pull
docker compose -f docker-compose.prod.yml up -d --build
```

## Utile

```sh
# Logs du backend
docker compose -f docker-compose.prod.yml logs -f backend
# Sauvegarde de la base
docker compose -f docker-compose.prod.yml exec -T db pg_dump -U osufr osufr > backup.sql
# Snapshot écrit au gel des données (1er janvier 2027)
docker compose -f docker-compose.prod.yml cp backend:/app/snapshots ./snapshots
```
