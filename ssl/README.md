# SSL / HTTPS (optional)

The new `docker-compose.yml` works without HTTPS. If the two files below do
not exist, the Angular container serves plain HTTP on `HTTP_PORT`.

To enable HTTPS, put these two files in this directory:

```text
ssl/
├── cert.pem   # full certificate chain (server certificate + intermediates)
└── key.pem    # private key
```

Then set `SESSION_COOKIE_SECURE=true` in `.env` and restart both services
(the backend needs the new cookie flag, the frontend needs the certificates):

```bash
docker compose up -d --force-recreate backend angular-frontend
```

The container detects the certificates at startup and automatically:

- serves the app on `HTTPS_PORT` (default `8443`)
- redirects HTTP to HTTPS

## Self-signed certificate (local testing only)

```bash
openssl req -x509 -nodes -days 3650 \
  -newkey rsa:2048 \
  -keyout ssl/key.pem \
  -out ssl/cert.pem \
  -subj "/CN=wol-manager.local"
```

Browsers will show a certificate warning. Password managers may refuse to
autofill on sites with an untrusted certificate. For real use, use a trusted
certificate (Let's Encrypt or an internal company CA).

**Never commit `cert.pem` or `key.pem` to Git.**
