# ClubHub

A calendar-first, user-centric hub for university clubs and post-graduate adult communities.

## Architecture Overview

ClubHub is structured as a **pnpm + Turborepo** monorepo alongside an isolated Python/Django backend:

```text
clubhub/
├── apps/
│   ├── api/            # Django + Django Ninja REST API (PostgreSQL, R2, Gemini)
│   ├── mobile/         # React Native + Expo Router (iOS & Android)
│   └── web/            # Next.js App Router (Officer Studio + Public SSR Pages)
├── packages/
│   ├── api-client/     # Auto-generated OpenAPI TypeScript client (openapi-fetch)
│   ├── shared/         # Pure TS business logic, Zod schemas, permissions, tokens
│   └── tsconfig/       # Shared TypeScript compiler configurations
├── pnpm-workspace.yaml
└── turbo.json
```

## Tech Stack

- **Mobile:** React Native, Expo, Expo Router, TypeScript
- **Web:** Next.js (App Router), TypeScript, Vercel
- **Backend:** Python 3.12+, Django, Django Ninja, `uv`, `icalendar`
- **Database:** PostgreSQL (Neon / Supabase, PostGIS-ready)
- **Storage:** Cloudflare R2 (presigned direct uploads)
- **AI Parser:** Gemini 3.5 Flash-Lite / 3.8 Flash (Structured Outputs)
- **Notifications / Jobs:** Expo Push API + Upstash QStash (or Celery/Redis)

## Prerequisites

- Node.js 20+ and `pnpm` 9+
- Python 3.12+ and `uv`
- PostgreSQL 15+ (local or Neon connection string)
- Expo Go app (for physical device testing) or iOS Simulator / Android Emulator

## Environment Variables

Create `.env` files in each app directory:

### `apps/api/.env`
```env
DATABASE_URL=postgres://user:pass@localhost:5432/clubhub
DJANGO_SECRET_KEY=dev-secret-change-in-prod
DEBUG=True
ALLOWED_HOSTS=localhost,127.0.0.1,0.0.0.0
R2_ACCOUNT_ID=
R2_ACCESS_KEY_ID=
R2_SECRET_ACCESS_KEY=
R2_BUCKET_NAME=clubhub-flyers
R2_PUBLIC_BASE_URL=
GEMINI_API_KEY=
```

### `apps/web/.env.local`
```env
NEXT_PUBLIC_API_URL=http://localhost:8000/api/v1
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

### `apps/mobile/.env`
```env
# Use your machine's LAN IP so physical devices running Expo Go can reach Django
EXPO_PUBLIC_API_URL=http://192.168.1.X:8000/api/v1
```

## Quick Start

1. **Install JavaScript/TypeScript workspace dependencies:**
   ```bash
   pnpm install
   ```

2. **Set up and run the Django backend:**
   ```bash
   cd apps/api
   uv sync
   uv run python manage.py migrate
   uv run python manage.py createsuperuser
   uv run python manage.py runserver 0.0.0.0:8000
   ```

3. **Generate the typed API client from Django Ninja's OpenAPI schema:**
   ```bash
   # From repository root (with Django running)
   pnpm generate:api
   ```

4. **Start the Web App and Mobile App:**
   ```bash
   # From repository root
   pnpm dev
   ```

## Core Root Scripts

| Command | Description |
| :--- | :--- |
| `pnpm dev` | Runs Next.js (`apps/web`) and Expo (`apps/mobile`) via Turborepo. |
| `pnpm dev:api` | Runs Django development server bound to `0.0.0.0:8000`. |
| `pnpm generate:api` | Regenerates `packages/api-client/src/schema.d.ts` from `/api/openapi.json`. |
| `pnpm typecheck` | Runs TypeScript checks across all apps and packages. |

## Core Product Invariants

1. **No single `club_id` on `Event`:** All club ownership and collaborations go through `EventHost`.
2. **Calendar Deduplication:** User calendar queries always return distinct `Event` rows even when a user follows multiple co-hosting clubs.
3. **Zero-Drift API Types:** Never hand-write API response interfaces in `apps/mobile` or `apps/web`. Update Django Ninja schemas and run `pnpm generate:api`.
4. **Pure Shared Package:** `packages/shared` must remain 100% platform-agnostic TypeScript (no React DOM or React Native imports).
