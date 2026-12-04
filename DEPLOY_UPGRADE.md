# WoL Manager — prelazak na novu verziju bez gubljenja podataka

Ovaj dokument opisuje kako da podigneš novu verziju preko **postojeće PostgreSQL baze** i kako da je bezbedno vratiš ako nešto pođe naopako.

> **Najvažnije:** nikada ne pokretati `docker compose down -v` na postojećoj instalaciji. `-v` briše PostgreSQL volume, a time i sve korisnike, računare, grupe, istoriju i podešavanja.
>
> Novi `docker-compose.yml` koristi **external** PostgreSQL volume, pa ga
> `docker compose down -v` neće obrisati. Ipak, `-v` ne treba koristiti.

---

## 1. Šta koristi nova verzija

Nova, čista deployment konfiguracija je:

```text
docker-compose.yml
.env                (praviš iz .env.example)
ssl/                (opciono: cert.pem + key.pem)
```

Stari fajlovi (`docker-compose.angular.yml`, `docker-compose.prod.yml`, `docker-compose.server.yml`, `docker-compose.local.yml`) ostaju samo kao legacy. Za novi deployment koristi **`docker-compose.yml`**.

Novi compose servira **Angular frontend**. Stari `frontend/` (vanilla JS) i Flask template-i ostaju u projektu kao legacy i nisu deo novog stack-a.

> Ako razvijaš na Windows Docker Desktop-u, `network_mode: host` (potreban za WoL) ne radi. Za lokalni Windows razvoj koristi legacy `docker-compose.local.yml`; za pravi WoL deployment koristi Linux server ili Linux VM.

Nova verzija podrazumevano koristi:

- HTTP: `13223`
- HTTPS: `8443` (samo ako postoje sertifikati)
- PostgreSQL: samo lokalno, `127.0.0.1:5432`
- postojeće ime volume-a: `wol-manager_postgres_data` (može se promeniti u `.env`)

---

## 2. Pre svega — napravi backup

### 2.1. Pronađi staru bazu i volume

```bash
docker ps -a --format 'table {{.Names}}\t{{.Image}}\t{{.Status}}'
docker volume ls | grep -i postgres
```

Stara imena kontejnera su najčešće:

| Stari compose | DB kontejner |
|---|---|
| `docker-compose.angular.yml` | `wol_db` |
| `docker-compose.prod.yml` | `computerrunner_db` |
| `docker-compose.server.yml` | `wol_db` |
| `docker-compose.local.yml` | `wol_db_local` |

Volume je najčešće:

```text
wol-manager_postgres_data
```

ali proveri tačno ime:

```bash
docker volume ls
```

### 2.2. Napravi logički backup baze

```bash
mkdir -p backups

docker exec -t <STARI_DB_KONTEJNER> \
  pg_dump -U wol_user -d wol_db -Fc \
  > "backups/wol_before_upgrade_$(date +%F_%H-%M).dump"
```

Provera da je backup napravljen:

```bash
ls -lh backups/
```

Ako stari DB kontejner više ne postoji, pokreni privremeni PostgreSQL
kontejner na starom volume-u, napravi dump, pa ga ukloni:

```bash
docker run -d --name wol-old-db-temp \
  -v <STARI_VOLUME>:/var/lib/postgresql/data \
  postgres:15-alpine

sleep 5

docker exec -t wol-old-db-temp \
  pg_dump -U wol_user -d wol_db -Fc \
  > "backups/wol_before_upgrade_$(date +%F_%H-%M).dump"

docker rm -f wol-old-db-temp
```

### 2.3. Napravi backup celog PostgreSQL volume-a (dodatna sigurnost)

```bash
docker run --rm \
  -v <STARI_VOLUME>:/from \
  -v "$PWD/backups":/to \
  alpine \
  sh -c 'cd /from && tar czf /to/postgres_volume_backup.tar.gz .'
```

### 2.4. Sačuvaj stare tajne

Ovo je kritično za SSH lozinke:

```bash
docker inspect <STARI_BACKEND_KONTEJNER> \
  --format '{{range .Config.Env}}{{println .}}{{end}}' \
  | grep -E 'SECRET_KEY|ENCRYPTION_KEY'
```

I za bazu:

```bash
docker inspect <STARI_DB_KONTEJNER> \
  --format '{{range .Config.Env}}{{println .}}{{end}}' \
  | grep -E 'POSTGRES_'
```

Sačuvaj i stare compose fajlove:

```bash
cp docker-compose*.yml backups/ 2>/dev/null || true
cp .env .env.backup 2>/dev/null || true
```

