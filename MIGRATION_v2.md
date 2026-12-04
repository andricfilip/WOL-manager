# 🔄 Migracija na Verziju 2.0 - Role System & SSH Preferences

**Datum:** 25. Februar 2026  
**Kritična migracija:** DA - dodaje nove tabele i kolone

---

## 📝 Pregled izmena

Ova verzija dodaje:

1. **Role-based permissions** - Svaki korisnik može imati različitu ulogu za svaki računar:
   - **Viewer** - samo pregled (zelena ikona oka)
   - **Operator** - pregled + WOL + shutdown + terminal (plava play ikona)
   - **Owner** - sve + izmena računara (zlatna kruna)

2. **Per-computer SSH preferences** - Svaki korisnik može podesiti SSH auto-login za svaki računar posebno (nova stranica "Podešavanja računara")

3. **Live updates** - Socket.IO notifikacije kada admin promeni role ili SSH settings

4. **UI improvements**:
   - Centered toast notifikacije sa auto-dismiss
   - Full-width layout (nema više max-width)
   - Multi-column group display na wide ekranima
   - Mobile overflow fixes

---

## ⚠️ PRE NEGO ŠTO POČNEŠ

### 1. Backup baze (OBAVEZNO!)

```bash
# Na serveru
docker compose -f docker-compose.prod.yml exec -T db pg_dump -U computer_runner computer_runner > wol_backup_$(date +%Y%m%d_%H%M%S).sql

# Proveri da li je backup uspeo
ls -lh wol_backup_*.sql
```

### 2. Proveri verziju koja trenutno radi

```bash
docker compose -f docker-compose.prod.yml logs backend | grep "Running on"
```

### 3. Proveri disk space

```bash
df -h
docker system df
```

---

## 🚀 Korak-po-korak Deployment

### Korak 1: Pull novi kod

```bash
cd /putanja/do/WOL-manager  # Tvoj folder sa projektom
git pull origin main
```

**Očekivani output:**
```
remote: Enumerating objects: ...
Updating abc123..645c915
Fast-forward
 24 files changed, 2663 insertions(+), 207 deletions(-)
 create mode 100644 backend/migrate_created_by.py
 create mode 100644 backend/migrate_remove_ssh_terminal_setting.py
 create mode 100644 backend/migrate_ssh_auto_login.py
 create mode 100644 backend/migrate_user_computer_preferences.py
 create mode 100644 backend/migrate_user_computer_roles.py
 create mode 100644 backend/templates/computer_preferences.html
```

---

### Korak 2: Zaustavi trenutne kontejnere

```bash
docker compose -f docker-compose.prod.yml down
```

**Očekivani output:**
```
[+] Running 3/3
 ✔ Container computer-runner-frontend  Removed
 ✔ Container computer-runner-backend   Removed
 ✔ Container computer-runner-db        Removed
```

**⚠️ NE BRINI:** Podaci ostaju u Docker volume-ima!

---

### Korak 3: Rebuild i pokreni sa novim kodom

```bash
docker compose -f docker-compose.prod.yml up -d --build
```

**Očekivani output:**
```
[+] Building 45.2s (18/18) FINISHED
[+] Running 3/3
 ✔ Container computer-runner-db        Started
 ✔ Container computer-runner-backend   Started
 ✔ Container computer-runner-frontend  Started
```

---

### Korak 4: Sačekaj da se backend pokrene

```bash
# Prati logove dok se ne pojavi "Running on http://0.0.0.0:5000"
docker compose -f docker-compose.prod.yml logs -f backend
```

Sačekaj da vidiš:
```
computer-runner-backend  | INFO - * Running on http://0.0.0.0:5000
computer-runner-backend  | WARNING - * Debugger is active!
```

Pritisni **Ctrl+C** da stopiš praćenje logova.

---

### Korak 5: Pokreni migracije (REDOSLED JE KRITIČAN!)

**⚠️ VAŽNO:** Pokreni ove komande **JEDNU PO JEDNU**, u ovom redosledu!

#### 5.1 Kreiraj preferences tabelu

```bash
docker compose -f docker-compose.prod.yml exec backend python migrate_user_computer_preferences.py
```

**Očekivani output:**
```
Creating user_computer_preferences table...
✅ Migration complete!
```

#### 5.2 Dodaj role kolonu

```bash
docker compose -f docker-compose.prod.yml exec backend python migrate_user_computer_roles.py
```

**Očekivani output:**
```
Adding role column to user_computer_preferences...
Setting default role 'operator' for existing records...
✅ Migration complete! X records updated.
```

#### 5.3 Dodaj SSH auto-login kolonu

