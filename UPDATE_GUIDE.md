# 🚀 Quick Update Guide - WOL Manager v2.0+

> **Legacy:** za novu verziju koristi [`docker-compose.yml`](docker-compose.yml) i
> [`DEPLOY_UPGRADE.md`](DEPLOY_UPGRADE.md).

**Za update postojeće instalacije (bez database promena)**

---

## ⚡ Brzi Update (1 komanda)

```bash
cd /path/to/WOL-manager
./update_deploy.sh
```

To je sve! ✅

Script će automatski:
1. 📥 Pull najnoviji kod sa Git-a
2. 🔨 Rebuild Docker kontejnera
3. 🚀 Restart aplikacije
4. 📊 Prikaže status kontejnera

---

## 🎨 Update Brandinga (Logo, Ime Kompanije)

### Logo Update

**⚠️ Logo je BUILDAN u Docker image, ne mountovan!**

1. **Stavi novi logo u folder:**
   ```bash
   cp /path/to/your/logo.png frontend/images/imi_logo.png
   ```

2. **Rebuild i restart (OBAVEZNO!):**
   ```bash
   ./update_deploy.sh
   # ili manualno
   docker compose -f docker-compose.prod.yml up -d --build
   ```

3. **Hard refresh browser:** `Ctrl+Shift+R`

**Prednosti ovog sistema:**
- ✅ Logo je **zapečaćen u Docker image** - ne može se obrisati spolja
- ✅ Sigurnost - niko ne može promeniti logo bez rebuilda
- ✅ Konzistentnost - svi kontejneri imaju isti logo
- ✅ Automatski fallback ako logo ne postoji ili se ne učita

**Brisanje loga (vraćanje na default ikonicu):**
```bash
# 1. Obriši logo fajl
rm frontend/images/imi_logo.png

# 2. Rebuild kontejnera (OBAVEZNO!)
docker compose -f docker-compose.prod.yml up -d --build frontend

# 3. Hard refresh browser (Ctrl+Shift+R)
```

**Napomena:** Za promenu loga je potreban **rebuild**, ne samo restart! Logo se kopira u image tokom build procesa.

### Branding Environment Variables

**Edit docker-compose.prod.yml:**
```bash
nano docker-compose.prod.yml
```

**Promeni vrednosti:**
```yaml
environment:
  - COMPANY_NAME=Tvoja Kompanija
  - APP_NAME=Naziv Aplikacije
  - LOGO_URL=/images/imi_logo.png
  - PRIMARY_COLOR=#ff6b35  # boja branda
  - FOOTER_TEXT=© 2026 Tvoja Kompanija
```

**Redeploy:**
```bash
./update_deploy.sh
```

**Dokumentacija:** Vidi [BRANDING_V2.md](BRANDING_V2.md) za detalje.

---

## 🛠️ Manualni Update (ako želiš kontrolu)

```bash
# 1. Pull code
git pull

# 2. Rebuild i restart
docker compose -f docker-compose.prod.yml up -d --build

# 3. Proveri status
docker compose -f docker-compose.prod.yml ps

# 4. Proveri logove ako ima problema
docker compose -f docker-compose.prod.yml logs -f backend
```

---

## 🔄 Database Migracije (samo ako se menja schema)

**⚠️ Ovo radiš SAMO ako update uključuje database promene!**

1. **Backup baze (OBAVEZNO!):**
   ```bash
   docker compose -f docker-compose.prod.yml exec -T db pg_dump -U wol_user -d wol_db > backup_$(date +%Y%m%d_%H%M%S).sql
   ```

2. **Pokreni migration script:**
   ```bash
   docker compose -f docker-compose.prod.yml exec backend python migrate_xxx.py
   ```

**Vidi:** [MIGRATION_v2.md](MIGRATION_v2.md) za detalje o migracijama.

---

## 📋 Pre-Update Checklist

- [ ] Proveri da li postoje nove environment variable (proveri CHANGELOG)
- [ ] Backup baze ako piše da ima database promene
- [ ] Git pull je uspešan
- [ ] Docker kontejneri su zdravi
- [ ] Logovi pokazuju da nema grešaka

---

## 🆘 Troubleshooting

### Update ne radi?

```bash
# Proveri logove
docker compose -f docker-compose.prod.yml logs -f backend

# Restartuj sve kontejnere
docker compose -f docker-compose.prod.yml restart

# Full rebuild (nuclear option)
docker compose -f docker-compose.prod.yml down
docker compose -f docker-compose.prod.yml up -d --build
```

### Logo se ne prikazuje?

```bash
# Proveri da li fajl postoji
ls frontend/images/imi_logo.png

# Proveri da li je mountovan u Nginx (treba da vidiš /usr/share/nginx/html/images)
docker compose -f docker-compose.prod.yml exec frontend ls -la /usr/share/nginx/html/images/

# Hard refresh browser
# Ctrl+Shift+R (Chrome/Firefox)
```

### Stil se nije promenio?

```bash
# Proveri LOGO_URL env var
docker compose -f docker-compose.prod.yml exec backend env | grep LOGO_URL

# Rebuild frontend kontejner
docker compose -f docker-compose.prod.yml up -d --build frontend

# Hard refresh browser
```

---

## 📦 Šta radi `update_deploy.sh`?

```bash
#!/bin/bash
set -e

# Pull changes
git pull

# Rebuild and restart
docker compose -f docker-compose.prod.yml up -d --build

# Show status
docker compose -f docker-compose.prod.yml ps
```

Simple and effective! ✅

---

## 📞 Support

- **Deployment Issues:** Vidi [DEPLOY.md](DEPLOY.md)
- **Branding:** Vidi [BRANDING_V2.md](BRANDING_V2.md)
- **Database Migrations:** Vidi [MIGRATION_v2.md](MIGRATION_v2.md)

---

**Version:** 2.0+  
**Last Updated:** February 2026