> Ako si dosad koristio SQLite van Dockera (`DATABASE_URL=sqlite:///...`),
> podaci su u fajlu `backend/instance/wol.db`. Novi Docker stack koristi
> PostgreSQL, pa je u tom slučaju potreban poseban import. Javi ako je to
> tvoj slučaj.

### 2.5. Šta sme da se promeni, a šta ne

| Vrednost | Šta se dešava ako je promeniš |
|---|---|
| `POSTGRES_PASSWORD` | Backend ne može da se poveže na postojeću bazu. Mora ostati ista ili se lozinka mora promeniti u samoj bazi. |
| `ENCRYPTION_KEY` | SSH lozinke u bazi se ne mogu dekriptovati. Korisnici, računari i istorija ostaju, ali SSH lozinke moraju ponovo da se unesu. |
| `SECRET_KEY` | Samo će svi korisnici biti odjavljeni. Podaci ostaju. |
| `POSTGRES_VOLUME_NAME` | Ako je pogrešan, aplikacija će videti praznu bazu. Mora da pokazuje na stari volume ako želiš da zadržiš podatke. |

---

## 3. Najbrži put: reusing postojećeg volume-a

Ovo je preporučeni put ako stari volume postoji i ako mu znaš ime.

### 3.1. Napravi novi `.env`

```bash
cp .env.example .env
nano .env
```

Popuni:

```dotenv
SECRET_KEY=<novi nasumični ključ>
ENCRYPTION_KEY=<STARI ENCRYPTION_KEY>
POSTGRES_PASSWORD=<STARA POSTGRES lozinka>
POSTGRES_VOLUME_NAME=<STARI VOLUME>
HTTP_PORT=13223
HTTPS_PORT=8443
SESSION_COOKIE_SECURE=false
```

Generisanje novog `SECRET_KEY`:

```bash
python3 -c "import secrets; print(secrets.token_hex(32))"
```

Generisanje novog `ENCRYPTION_KEY` (samo za potpuno novu instalaciju):

```bash
python3 -c "from cryptography.fernet import Fernet; print(Fernet.generate_key().decode())"
```

### 3.2. Zaustavi stari stack — bez `-v`

Primer ako si koristio Angular compose:

```bash
docker compose -f docker-compose.angular.yml down
```

Ili:

```bash
docker compose -f docker-compose.prod.yml down
docker compose -f docker-compose.server.yml down
```

Ponavljam: **ne dodavati `-v`**.

### 3.3. Proveri konfiguraciju

```bash
docker compose config
```

Proveri da se u ispisu vidi tačan `POSTGRES_VOLUME_NAME` i da `DATABASE_URL` ima staru lozinku.

### 3.4. Podigni novu verziju

Za potpuno novu instalaciju prvo napravi volume:

```bash
docker volume create wol-manager_postgres_data
```

Za upgrade preskoči ovaj korak — stari volume već postoji.

```bash
docker compose up -d --build
docker compose ps
docker compose logs -f backend
```

Ako backend prijavi da je baza spremna i healthcheck je zelen, otvori:

```text
http://IP_SERVERA:13223
```

Prijavi se postojećim nalogom. Podaci bi trebalo da budu tu.

---

## 4. Sigurniji put: nova baza + restore dump-a

Koristi ovo ako ne želiš da diraš stari volume ili ako želiš čistu bazu sa starim podacima.

### 4.1. Podigni samo PostgreSQL sa novim volume-om

U `.env` postavi novo ime volume-a, na primer:

```dotenv
POSTGRES_VOLUME_NAME=wol-manager_postgres_data_new
```

Napravi novi external volume i podigni samo PostgreSQL:

```bash
docker volume create wol-manager_postgres_data_new
docker compose up -d postgres
```

### 4.2. Restore dump-a

Za `pg_dump -Fc` format:

```bash
docker exec -i wol_db \
  pg_restore -U wol_user -d wol_db \
  --clean --if-exists --no-owner --no-privileges \
  < backups/wol_before_upgrade_....dump
```

Ako imaš običan `.sql` fajl:

```bash
docker exec -i wol_db \
  psql -U wol_user -d wol_db \
  < backups/wol_before_upgrade_....sql
```

### 4.3. Podigni ostatak aplikacije

```bash
docker compose up -d
```

### 4.4. Alternativa: restore celog volume-a

Ako si napravio tar backup volume-a:

```bash
docker volume create wol-manager_postgres_data_new

docker run --rm \
  -v wol-manager_postgres_data_new:/to \
  -v "$PWD/backups":/from \
  alpine \
  sh -c 'cd /to && tar xzf /from/postgres_volume_backup.tar.gz'
```