```bash
docker compose -f docker-compose.prod.yml exec backend python migrate_ssh_auto_login.py
```

**Očekivani output:**
```
Adding ssh_auto_login column to computers table...
Setting ssh_auto_login=True for computers with SSH config...
✅ Migration complete! X computers updated.
```

#### 5.4 Dodaj created_by_id kolonu

```bash
docker compose -f docker-compose.prod.yml exec backend python migrate_created_by.py
```

**Očekivani output:**
```
Adding created_by_id column to computers table...
Setting created_by_id from assigned users...
✅ Migration complete! X computers updated.
```

#### 5.5 Očisti stare kolone

```bash
docker compose -f docker-compose.prod.yml exec backend python migrate_remove_ssh_terminal_setting.py
```

**Očekivani output:**
```
Removing deprecated ssh_terminal_preference column...
✅ Migration complete!
```

---

### Korak 6: Verifikacija

#### 6.1 Proveri da li backend radi

```bash
docker compose -f docker-compose.prod.yml ps
```

Svi kontejneri treba da budu **Up**:
```
NAME                        STATUS       PORTS
computer-runner-backend     Up           0.0.0.0:5000->5000/tcp
computer-runner-db          Up           5432/tcp
computer-runner-frontend    Up           0.0.0.0:13223->80/tcp
```

#### 6.2 Proveri logove za greške

```bash
docker compose -f docker-compose.prod.yml logs backend | tail -50
```

NE sme biti:
- ❌ `ERROR`
- ❌ `CRITICAL`
- ❌ `psycopg2.errors`

#### 6.3 Testiraj aplikaciju

1. Otvori browser: `http://tvoj-server-ip:13223`
2. Login sa admin/admin123
3. Proveri:
   - ✅ Dashboard se učitava
   - ✅ Svi računari su tu
   - ✅ Sve dodele su tu
   - ✅ Statistika radi
   - ✅ Nova stranica "Podešavanja računara" je dostupna u meniju

---

## 🎉 Gotovo!

Tvoj sistem je uspešno migriran na verziju 2.0!

### 🆕 Nove funkcionalnosti koje možeš odmah koristiti:

1. **Admin -> Edit Computer** - Svakom korisniku možeš dodeliti ulogu (viewer/operator/owner)
2. **Podešavanja računara** (meni) - Korisnici mogu uključiti/isključiti SSH auto-login za svaki računar
3. **Live updates** - Ako admin promeni role ili SSH, korisnik dobija notifikaciju bez refresh-a

---

## 🔥 Troubleshooting

### Problem: Migracija kaže da kolona već postoji

```
ERROR: column "role" already exists
```

**Rešenje:** Migracija je već pokrenuta - preskoči je i idi na sledeću.

---

### Problem: Backend ne startuje nakon migracije

```bash
# 1. Proveri logove
docker compose -f docker-compose.prod.yml logs backend

# 2. Restart backend-a
docker compose -f docker-compose.prod.yml restart backend

# 3. Ako i dalje ne radi, restore backup
docker exec -i computer-runner-db psql -U computer_runner computer_runner < wol_backup_20260225_123456.sql
docker compose -f docker-compose.prod.yml restart backend
```

---

### Problem: Podaci nestali / računari prazni

**NE PANIKUJ!** Podaci su u bazi:

```bash
# Proveri bazu direktno
docker compose -f docker-compose.prod.yml exec db psql -U computer_runner computer_runner

# U psql konzoli:
SELECT COUNT(*) FROM computers;
SELECT COUNT(*) FROM users;
\q
```

Ako podaci postoje u bazi ali ne vidiš na frontendu:
```bash
# Restart svih kontejnera
docker compose -f docker-compose.prod.yml restart
```

---

### Problem: "Pristup odbijen" nakon update-a

Stare sesije su nevažeće nakon update-a:

1. Logout
2. Obriši cookies u browseru (F12 -> Application -> Cookies -> Delete All)
3. Login ponovo

---

## 📞 Podrška

Ako nešto krene naopako i ne možeš da rešiš:

1. **Pošalji backup** sa početka (ništa nije izgubljeno!)
2. **Pošalji logove:**
   ```bash
   docker compose -f docker-compose.prod.yml logs > logs_full.txt
   ```
3. **Restore stanje:** 
   ```bash
   docker compose -f docker-compose.prod.yml down
docker compose -f docker-compose.prod.yml up -d db  # samo baza
sleep 3
docker compose -f docker-compose.prod.yml exec -T db psql -U computer_runner computer_runner < wol_backup_*.sql
   ```

---

**© 2026 Filip Andrić - Sva prava zadržana**
