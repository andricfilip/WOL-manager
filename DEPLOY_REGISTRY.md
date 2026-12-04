# WoL Manager — deploy sa privatnog registry-ja

Ovaj vodič koristi privatni registry:

```text
registry.softeng.pmf.kg.ac.rs
```

Na serveru se **ne builduje aplikacija**. Server samo povuče gotove slike iz
registry-ja i pokrene ih. Baza ostaje u postojećem PostgreSQL volume-u.

---

## 1. Šta se pushuje u registry

Build skripta pravi i pushuje:

| Slika | Namena |
|---|---|
| `registry.softeng.pmf.kg.ac.rs/wol-manager-api:<tag>` | Flask backend |
| `registry.softeng.pmf.kg.ac.rs/wol-manager-frontend:<tag>` | Angular + nginx |
| `registry.softeng.pmf.kg.ac.rs/wol-manager-postgres:15-alpine` | PostgreSQL runtime (mirror) |

Uz to se pushuje i `:latest` tag za API i frontend, osim ako se eksplicitno
isključi.

Server koristi `docker-compose.registry.yml`, koji nema `build:` — samo
`image:`.

---

## 2. Build i push (na razvojnom računaru)

Prvo login:

```bash
docker login registry.softeng.pmf.kg.ac.rs
```

Zatim iz korena projekta:

```bash
./scripts/build-and-push.sh
```

Skripta podrazumevano:

- koristi tag kratkog git commit-a
- builduje za `linux/amd64`
- pushuje i `:<tag>` i `:latest`
- mirroruje `postgres:15-alpine` u privatni registry

Na kraju ispiše tačan `IMAGE_TAG` koji treba da upišeš na serveru.

### Ručno podešavanje

```bash
REGISTRY=registry.softeng.pmf.kg.ac.rs \
IMAGE_TAG=2026.12.04 \
PLATFORM=linux/amd64 \
./scripts/build-and-push.sh
```

Ako server nije amd64:

```bash
PLATFORM=linux/arm64 ./scripts/build-and-push.sh
```

Ako ne želiš da mirroruješ PostgreSQL:

```bash
PUSH_POSTGRES=0 ./scripts/build-and-push.sh
```

U tom slučaju na serveru u `.env` postavi:

```dotenv
POSTGRES_IMAGE=postgres:15-alpine
```

### Windows

Skripta je bash. Pokreni je iz **WSL**-a ili **Git Bash**-a:

```bash
./scripts/build-and-push.sh
```

---

## 3. Prvi deploy na serveru

### 3.1. Donesi compose i env fajlove

Najlakše je klonirati repo na server:

```bash
git clone https://github.com/andricfilip/WOL-manager.git
cd WOL-manager
```

Ako ne želiš ceo repo, dovoljni su:

```text
docker-compose.registry.yml
.env.example
ssl/                 (opciono)
DEPLOY_REGISTRY.md   (opciono)
```

### 3.2. Napravi `.env`

```bash
cp .env.example .env
nano .env
```

Obavezno popuni:

```dotenv
REGISTRY=registry.softeng.pmf.kg.ac.rs
IMAGE_TAG=<tag koji je ispisala build skripta>
POSTGRES_IMAGE=registry.softeng.pmf.kg.ac.rs/wol-manager-postgres:15-alpine

SECRET_KEY=<novi ključ>
ENCRYPTION_KEY=<STARI ENCRYPTION_KEY ako prelaziš sa postojeće baze>
POSTGRES_PASSWORD=<STARA PostgreSQL lozinka>
POSTGRES_VOLUME_NAME=<STARI PostgreSQL volume>

HTTP_PORT=13223
HTTPS_PORT=8443
SESSION_COOKIE_SECURE=false
```

Za potpuno novu instalaciju napravi external volume:

```bash
docker volume create wol-manager_postgres_data
```

Za upgrade postojeće instalacije **ne pravi novi volume** — upiši ime starog.

### 3.3. Login na registry

```bash
docker login registry.softeng.pmf.kg.ac.rs
```

Na serveru moraš koristiti korisnika/token koji ima pravo `pull`-a.

### 3.4. Pull i start

```bash
docker compose -f docker-compose.registry.yml pull
docker compose -f docker-compose.registry.yml up -d
```

Provera:

```bash
docker compose -f docker-compose.registry.yml ps
docker compose -f docker-compose.registry.yml logs -f backend
```

Aplikacija:

```text
http://IP_SERVERA:13223
```

---

## 4. Zamena nove verzije

Na razvojnom računaru:

```bash
./scripts/build-and-push.sh
```

Zapiši novi `IMAGE_TAG`.

Na serveru:

