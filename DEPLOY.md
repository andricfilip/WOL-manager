# 🚀 WOL Manager - Deployment Uputstvo

> **Legacy:** za novu verziju koristi [`docker-compose.yml`](docker-compose.yml) i
> [`DEPLOY_UPGRADE.md`](DEPLOY_UPGRADE.md).

**Autor:** Filip Andrić  
**Copyright:** © 2026 Filip Andrić. All rights reserved.  
**Verzija:** 1.0.0  
**Licenca:** Proprietary

---

## ⚡ Quick Start (ako već znaš šta radiš)

```bash
# 1. Proveri da li je IP tačan u docker-compose.prod.yml
hostname -I

# 2. Deploy
docker compose -f docker-compose.prod.yml up -d

# 3. Ako je ažuriranje postojećeg sistema, pokreni migraciju
docker compose -f docker-compose.prod.yml exec backend python migrate_db.py

# 4. Login
# http://tvoj-server-ip:13223
# admin / admin123
```

---

## 🔄 Ažuriranje Postojećeg Sistema (Critical Update!)

**⚠️ MAJOR UPDATE - ova verzija dodaje nove tabele i kolone!**

### 📋 Šta je novo:
- ✅ Role-based permissions (viewer/operator/owner)
- ✅ Per-computer SSH auto-login preferences
- ✅ Live Socket.IO role/SSH updates
- ✅ Computer preferences page
- ✅ Full-width responsive layout
- ✅ Centered toast notifications
- ✅ UTF-8 encoding fixes

### 🚀 Deployment Steps (Production)

```bash
# 1. Backup baze (OBAVEZNO!)
docker compose -f docker-compose.prod.yml exec -T db pg_dump -U computer_runner computer_runner > backup_$(date +%Y%m%d_%H%M%S).sql

# 2. Pull novi kod
git pull

# 3. Zaustavi kontejnere
docker compose -f docker-compose.prod.yml down

# 4. Rebuild kontejnere sa novim kodom
docker compose -f docker-compose.prod.yml up -d --build

# 5. Sačekaj 5 sekundi da se backend pokrene
sleep 5

# 6. Pokreni migracije (REDOSLED JE VAŽAN!)
docker compose -f docker-compose.prod.yml exec backend python migrate_user_computer_preferences.py
docker compose -f docker-compose.prod.yml exec backend python migrate_user_computer_roles.py
docker compose -f docker-compose.prod.yml exec backend python migrate_ssh_auto_login.py
docker compose -f docker-compose.prod.yml exec backend python migrate_created_by.py
docker compose -f docker-compose.prod.yml exec backend python migrate_remove_ssh_terminal_setting.py

# 7. Proveri da li je sve OK
docker compose -f docker-compose.prod.yml logs -f backend
```

### 📝 Šta svaka migracija radi:

1. **migrate_user_computer_preferences.py** - Kreira tabelu za SSH preferences
2. **migrate_user_computer_roles.py** - Dodaje role kolonu (viewer/operator/owner)
3. **migrate_ssh_auto_login.py** - Dodaje ssh_auto_login global toggle
4. **migrate_created_by.py** - Dodaje created_by_id za owner tracking
5. **migrate_remove_ssh_terminal_setting.py** - Čisti stari ssh_terminal_preference

### ✅ Podaci koji se ČUVAJU:
- ✅ Svi korisnici
- ✅ Svi računari
- ✅ Computer assignments (user-computer dodele)
- ✅ SSH credentials (host, username, password)
- ✅ WOL history
- ✅ Shutdown history
- ✅ Audit logs

### 🔄 Šta se automatski dodaje:
- Default role za postojeće dodele: **operator**
- SSH auto-login za postojeće SSH konfiguracije: **true**
- Owner (created_by_id) se postavlja na prvog assigned user-a

### 🔥 Ako nešto pukne:

