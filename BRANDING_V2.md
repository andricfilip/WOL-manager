# 🎨 Branding Configuration Guide - WOL Manager v2.0

**Author:** Filip Andrić  
**Copyright:** © 2026 Filip Andrić. All rights reserved.

---

## 📝 Overview

WOL Manager v2.0 supports easy branding customization through **environment variables** in `docker-compose.prod.yml`. 

No code editing required - simply modify environment variables and redeploy!

---

## ⚙️ Quick Start

1. **Edit docker-compose.prod.yml:**
```bash
nano docker-compose.prod.yml
```

2. **Modify branding environment variables in the `backend` service:**
```yaml
environment:
  # ... existing config ...
  
  # Branding configuration
  - COMPANY_NAME=Vaša Kompanija      # Company name in navbar
  - APP_NAME=WOL Manager            # Application name
  - APP_DESCRIPTION=Wake-on-LAN Manager  # Short description
  - LOGO_URL=                       # (Optional) URL to external logo
  - PRIMARY_COLOR=#0066cc           # (Optional) Primary color in hex
  - FOOTER_TEXT=                    # (Optional) Custom footer text
```

3. **Rebuild and restart:**
```bash
docker compose -f docker-compose.prod.yml up -d --build
```

---

## 🏢 Configuration Options

### 1. Company Name
**Variable:** `COMPANY_NAME`  
**Default:** `Computer Runner`  
**Usage:** Displayed in the navbar and browser title

**Example:**
```yaml
- COMPANY_NAME=TechCorp Solutions
```

---

### 2. Application Name
**Variable:** `APP_NAME`  
**Default:** `WOL Manager`  
**Usage:** Page title and application branding

**Example:**
```yaml
- APP_NAME=Device Manager Pro
```

---

### 3. Application Description
**Variable:** `APP_DESCRIPTION`  
**Default:** `Wake-on-LAN Manager`  
**Usage:** Application tagline and meta description

**Example:**
```yaml
- APP_DESCRIPTION=Enterprise Remote Management System
```

---

### 4. Company Logo (Optional)
**Variable:** `LOGO_URL`  
**Default:** *(empty - uses default icon)*  
**Usage:** Navbar logo image

**Options:**
- Leave empty for default FontAwesome icon
- Use external URL: `https://example.com/logo.png`
- Use local file: Mount volumes and reference `/images/logo.png`

**Example with external URL:**
```yaml
- LOGO_URL=https://cdn.example.com/company-logo.png
```

**Example with local file:**
1. Create `frontend/images/` folder
2. Place logo as `frontend/images/logo.png`
3. Add volume mount in frontend service:
```yaml
volumes:
  - ./frontend/images:/usr/share/nginx/html/images:ro
```
4. Set environment variable:
```yaml
- LOGO_URL=/images/logo.png
```

**Recommended logo specs:**
- Format: PNG or SVG with transparent background
- Size: 200x60px or 3:1 aspect ratio
- Max height: 32px (auto-scaled)

**Logo Management:**

**⚠️ Logo je BUILDAN u Docker image, ne mountovan!**

*Adding or replacing logo:*
```bash
# 1. Copy your logo to images folder
cp /path/to/logo.png frontend/images/imi_logo.png

# 2. Update LOGO_URL in docker-compose.prod.yml
nano docker-compose.prod.yml
# Set: - LOGO_URL=/images/imi_logo.png

# 3. Rebuild containers (REQUIRED!)
docker compose -f docker-compose.prod.yml up -d --build

# 4. Hard refresh browser (Ctrl+Shift+R)
```

*Removing logo (revert to default icon):*
```bash
# 1. Delete logo file
rm frontend/images/imi_logo.png

# 2. Rebuild containers (REQUIRED!)
docker compose -f docker-compose.prod.yml up -d --build frontend

# 3. Application will automatically show default icon
# 4. Hard refresh browser (Ctrl+Shift+R)
```

**System Architecture:**
- Logo is **COPIED into Docker image** during build (not mounted from host)
- Logo is **sealed inside the image** - cannot be changed externally without rebuild
- Provides **security** - nobody can modify logo without rebuilding container
- All containers have **consistent logo** from the image