Zatim u `.env` postavi:

```dotenv
POSTGRES_VOLUME_NAME=wol-manager_postgres_data_new
```

i pokreni:

```bash
docker compose up -d
```

---

## 5. HTTPS — opciono

Aplikacija **radi bez HTTPS-a**. Ako nemaš SSL, preskoči ovaj deo i ostavi:

```dotenv
SESSION_COOKIE_SECURE=false
```

### 5.1. Uključivanje HTTPS-a

Stavi sertifikate ovde:

```text
ssl/cert.pem
ssl/key.pem
```

Ako si ranije koristio `frontend/ssl/`, možeš ih prekopirati:

```bash
cp frontend/ssl/cert.pem ssl/cert.pem
cp frontend/ssl/key.pem ssl/key.pem
```

Zatim u `.env`:

```dotenv
HTTPS_PORT=8443
SESSION_COOKIE_SECURE=true
```

Restartuj backend (zbog `SESSION_COOKIE_SECURE`) i frontend (zbog sertifikata):

```bash
docker compose up -d --force-recreate backend angular-frontend
```

Otvori:

```text
https://IP_SERVERA:8443
```

HTTP će automatski preusmeriti na HTTPS.

### 5.2. Ako koristiš port 443

U `.env`:

```dotenv
HTTP_PORT=80
HTTPS_PORT=443
```

i restart:

```bash
docker compose up -d --force-recreate backend angular-frontend
```

### 5.3. Self-signed sertifikat za lokalno testiranje

```bash
openssl req -x509 -nodes -days 3650 \
  -newkey rsa:2048 \
  -keyout ssl/key.pem \
  -out ssl/cert.pem \
  -subj "/CN=wol-manager.local"
```

Browser će prikazati upozorenje. Neki password manageri neće popunjavati kredencijale na sajtu sa nepoverljivim sertifikatom. Za ozbiljno korišćenje koristi Let's Encrypt ili interni CA.

### 5.4. Ako je HTTPS na spoljnom reverse proxy-ju

Ako Caddy/Traefik/Nginx radi TLS ispred ove aplikacije, možeš ostaviti ovaj stack na HTTP-u, ali u `.env` postavi:

```dotenv
SESSION_COOKIE_SECURE=true
```

jer browser vidi HTTPS, bez obzira što nginx do backend-a ide HTTP-om.

> Ako je `SESSION_COOKIE_SECURE=true`, a aplikaciji pristupaš preko običnog HTTP-a, browser neće slati session kolačić i login će izgledati kao da ne radi.

---

## 6. Promena vrednosti u `.env` bez gubljenja podataka

Podaci (korisnici, računari, grupe, istorija, SSH podešavanja) žive u
PostgreSQL volume-u. Menjanje `.env` samo po sebi ne briše bazu.

**Pre svake promene napravi backup:**

```bash
docker exec -t wol_db \
  pg_dump -U wol_user -d wol_db -Fc \
  > "backups/wol_before_change_$(date +%F_%H-%M).dump"
```

Posle promene `.env` koristi:

```bash
docker compose up -d --force-recreate backend angular-frontend
```

Nikada ne koristi `docker compose down -v`.

### 6.1. Šta možeš bezbedno da promeniš

| Vrednost | Efekat |
|---|---|
| `SECRET_KEY` | Svi korisnici se odjavljuju. Podaci ostaju. |
| `SESSION_LIFETIME_DAYS` | Menja trajanje prijave. Podaci ostaju. |
| `HTTP_PORT`, `HTTPS_PORT`, `DB_PORT` | Menja portove. Podaci ostaju. |
| `SESSION_COOKIE_SECURE` | Mora biti `false` za HTTP, `true` za HTTPS. |
| `COMPANY_NAME`, `APP_NAME`, `APP_DESCRIPTION`, `LOGO_URL`, `PRIMARY_COLOR`, `FOOTER_TEXT` | Branding; podaci ostaju. |
| `POSTGRES_PASSWORD` | Može, ali se lozinka mora promeniti i u samoj bazi. |
| `ENCRYPTION_KEY` | Može, ali samo kroz rekey skriptu ispod. |
| `POSTGRES_VOLUME_NAME` | Menja koji volume se koristi. Ovde pazi da ne pokažeš na prazan volume. |
| `POSTGRES_DB`, `POSTGRES_USER` | Ne menjati na postojećoj bazi bez posebne DB migracije. |

