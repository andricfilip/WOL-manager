# Update Guide — WOL Manager

> **Legacy:** za novu verziju koristi [`docker-compose.yml`](docker-compose.yml) i
> [`DEPLOY_UPGRADE.md`](DEPLOY_UPGRADE.md).

Kako ažurirati aplikaciju na serveru koji već ima pokrenutu verziju.

---

## Brzo ažuriranje (preporučeno)

### 1. Prenesi fajlove na server

Prebaci ceo projekat na server (rsync, SCP, git pull, ili ručno kopiranje):

```bash
# Opcija A — git (ako koristiš repozitorijum)
cd /path/to/WOL-manager
git pull

# Opcija B — rsync sa lokalnog računara
rsync -avz --exclude '.git' --exclude '__pycache__' \
  /lokalna/putanja/WOL-manager/ \
  user@server:/path/to/WOL-manager/
```

### 2. Podigni kontejnere

```bash
cd /path/to/WOL-manager

# Izgradi i pokreni samo backend (baza i frontend ostaju)
docker compose -f docker-compose.prod.yml up -d --build backend

# Ili izgradi i pokreni sve (baza, backend, frontend)
docker compose -f docker-compose.prod.yml up -d --build
```

> **Baza podataka ostaje netaknuta** — `--build` samo rebuild-uje Docker image,
> ne briše podatke. PostgreSQL volume (`pgdata`) se ne dira.

### 3. Proveri da li radi

```bash
docker ps
docker logs computerrunner_backend --tail 50
```

---

## Šta se dešava tokom `--build`?

| Korak | Šta se dešava |
|-------|--------------|
| Image rebuild | Docker kopira nove fajlove (templates, app.py...) u image |
| Container recreate | Stari kontejner se zamenjuje novim |
| Baza podataka | **Ne dira se** — podaci su u Docker volume-u |
| Enkripcion ključ | Ostaje iz `.env` fajla na serveru, ne diraš ga |
| Podešavanja | Ostaju u bazi, jezik/features se ne resetuje |

---

## Redosled koraka za potpuni deploy (prvi put ili major update)

```bash
# 1. Idi u folder projekta
cd /path/to/WOL-manager

# 2. (Opciono) Stavi ispravne env varijable u .env fajl
#    ENCRYPTION_KEY, SECRET_KEY, POSTGRES_* itd.
#    Ako .env već postoji i radi — ne menjaj ga

# 3. Pokreni sve servise
docker compose -f docker-compose.prod.yml up -d --build

# 4. Proveri logove
docker logs computerrunner_backend --tail 100 -f
```

---

## Korisne komande

```bash
# Prikaz statusa svih kontejnera
docker compose -f docker-compose.prod.yml ps

# Restart samo backend-a (bez rebuild-a, ako si samo promenio .env)
docker compose -f docker-compose.prod.yml restart backend

# Pratiti logove u realnom vremenu
docker logs computerrunner_backend -f

# Ući u backend kontejner (za debug)
docker exec -it computerrunner_backend bash

# Prisilni rebuild svih servisa (čisti cache)
docker compose -f docker-compose.prod.yml up -d --build --force-recreate
```

---

## Šta NE treba da radiš

- ❌ Ne briši `pgdata` volume — to je baza podataka
- ❌ Ne menjaj `ENCRYPTION_KEY` u `.env` ako aplikacija već ima SSH lozinke sačuvane — nećeš moći da ih dekriptuješ
- ❌ Ne pokreći `docker compose down -v` — `-v` briše volume-e (podatke)

---

## Ako nešto pođe naopako

```bash
# Vrati na prethodnu verziju fajlova (git)
git checkout HEAD~1

# Pa ponovo build
docker compose -f docker-compose.prod.yml up -d --build backend
```

Ili jednostavno proveri logove za grešku:

```bash
docker logs computerrunner_backend --tail 200
```