**⚠️ Important:**
- After adding/changing/removing logo, you **MUST rebuild containers!** (not just restart)
- Logo files are copied during `docker build`, so changes require rebuild
- If logo doesn't exist or fails to load, app automatically shows default icon (fallback)
- Always hard refresh browser after logo changes to clear cache
- Use `./update_deploy.sh` or `docker compose up -d --build` to rebuild

---

### 5. Primary Color (Optional)
**Variable:** `PRIMARY_COLOR`  
**Default:** `#0066cc` (blue)  
**Usage:** Buttons, links, active states, highlights

**Example:**
```yaml
- PRIMARY_COLOR=#ff6b35  # Orange theme
```

**Popular color schemes:**
- Blue (Tech): `#0066cc`
- Green (Eco): `#28a745`
- Red (Energy): `#dc3545`
- Purple (Creative): `#6f42c1`
- Orange (Dynamic): `#ff6b35`

---

### 6. Footer Text (Optional)
**Variable:** `FOOTER_TEXT`  
**Default:** `© 2026 Filip Andrić`  
**Usage:** Footer copyright notice

**Example:**
```yaml
- FOOTER_TEXT=© 2026 TechCorp Solutions. All rights reserved.
```

---

## 🎯 Complete Example

### Scenario: Deploying for "TechCorp Solutions"

**docker-compose.prod.yml:**
```yaml
services:
  backend:
    # ... other config ...
    environment:
      # ... security & database config ...
      
      # TechCorp Branding
      - COMPANY_NAME=TechCorp Solutions
      - APP_NAME=Device Manager
      - APP_DESCRIPTION=Enterprise IT Management Platform
      - LOGO_URL=https://techcorp.com/assets/logo.png
      - PRIMARY_COLOR=#1e3a8a
      - FOOTER_TEXT=© 2026 TechCorp Solutions - All Rights Reserved
```

**Result:**
- Navbar shows "TechCorp Solutions" with company logo
- Page title: "Device Manager - TechCorp Solutions"
- Dark blue (#1e3a8a) color scheme throughout application
- Custom footer with TechCorp copyright

---

## 🔄 Deployment Workflow

### First-time Setup
```bash
# 1. Edit branding config
nano docker-compose.prod.yml

# 2. Build and deploy
docker compose -f docker-compose.prod.yml up -d --build

# 3. Verify changes in browser
```

### Updating Branding
```bash
# 1. Edit config
nano docker-compose.prod.yml

# 2. Rebuild backend service only
docker compose -f docker-compose.prod.yml up -d --build backend

# 3. Hard refresh browser (Ctrl+Shift+R)
```

---

## 🛠️ Advanced Customization

### Fallback Values
If environment variables are not set, the system falls back to defaults in `backend/app_config.py`.

You can modify defaults by editing:
```bash
nano backend/app_config.py
```

Then rebuild:
```bash
docker compose -f docker-compose.prod.yml up -d --build
```

### Custom CSS
For deeper customization (fonts, layouts, additional colors), edit:
```bash
nano backend/templates/base.html
```

Search for `:root {` to modify CSS variables.

---

## 📋 Branding Checklist

- [ ] Set `COMPANY_NAME` to your company name
- [ ] Set `APP_NAME` to desired application name
- [ ] Set `APP_DESCRIPTION` if needed
- [ ] Upload logo and set `LOGO_URL` (optional)
- [ ] Choose `PRIMARY_COLOR` matching brand (optional)
- [ ] Customize `FOOTER_TEXT` (optional)
- [ ] Rebuild containers: `docker compose -f docker-compose.prod.yml up -d --build`
- [ ] Test in browser and verify all branding elements
- [ ] Document custom configuration for future deployments

---

## 🎨 Examples Gallery

### Tech Company (Blue)
```yaml
- COMPANY_NAME=Quantum Tech Ltd
- APP_NAME=Device Control
- PRIMARY_COLOR=#0066cc
```

### Healthcare (Green)
```yaml
- COMPANY_NAME=MedCare Systems
- APP_NAME=Equipment Manager
- PRIMARY_COLOR=#28a745
```

### Manufacturing (Orange)
```yaml
- COMPANY_NAME=Industrial Solutions
- APP_NAME=Factory Network
- PRIMARY_COLOR=#ff6b35
```

---

## 📞 Support

For branding support or custom development:
- Developer: Filip Andrić
- Documentation: See DEPLOY.md and README_DEPLOYMENT.md

---

**Last Updated:** 2026-01-XX  
**Version:** 2.0.0
