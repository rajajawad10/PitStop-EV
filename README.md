# Pitstop EV Club

Production-ready Progressive Web App for EV charging station **check-in**, **live operator monitoring**, and **station analytics**.

## Stack

- **Frontend:** Next.js 14 (App Router), TypeScript, Tailwind CSS, Lucide Icons, Orbitron + system fonts
- **Backend:** Next.js API routes + custom Node server
- **Database:** PostgreSQL + Prisma ORM
- **Realtime:** Socket.io (`session:created`, `session:updated`, `session:message`, `session:moved`, `session:closed`)
- **Auth:** NextAuth.js (staff RBAC) + device JWT for car owners (QR + WhatsApp, no password)
- **PWA:** `manifest.json` + service worker (`public/sw.js`)

## Quick start

### 1. Prerequisites

- Node.js 18+
- PostgreSQL (local install or `docker compose up -d`)

### 2. Install

```bash
npm install
cp .env.example .env
```

Create the database if needed:

```sql
CREATE DATABASE pitstop_ev;
```

### 3. Database

```bash
npm run db:setup
```

`db:setup` runs `prisma db push` and seeds stations `PS01`–`PS03`, chargers, demo sessions, and staff accounts.

### 4. Run

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

> Use `npm run dev` (not `next dev` alone) so Socket.io attaches to the custom server.

On Windows production start:

```bash
npm run start:win
```

## Demo accounts

| Role           | Email                 | Password     |
|----------------|-----------------------|--------------|
| Operator       | operator@pitstop.ev   | PitstopEV!2026  |
| Station owner  | owner@pitstop.ev      | PitstopEV!2026  |
| Admin          | admin@pitstop.ev      | PitstopEV!2026  |

## QR / Car owner entry

Charger QR codes should open:

- `http://localhost:3000/c/PS01-C1` (preferred)
- `http://localhost:3000/?c=PS01-C1` (legacy — redirects to `/c/...`)

Smart scan flow on `/c/[code]`:
1. Resume open device session → `/session/[id]`
2. Invalid / offline / occupied → branded status screens
3. Available → check-in with charger locked + returning-visitor prefills

**QR stickers:** Admin & Station Owner dashboards include **Charger management** with per-charger **QR Sticker** (1080×1350 PNG), ZIP pack, and A4 print sheet. Operators get a **Charger QRs** tablet modal for walk-ins.

## Main routes

| Path            | Who            | Purpose                                      |
|-----------------|----------------|----------------------------------------------|
| `/check-in`     | Car owner      | QR check-in form                             |
| `/session/[id]` | Car owner      | Live % ring, ETA, operator chat              |
| `/operator`     | Staff          | Live charger grid, WhatsApp, walk-ins        |
| `/owner`        | Station owner  | KPIs + customer directory                     |
| `/admin`        | Admin          | Global KPIs + station breakdown              |
| `/login`        | Staff          | NextAuth credentials login                   |

## Environment

See `.env.example`:

- `DATABASE_URL` — Postgres connection string
- `NEXTAUTH_URL` / `NEXTAUTH_SECRET` — staff auth
- `SESSION_TOKEN_SECRET` — car-owner device JWT
- `NEXT_PUBLIC_APP_URL` / `NEXT_PUBLIC_APP_LINK` — public URL / WhatsApp app link

## PWA

On mobile Chrome/Safari, use **Add to Home Screen**. The service worker caches the shell for offline reopen; live APIs still need network.

## Scripts

| Script            | Description                          |
|-------------------|--------------------------------------|
| `npm run dev`     | Custom server + Next + Socket.io     |
| `npm run build`   | Generate Prisma client + Next build  |
| `npm run db:push` | Sync schema to database              |
| `npm run db:seed` | Reseed demo data                     |
| `npm run db:setup`| Push schema + seed                   |