### 6.2. Promena `SECRET_KEY`

```bash
python3 -c "import secrets; print(secrets.token_hex(32))"
```

Novu vrednost upiši u `.env` kao `SECRET_KEY=...`, pa:

```bash
docker compose up -d --force-recreate backend
```

Korisnici će morati ponovo da se prijave. Računari, nalozi i istorija ostaju.

### 6.3. Promena `POSTGRES_PASSWORD`

Prvo promeni lozinku u bazi, pa onda u `.env`:

```bash
docker exec -it wol_db \
  psql -U wol_user -d wol_db \
  -c "ALTER USER wol_user WITH PASSWORD 'NOVA_LOZINKA';"
```

Zatim u `.env`:

```dotenv
POSTGRES_PASSWORD=NOVA_LOZINKA
```

i restart:

```bash
docker compose up -d --force-recreate backend
```

Ako lozinka sadrži `@`, `:`, `/` ili `#`, izbegni ih ili ih URL-encode-uj,
jer se lozinka ugrađuje u `DATABASE_URL`.

### 6.4. Promena `ENCRYPTION_KEY` bez gubljenja SSH lozinki

Obična promena `ENCRYPTION_KEY` učiniće postojeće SSH lozinke nedekriptivnim.
Za bezbednu rotaciju koristi skriptu `backend/rekey_encryption.py`.

**1. Backup baze:**

```bash
docker exec -t wol_db \
  pg_dump -U wol_user -d wol_db -Fc \
  > "backups/wol_before_rekey_$(date +%F_%H-%M).dump"
```

**2. Sačuvaj staru i generiši novu šifru:**

```bash
OLD_KEY=$(grep '^ENCRYPTION_KEY=' .env | cut -d= -f2-)
NEW_KEY=$(python3 -c "from cryptography.fernet import Fernet; print(Fernet.generate_key().decode())")

echo "OLD: $OLD_KEY"
echo "NEW: $NEW_KEY"
```

**3. Pokreni rekey unutar backend kontejnera:**

Ako backend trenutno nije pokrenut, prvo ga podigni sa **starim** ključem
(`docker compose up -d backend`), pa onda pokreni skriptu.

```bash
docker exec -it \
  -e OLD_ENCRYPTION_KEY="$OLD_KEY" \
  -e NEW_ENCRYPTION_KEY="$NEW_KEY" \
  wol_backend python rekey_encryption.py
```

Skripta prvo proverava da sve stare lozinke mogu da se dekriptuju. Ako nešto
ne može, **ne menja ništa**. Ako je sve u redu, traži da otkucaš `YES`.

**4. Odmah posle uspešnog rekey-a upiši novu šifru u `.env`:**

```dotenv
ENCRYPTION_KEY=<NEW_KEY>
```

**5. Restartuj backend:**

```bash
docker compose up -d --force-recreate backend
```

**6. Proveri SSH shutdown na jednom računaru.** Ako radi, sve SSH lozinke su
uspešno prebačene na novi ključ.

> `ENCRYPTION_SALT` mora ostati isti. Ako se promeni i salt, stare lozinke se
> više ne mogu dekriptovati.

### 6.5. Promena `POSTGRES_VOLUME_NAME`

Ova vrednost određuje **odakle** se čitaju podaci.

- Da zadržiš postojeće podatke: upiši tačno ime starog volume-a.
- Da pređeš na novi volume: prvo napravi novi volume, restore-uj dump, pa tek
  onda promeni ime u `.env`.
- Ako upišeš pogrešno ime, dobićeš praznu bazu — podaci nisu izgubljeni, samo
  aplikacija gleda drugi volume.

Provera:

```bash
docker volume ls
docker inspect wol_db --format '{{json .Mounts}}'
```

### 6.6. Promena portova

U `.env` promeni, na primer:

```dotenv
HTTP_PORT=8080
HTTPS_PORT=8443
```

pa:

```bash
docker compose up -d --force-recreate angular-frontend backend
```

Ako menjaš `DB_PORT`, backend ga takođe koristi kroz `DATABASE_URL`; proveri
da novi port nije zauzet.

### 6.7. Promena HTTPS-a

Detalji su u sekciji 5. Ukratko:

- bez sertifikata: `SESSION_COOKIE_SECURE=false`
- sa sertifikatima: `SESSION_COOKIE_SECURE=true`
- posle promene: `docker compose up -d --force-recreate backend angular-frontend`

### 6.8. Provera posle svake promene