```bash
# Restore backup
docker compose -f docker-compose.prod.yml exec -T db psql -U computer_runner computer_runner < backup_tvoj_fajl.sql

# Restart kontejnera
docker compose -f docker-compose.prod.yml restart backend
```

**⚠️ VAŽNO:** Backupuj bazu pre migracije! Docker volumes čuvaju podatke automatski, ali backup je OBAVEZAN pre major update-a!

---

## 📦 Struktura Projekta

```
computer-runner/
├── docker-compose.dev.yml   # Development (sa volume mounting)
├── docker-compose.prod.yml  # Production (SVE HARDCODED - bez .env fajla!)
├── backend/                 # Flask API
│   ├── migrate_db.py       # Skripta za migraciju baze
├── frontend/                # Nginx + Static files
├── README.md               # Kratak pregled
└── DEPLOY.md               # Ovo uputstvo
```

⚠️ **VAŽNO:** Production **NE KORISTI .env fajlove!** Sve vrednosti su hardcoded u `docker-compose.prod.yml`

---

## 🏁 Development Deploy

Za razvoj sa live reload-om (promene u kodu se automatski primenjuju):

```bash
docker compose -f docker-compose.dev.yml up -d
```

**Pristup:** http://localhost:13223

---

## 🚀 Production Deploy

Production **NE KORISTI .env fajlove** - sve vrednosti su u `docker-compose.prod.yml`!

```bash
docker compose -f docker-compose.prod.yml up -d
```

**Pristup:** http://SERVER_IP:13223

### 🔍 Šta se dešava pri prvom pokretanju:

1. ✅ PostgreSQL kontejner podiže bazu
2. ✅ Backend čeka da baza bude spremna
3. ✅ Backend kreira tabele automatski
4. ✅ **Admin nalog se automatski kreira** (`admin` / `admin123`)
5. ✅ Frontend Nginx servira aplikaciju

---

## 👤 Admin Nalog

Pri **prvom pokretanju**, admin nalog se **automatski kreira**:

```
Username: admin
Password: admin123
```

⚠️ **OBAVEZNO promeni lozinku nakon prve prijave!**

---

## 💻 Dodavanje Računara

### Osnovne informacije:
- **Naziv** - Ime računara
- **MAC adresa** - Za Wake-on-LAN (format: `AA:BB:CC:DD:EE:FF`)
- **IP adresa** - Za status proveru (opciono)
- **OS Type** - 🪟 Windows ili 🐧 Linux (može se ostaviti na Default)

### 🔍 Automatska Detekcija OS-a

Sistem **automatski detektuje** operativni sistem kada je računar **online**:
- **Windows detekcija:** Proverava RDP (3389), SMB (445), NetBIOS (139), RPC (135) portove
- **Linux detekcija:** Proverava SSH (22) port
- **Prikazuje OS ikonu** samo kada je računar upaljen i detektovan

💡 **Napomena:** OS tip koji podesiš u formi je samo default vrednost. Sistem će automatski ažurirati OS tip kada bude skenirao upaljen računar.

### SSH za remote shutdown (opciono):
Ako želiš da gasiš računar na daljinu, podesi SSH:
- **SSH Host** - IP adresa računara
- **SSH Port** - Default `22`
- **SSH Username** - Korisničko ime
- **SSH Password** - Lozinka (čuva se enkriptovano)

