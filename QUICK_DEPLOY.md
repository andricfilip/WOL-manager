# ⚡ Quick Update - Copy/Paste Commands

> **Legacy:** za novu verziju koristi [`docker-compose.yml`](docker-compose.yml) i
> [`DEPLOY_UPGRADE.md`](DEPLOY_UPGRADE.md). Ovaj dokument je stariji vodič.

**Za server na kojem je već deployovan WOL Manager v2.0**

---

## 🎯 Simple Update (1 komanda)

```bash
cd /path/to/WOL-manager
./update_deploy.sh
```

✅ **To je sve!** Script će automatski:
- 📥 Pull najnoviji kod
- 🔨 Rebuild kontejnera
- 🚀 Restart aplikacije
- 📊 Prikaže status

**Napomena:** Ovo je za **CODE UPDATE** bez database promena. Ako update uključuje database migracije, vidi [MIGRATION_v2.md](MIGRATION_v2.md).

---

## 🔧 Manual Update (ako preferiš kontrolu)

### 1️⃣ Pull najnoviji kod

```bash
cd /path/to/WOL-manager
git pull
```

### 2️⃣ Rebuild i restart

```bash
docker compose -f docker-compose.prod.yml up -d --build
```

### 3️⃣ Proveri status

```bash
docker compose -f docker-compose.prod.yml ps
```

---

## 🎨 Logo i Branding Update

### Dodaj logo:

```bash
# Stavi svoj logo
cp /path/to/logo.png frontend/images/imi_logo.png

# Redeploy
./update_deploy.sh

# Hard refresh browser (Ctrl+Shift+R)
```

### Promeni branding:

```bash
# Edit config
nano docker-compose.prod.yml

# Promeni environment variables:
# - COMPANY_NAME=Tvoja Kompanija
# - LOGO_URL=/images/imi_logo.png
# - PRIMARY_COLOR=#ff6b35

# Redeploy
./update_deploy.sh
```

**Dokumentacija:** [BRANDING_V2.md](BRANDING_V2.md)

---

## ✅ Verifikacija

```bash
# Proveri da li svi kontejneri rade
docker compose -f docker-compose.prod.yml ps

# Otvori u browser-u
http://tvoj-server-ip:13223
```

Login: `admin` / `admin123`

---

## 🆘 Troubleshooting

### Proveri logove:

```bash
docker compose -f docker-compose.prod.yml logs -f backend
```

### Restart sve:

```bash
docker compose -f docker-compose.prod.yml restart
```

### Full rebuild:

```bash
docker compose -f docker-compose.prod.yml down
docker compose -f docker-compose.prod.yml up -d --build
```

---

## 📚 Dokumentacija

- **Full Update Guide:** [UPDATE_GUIDE.md](UPDATE_GUIDE.md)
- **First Deployment:** [DEPLOY.md](DEPLOY.md)
- **Database Migrations:** [MIGRATION_v2.md](MIGRATION_v2.md)
- **Branding:** [BRANDING_V2.md](BRANDING_V2.md)

---

**Version:** 2.0+  
**Last Updated:** February 2026

```bash
docker compose -f docker-compose.prod.yml exec db psql -U computer_runner computer_runner -c "\d user_computer_preferences"
docker compose -f docker-compose.prod.yml exec db psql -U computer_runner computer_runner -c "\d computers" | grep -E "ssh_auto_login|created_by_id"
```

### Proveri koliko ima role dodela:

```bash
docker compose -f docker-compose.prod.yml exec db psql -U computer_runner computer_runner -c "SELECT role, COUNT(*) FROM user_computer_preferences GROUP BY role;"
```

Trebalo bi da vidiš:
```
 role     | count 
----------+-------
 operator |    X
```

(X = broj tvojih computer assignments)

---

## 🆕 Šta je novo za korisnike?

Obavesti korisnike:

1. **Admin ima nova podešavanja:**
   - Pri dodeli računara može odabrati role (viewer/operator/owner)
   - Može toggle-ovati SSH auto-login za svaki računar

2. **Svi korisnici imaju novi meni:**
   - "Podešavanja računara" - mogu uključiti/isključiti SSH auto-login za svoje računare

3. **Live updates:**
   - Kada admin promeni nekome role → dobija notifikaciju odmah
   - Kada admin doda/ukloni korisnika → računar se pojavi/nestane live

---

**© 2026 Filip Andrić**