- [ ] login radi
- [ ] korisnici su tu
- [ ] računari i grupe su tu
- [ ] istorija je tu
- [ ] SSH shutdown radi
- [ ] ako je HTTPS uključen, `https://` radi

## 7. Provera posle deploy-a

Proveri redom:

- [ ] login postojećim nalogom radi
- [ ] korisnici su tu
- [ ] računari i grupe su tu
- [ ] istorija (WoL/Shutdown/Audit) je tu
- [ ] SSH shutdown radi (znači `ENCRYPTION_KEY` je ispravan)
- [ ] admin podešavanja su tu
- [ ] posle zatvaranja i ponovnog otvaranja browsera korisnik ostaje prijavljen
- [ ] ako je HTTPS uključen, `https://` radi i HTTP preusmerava na HTTPS

Korisne komande:

```bash
docker compose ps
docker compose logs -f backend
docker compose logs -f angular-frontend
docker inspect wol_db --format '{{json .Mounts}}'
```

---

## 8. Rollback

Ako nova verzija ne radi:

```bash
docker compose down
```

Zatim podigni stari stack:

```bash
docker compose -f docker-compose.angular.yml up -d
```

Ako stari volume nije diran, podaci su i dalje tu.

Ako si koristio novi volume i restore, stari volume je ostao netaknut. Možeš da se vratiš na njega tako što u `.env` vratiš staro ime volume-a.

---

## 9. Česti problemi

### `password authentication failed for user "wol_user"`

`POSTGRES_PASSWORD` u `.env` se ne poklapa sa lozinkom postojeće baze.

Rešenja:

1. U `.env` vrati staru lozinku (najbolje), ili
2. Promeni lozinku u bazi:

```bash
docker exec -it wol_db \
  psql -U wol_user -d wol_db \
  -c "ALTER USER wol_user WITH PASSWORD 'NOVA_LOZINKA';"
```

pa istu vrednost stavi u `.env` i restartuj backend.

### Aplikacija je prazna — nema korisnika i računara

Najverovatnije je `POSTGRES_VOLUME_NAME` pogrešan i Docker je napravio novi prazan volume.

Proveri:

```bash
docker volume ls
docker inspect wol_db --format '{{json .Mounts}}'
```

Zaustavi stack, ispravi `POSTGRES_VOLUME_NAME`, pa ponovo pokreni.

### Login ne radi / odmah izbacuje

Ako je `SESSION_COOKIE_SECURE=true`, a pristupaš preko `http://`, cookie se ne šalje.

Za HTTP postavi:

```dotenv
SESSION_COOKIE_SECURE=false
```

i restartuj backend/frontend.

### SSH shutdown ne radi posle migracije

Promenjen je `ENCRYPTION_KEY`. Vrati stari ključ iz backup-a. Ako je izgubljen, SSH lozinke se moraju ponovo uneti kroz Admin panel; ostali podaci su u redu.

### `port is already in use`

Stari kontejneri ili druga aplikacija drže port.

```bash
docker ps
```

Zaustavi stari stack ili promeni `HTTP_PORT` / `HTTPS_PORT` u `.env`.

### `502 Bad Gateway`

Backend nije zdrav ili ne može da se poveže na bazu:

```bash
docker compose logs backend
docker compose logs postgres
```

---

## 10. Git higijena (preporučeno)

Novi `.gitignore` sprečava da se ubuduće commit-uju tajne. U ovom radnom stablu je već urađen i `git rm --cached` za:

- `.env`
- `backend/__pycache__/`
- `frontend/ssl/cert.pem`
- `frontend/ssl/key.pem`

To znači da su ti fajlovi uklonjeni iz Git index-a, ali **nisu obrisani sa diska**. Proveri sa:

```bash
git status
```

Ako negde drugde radiš istu stvar ručno, koristi iste `git rm --cached` komande.

Za CRLF haos preporučujem da se doda `.gitattributes` i uradi renormalizacija na posebnoj grani:

```bash
git add --renormalize .
```

Ne radi ovo na glavnoj grani bez backup-a.

---

## 11. Kratak checklist

```text
[ ] docker ps -a i docker volume ls — pronađena stara baza
[ ] pg_dump backup napravljen
[ ] ENCRYPTION_KEY sačuvan
[ ] POSTGRES_PASSWORD sačuvan
[ ] POSTGRES_VOLUME_NAME tačan
[ ] stari stack ugašen bez -v
[ ] novi .env napravljen
[ ] external volume postoji (stari ili novi)
[ ] docker compose config proveren
[ ] docker compose up -d --build
[ ] login i podaci provereni
[ ] HTTPS opciono uključen
```