📖 **Detaljno SSH setup:** Pogledaj [SSH Shutdown - Podešavanje](#-ssh-shutdown---podešavanje-računara) ispod

---

## 🔧 Konfiguracija Production

### ⚠️ NE TREBA TI .env FAJL!

Sve je već konfigurisano u `docker-compose.prod.yml` - sve vrednosti su **hardcoded**.

### Šta treba da proveriš/izmeniš u docker-compose.prod.yml:

#### 1. BACKEND_HOST (Server IP adresa)

```bash
# Proveri IP
hostname -I | awk '{print $1}'
```

Otvori `docker-compose.prod.yml` i **proveri** liniju (~red 55):

```yaml
- BACKEND_HOST=192.168.5.191  # ← Zameni ako tvoj IP nije ovaj
```

#### 2. DATABASE PASSWORD (preporučeno)

```yaml
POSTGRES_PASSWORD: wol_password  # ← Promeni ovu lozinku!
```

I takođe ažuriraj u backend sekciji (2 mesta):

```yaml
- DATABASE_URL=postgresql://wol_user:wol_password@...  # ← Ista lozinka
```

#### 3. SECRET_KEY i ENCRYPTION_KEY (opciono)

**VAŽNO:** Trenutni ključevi su već generisani i funkcionišu.  
Ako ih promeniš, **moraćeš da resetuješ bazu** (izgubićeš sesije i SSH passworde).

```bash
# Generiši nove (ako baš želiš)
python3 -c "import secrets; print(secrets.token_hex(32))"
python3 -c "from cryptography.fernet import Fernet; print(Fernet.generate_key().decode())"
```

Zameni u `docker-compose.prod.yml`:

```yaml
- SECRET_KEY=01c47804cceab947ec58a3c72916a940539e69f517f56b645e000901dc1e8976
- ENCRYPTION_KEY=k2Q2YOZbhJXtrVC6ORd4a-1VeuRvFoltUSgcMiHzrmE=
```

---

## 🔄 Upgrade Postojeće Instalacije

### 1. Zaustavi staru verziju

```bash
docker compose down
```

### 2. Backup baze podataka

```bash
docker exec computerrunner_db pg_dump -U wol_user wol_db > backup_$(date +%Y%m%d_%H%M%S).sql
```

### 3. Pull nove izmene

```bash
git pull origin main  # ili kopiraj nove fajlove
```

### 4. Rebuild i pokreni

```bash
docker compose -f docker-compose.prod.yml up -d --build --force-recreate
```

---

## 🩺 Troubleshooting

### Problem: 504 Gateway Timeout

**Uzrok:** Frontend ne može da se poveže na backend.

**Rešenje:**
```bash
# 1. Proveri IP adresu
hostname -I

# 2. Ažuriraj BACKEND_HOST u docker-compose.prod.yml
# 3. Recreate frontend container
docker compose -f docker-compose.prod.yml up -d --force-recreate frontend
```

### Problem: Login ne radi (Pogrešno korisničko ime ili lozinka)

**Rešenje:**
```bash
# Proveri admin kredencijale
docker exec computerrunner_backend python -c "from models import User, db; from app import app; app.app_context().push(); admin = User.query.filter_by(username='admin').first(); print('Admin postoji:', admin is not None)"
```

### Problem: Containers ne startuju

**Rešenje:**
```bash
# Proveri logove
docker compose -f docker-compose.prod.yml logs backend
docker compose -f docker-compose.prod.yml logs frontend
docker compose -f docker-compose.prod.yml logs postgres
```

---

## 📊 Korisne Komande

### Logovi
```bash
# Svi servisi
docker compose -f docker-compose.prod.yml logs -f

# Samo backend
docker compose -f docker-compose.prod.yml logs -f backend

# Poslednih 50 linija
docker compose -f docker-compose.prod.yml logs --tail=50 backend
```

### Status
```bash
docker compose -f docker-compose.prod.yml ps
```

### Restart
```bash
# Restart svih servisa
docker compose -f docker-compose.prod.yml restart

# Restart samo backend-a
docker compose -f docker-compose.prod.yml restart backend
```

### Zaustavljanje
```bash
# Zaustavi sve servise
docker compose -f docker-compose.prod.yml down

# Zaustavi i obriši volumes (⚠️ Briše bazu!)
docker compose -f docker-compose.prod.yml down -v
```

---

## 🔐 Backup i Restore

### Backup baze

```bash
# Kreiranje backup-a
docker exec computerrunner_db pg_dump -U wol_user wol_db > backup_$(date +%Y%m%d_%H%M%S).sql
```

### Restore baze

```bash
# Restore iz backup-a
cat backup_20260205_211618.sql | docker exec -i computerrunner_db psql -U wol_user -d wol_db
```

---

## 🌐 Portovi

| Servis   | Port (Dev) | Port (Prod) | Opis                    |
|----------|-----------|-------------|-------------------------|
| Frontend | 13223     | 13223       | HTTP pristup            |
| Frontend | 8443      | 8443        | HTTPS pristup (opciono) |
| Backend  | 5000      | 5000        | Flask API               |
| Postgres | 5432      | 5432        | PostgreSQL              |

---

## 📝 Licenca

MIT License

---

## 🔌 SSH Shutdown - Podešavanje Računara

### 📌 Pregled

Za **Remote Shutdown** funkcionalnost, potrebno je omogućiti SSH pristup na računarima koje želiš da gasiš na daljinu.

### 🪟 Windows Setup

#### 1. Instaliraj OpenSSH Server

```powershell
# PowerShell (kao Administrator)
Add-WindowsCapability -Online -Name OpenSSH.Server~~~~0.0.1.0
```

#### 2. Pokreni SSH servis

```powershell
# Pokreni servis
Start-Service sshd

# Podesi automatski start
Set-Service -Name sshd -StartupType 'Automatic'

# Proveri status
Get-Service sshd
```

#### 3. Dodaj Firewall pravilo

```powershell
New-NetFirewallRule -Name sshd -DisplayName 'OpenSSH Server (sshd)' -Enabled True -Direction Inbound -Protocol TCP -Action Allow -LocalPort 22
```

#### 4. Testiranje

```powershell
# Sa drugog računara ili terminala
ssh administrator@192.168.1.100
```

#### 5. Dodaj u ComputerRunner

- **OS Type:** Windows 🪟
- **SSH Host:** IP adresa (npr. `192.168.1.100`)
- **SSH Port:** `22`
- **SSH Username:** `Administrator` (ili tvoj Windows username)
- **SSH Password:** tvoja Windows lozinka
- **Shutdown komanda:** `shutdown /s /t 0 /f` (automatski se koristi za Windows)

---

### 🐧 Linux Setup

#### 1. Instaliraj OpenSSH Server

**Ubuntu/Debian:**
```bash
sudo apt update
sudo apt install openssh-server
```

**CentOS/RHEL:**
```bash
sudo yum install openssh-server
```

**Arch Linux:**
```bash
sudo pacman -S openssh
```

#### 2. Pokreni SSH servis

```bash
# Pokreni servis
sudo systemctl start ssh    # Ubuntu/Debian
sudo systemctl start sshd   # CentOS/Arch

# Automatski start pri boot-u
sudo systemctl enable ssh   # Ubuntu/Debian
sudo systemctl enable sshd  # CentOS/Arch

# Proveri status
sudo systemctl status ssh
```

#### 3. Dodaj Firewall pravilo (ako koristiš firewall)

**UFW (Ubuntu):**
```bash
sudo ufw allow 22/tcp
sudo ufw reload
```

**Firewalld (CentOS):**
```bash
sudo firewall-cmd --permanent --add-service=ssh
sudo firewall-cmd --reload
```

#### 4. **VAŽNO: Omogući shutdown bez lozinke**

Aplikacija koristi `sudo shutdown -h now` za gašenje, što **zahteva sudo privilegije**. Moraš omogućiti da taj korisnik može gasiti bez unosa lozinke:

```bash
# Kreiraj sudoers fajl za shutdown bez lozinke
sudo visudo -f /etc/sudoers.d/shutdown-nopasswd
```

Dodaj ovu liniju (zameni `USERNAME` sa pravim korisničkim imenom):

```
USERNAME ALL=(ALL) NOPASSWD: /sbin/shutdown, /sbin/poweroff, /sbin/reboot
```

Sačuvaj i izađi (`Ctrl+X`, `Y`, `Enter`).

#### 5. Testiranje

```bash
# Sa drugog računara
ssh username@192.168.1.100

# Testiraj shutdown (NEĆE gasiti ako imaš sesiju)
sudo shutdown -c  # Cancel ako testiraš
```

#### 6. Dodaj u ComputerRunner

- **OS Type:** Linux 🐧
- **SSH Host:** IP adresa (npr. `192.168.1.100`)
- **SSH Port:** `22`
- **SSH Username:** tvoj Linux username
- **SSH Password:** tvoja lozinka
- **Shutdown komanda:** `sudo shutdown -h now` (automatski se koristi za Linux)

---

### 🔒 Sigurnosni saveti

1. **Koristi jake lozinke** za SSH naloge
2. **Ograniči SSH pristup** samo na lokalnu mrežu (ne izlagaj SSH na internet)
3. **Promeni default port 22** ako želiš dodatnu sigurnost:
   ```bash
   # Linux: /etc/ssh/sshd_config
   Port 2222
   ```
4. **Koristi SSH ključeve** umesto lozinki (napredniji setup)
5. **Proveri firewall** da je SSH otvoren samo za tvoju mrežu

---

### ❓ Troubleshooting SSH

#### Problem: "Connection refused"
```bash
# Proveri da li SSH servis radi
sudo systemctl status ssh   # Linux
Get-Service sshd            # Windows
```

#### Problem: "Permission denied" na Linuxu
```bash
# Proveri /etc/sudoers.d/shutdown-nopasswd
sudo cat /etc/sudoers.d/shutdown-nopasswd

# Testiraj shutdown
sudo shutdown -h now
```

#### Problem: "SSH timeout"
```bash
# Proveri firewall
sudo ufw status              # Ubuntu
sudo firewall-cmd --list-all # CentOS
```

#### Problem: Shutdown ne radi na Linuxu
```bash
# Dodaj korisnika u sudo grupu
sudo usermod -aG sudo username

# Proveri sudoers fajl
sudo visudo -c
```

---

## 🥧 Raspberry Pi Deployment

WOL Manager **RADI NA RASPBERRY PI!** 🎉

### Podrška za Pi

- ✅ **Raspberry Pi 3/4/5** (ARM64/ARMv7)
- ✅ **Raspberry Pi Zero 2 W** (ARMv7)
- ✅ **Raspberry Pi OS (32-bit i 64-bit)**
- ✅ **Ubuntu Server za Raspberry Pi**
- ⚠️ **Raspberry Pi Zero/1** (stariji ARMv6) - može biti sporo

### Deployment na Raspberry Pi

#### 1. Priprema Sistema

```bash
# Ažuriraj sistem
sudo apt update && sudo apt upgrade -y

# Instaliraj Docker
curl -fsSL https://get.docker.com -o get-docker.sh
sudo sh get-docker.sh
sudo usermod -aG docker $USER
newgrp docker

# Instaliraj Docker Compose
sudo apt install docker-compose -y
```

#### 2. Deploy

```bash
# Clone ili download projekta
git clone <your-repo> computer-runner
cd computer-runner

# Startuj produkciju
docker compose -f docker-compose.prod.yml up -d

# Prati logove
docker compose -f docker-compose.prod.yml logs -f
```

#### 3. Proveri IP adresu Pi-ja

```bash
hostname -I
```

Pristupi preko browsera: `http://PI_IP_ADDRESS:13223`

### Performance Na Raspberry Pi

- **Pi 4/5 (4GB+):** Odlična performansa ✅
- **Pi 3/Zero 2:** Dobra za male mreže (do 20 računara) ✅
- **Pi Zero/1:** Funkcionalno ali sporo ⚠️

### Optimizacija za Pi

```yaml
# U docker-compose.prod.yml, smanji resource limits za backend:
services:
  backend:
    deploy:
      resources:
        limits:
          memory: 512M  # Umesto 1024M
```

### Network Setup

Ako koristiš Raspberry Pi kao Wake-on-LAN server, proveri:

```bash
# Proveri da li Pi može da šalje broadcast pakete
ping -b 192.168.1.255  # Zameni sa tvojom broadcast adresom
```

### Auto-Start Pri Boot-u

Docker će automatski restartovati kontejnere jer su već konfigurisani sa `restart: unless-stopped`.

---

## ⚙️ Admin Podešavanja

Nakon login-a kao admin, idi na **Admin → Podešavanja** da prilagodiš funkcionalnosti:

### 🔧 Dostupna Podešavanja

- **Grupe računara** - Uključi/isključi organizaciju u grupe
  - **Preporučeno za velike mreže** (10+ računara)
  - Isključi za male mreže (2-5 računara) radi jednostavnosti
  
- **Pretraživanje** - Uključi/isključi search funkcionalnost
  - **Korisno za velike mreže** sa puno računara
  - Nije potrebno za male mreže gde vidiš sve na jednom ekranu

💡 **Saveti:**
- Mala mreža (< 5 računara): Isključi obe opcije za čistiji interfejs
- Srednja mreža (5-15 računara): Uključi search, grupe opciono
- Velika mreža (15+ računara): Uključi sve

---

## 🔄 Nova Funkcionalnost (Najnovija Verzija)

### Šta je novo (v2.1):

**🎨 Dizajn i UX poboljšanja:**
- ✅ Toggle switches sa vizuelnom indikacijom (✓/✕)
- ✅ Popravljen responsive dizajn na mobilnim uređajima
- ✅ Dugmići i elementi više se ne preklapaju
- ✅ Pravilno formatiranje imena korisnika u admin tabeli
- ✅ Bolje razmake između elemenata

**🔐 Korisničke dozvole:**
- ✅ Administrator kontroliše ko može videti grupe (po korisniku)
- ✅ Običan korisnik može samo paliti/gasiti računare
- ✅ Običan korisnik NE može menjati podešavanja

**📊 Statistike:**
- ✅ Chart.js source maps podrška
- ✅ Pie chart za status računara
- ✅ Bar chart za aktivnost

**⚡ Performance:**
- ✅ Paralelno osvežavanje statusa (3-5x brže)

### Šta je novo (v2.0):

1. **⚡ Paralelno osvežavanje statusa** - Status provera je 3-5x brža
2. **📱 Poboljšan responsive dizajn** - Perfektno radi na telefonima
3. **📊 Nove statistike sa graficima** - Pie chart i bar chart
4. **⚙️ Admin podešavanja** - Uključi/isključi grupe i search
5. **🥧 Raspberry Pi optimizacije** - Optimizovan za ARM procesore

### Migracija postojeće instalacije:

```bash
# 1. Zaustavi kontejnere
docker compose -f docker-compose.prod.yml down

# 2. Pull nove izmene (ili download nove verzije)
git pull

# 3. Rebuild i pokreni
docker compose -f docker-compose.prod.yml up -d --build

# 4. Pokreni migraciju
docker exec -it computer-runner-backend python migrate_db.py

# 5. Proveri
docker compose -f docker-compose.prod.yml logs -f backend
```

**⚠️ Bez brisanja podataka!** - Svi računari, korisnici i istorija ostaju!


---

## 📞 Podrška i Kontakt

**Autor:** Filip Andrić  
**Email:** contact@example.com  
**Verzija:** 1.0.0  

Za dodatnu pomoć ili prilagođavanje za vašu kompaniju, kontaktirajte autora.

---

## 📄 Dodatna Dokumentacija

- [SSH Setup Guide](SSH_SETUP.md) - Kako omogućiti daljinsko gašenje računara
- [README.md](README.md) - Osnovne informacije o projektu

---

**© 2026 Filip Andrić. All rights reserved.**  
**WOL Manager** - Professional Wake-on-LAN Management System