```bash
nano .env
```

Promeni samo:

```dotenv
IMAGE_TAG=<novi tag>
```

Zatim:

```bash
docker compose -f docker-compose.registry.yml pull
docker compose -f docker-compose.registry.yml up -d
```

To je sve. PostgreSQL volume, korisnici, računari, grupe i istorija ostaju
netaknuti.

> Nikada ne koristi `down -v`. Volume je external, ali `-v` i dalje ne treba
> koristiti.

---

## 5. Rollback na prethodnu verziju

U `.env` vrati stari tag:

```dotenv
IMAGE_TAG=<stari tag>
```

Zatim:

```bash
docker compose -f docker-compose.registry.yml pull
docker compose -f docker-compose.registry.yml up -d
```

Ako je stari image još u registry-ju, rollback je samo promena taga.

---

## 6. Očuvanje baze pri promeni slika

Slike su bez state-a. Baza je u PostgreSQL volume-u.

Da ne izgubiš podatke, na serveru moraju ostati isti:

| Vrednost | Zašto |
|---|---|
| `POSTGRES_VOLUME_NAME` | Pokazuje na postojeći volume sa podacima |
| `POSTGRES_PASSWORD` | Mora odgovarati lozinci u postojećoj bazi |
| `ENCRYPTION_KEY` | Potreban za dekriptovanje sačuvanih SSH lozinki |
| `POSTGRES_DB` | Ime postojeće baze, najčešće `wol_db` |
| `POSTGRES_USER` | Postojeći DB korisnik, najčešće `wol_user` |

`SECRET_KEY` sme biti nov. To samo odjavljuje korisnike.

Detaljni postupak za promenu vrednosti, uključujući bezbednu rotaciju
`ENCRYPTION_KEY`, je u [`DEPLOY_UPGRADE.md`](DEPLOY_UPGRADE.md), sekcija 6.

### Pre svake veće promene

```bash
docker exec -t wol_db \
  pg_dump -U wol_user -d wol_db -Fc \
  > "backups/wol_before_update_$(date +%F_%H-%M).dump"
```

---

## 7. HTTPS

Isti princip kao kod lokalnog compose-a:

- bez sertifikata: ostavi `ssl/` prazan i `SESSION_COOKIE_SECURE=false`
- sa sertifikatima: stavi `ssl/cert.pem` i `ssl/key.pem`, postavi
  `SESSION_COOKIE_SECURE=true`

Restart:

```bash
docker compose -f docker-compose.registry.yml up -d --force-recreate backend angular-frontend
```

Detalji su u [`DEPLOY_UPGRADE.md`](DEPLOY_UPGRADE.md), sekcija 5.

---

## 8. Česti problemi

### `unauthorized: authentication required`

```bash
docker login registry.softeng.pmf.kg.ac.rs
```

Proveri da korisnik ima pravo `pull`-a za oba repozitorijuma.

### `manifest unknown`

Tag ne postoji u registry-ju. Proveri da li je build/push uspeo i da li je
`IMAGE_TAG` tačno prepisan.

### `exec format error`

Slika je napravljena za pogrešnu arhitekturu. Ponovi build sa:

```bash
PLATFORM=linux/arm64 ./scripts/build-and-push.sh
```

ili `linux/amd64`, u zavisnosti od servera.

### Nema podataka posle deploy-a

Najverovatnije je pogrešan `POSTGRES_VOLUME_NAME`. Proveri:

```bash
docker volume ls
docker inspect wol_db --format '{{json .Mounts}}'
```

Podaci nisu izbrisani; aplikacija samo gleda drugi volume.

### `password authentication failed`

`POSTGRES_PASSWORD` u `.env` se ne poklapa sa lozinkom u postojećoj bazi.
Vrati staru lozinku ili je promeni u bazi prema `DEPLOY_UPGRADE.md`.

### PostgreSQL mirror nije pushovan

U `.env` postavi:

```dotenv
POSTGRES_IMAGE=postgres:15-alpine
```

Server tada vuče PostgreSQL sa Docker Hub-a.

---

## 9. Kratak checklist

```text
[ ] docker login registry.softeng.pmf.kg.ac.rs
[ ] ./scripts/build-and-push.sh
[ ] zapisan IMAGE_TAG
[ ] na serveru .env ima REGISTRY + IMAGE_TAG
[ ] POSTGRES_VOLUME_NAME pokazuje na postojeći volume
[ ] POSTGRES_PASSWORD i ENCRYPTION_KEY su stari
[ ] docker compose -f docker-compose.registry.yml pull
[ ] docker compose -f docker-compose.registry.yml up -d
[ ] login, računari, istorija i SSH rade
```
