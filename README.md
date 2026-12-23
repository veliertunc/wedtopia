# Wedtopia

Wedtopia is a wedding booking platform. Couples can:

- rent a place for their ceremony, along with vehicles, equipment, installations, dresses and costumes
- order bouquets and flowers from flower shops, delivered on the day
- book bands, DJs, musicians and dancers
- negotiate deals with cooking and pastry firms

Places, bands and shops register their own account at `/register`, then add what they offer, confirm orders and make offers in `/dashboard`.

## Quick start

Copy `.env.docker.example` to `.env`, set `POSTGRES_PASSWORD` and `AUTH_SECRET`, then run:

```powershell
docker compose up --build --detach
```

Open http://localhost:3000. See [WEDTOPIA.md](./WEDTOPIA.md) for sample data, architecture, API and development without Docker.

## Preview

![Preview Photo](./artifacts/wedtopia-preview.png)

![Supplier Studio](./artifacts/wedtopia-supplier-studio.png)
