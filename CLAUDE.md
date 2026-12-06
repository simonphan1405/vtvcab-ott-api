# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

The directory trees in AGENTS.md describe the planned layout. These parts don't exist yet: `src/config/`, `infrastructure/redis` and `logger`. Seed scripts are in `prisma/seed/` (one `.mjs` file per resource, `index.mjs` is the entry point). Tests use Vitest, not Jest. Check the filesystem before assuming a file exists.

## Commands

- Dev server: `npm run start:dev` (port `PORT`, default 3000)
- Build: `npx prisma generate && npm run build`
- Lint: `npm run lint` (oxlint, type-aware; `no-floating-promises` is an error). Format: `npm run format`
- Unit tests: `npm test`. One file: `npx vitest run src/path/x.spec.ts`. By name: add `-t "name"`
- E2E: `npm run test:e2e`. One file: `npx vitest run --config ./vitest.config.e2e.ts test/epg.e2e-spec.ts`
- Local Postgres 16 and Redis 7: `docker compose up -d`. It needs `POSTGRES_DB/USER/PASSWORD/PORT` and `REDIS_PORT` in `.env`.
- Migrations: `npx prisma migrate dev` (local) or `npx prisma migrate deploy`. Seed every resource: `npm run db:seed` (also runs after `prisma migrate reset`). The seed adds only missing rows by natural key, runs in one transaction, and refuses to run unless `APP_ENV`/`NODE_ENV` is `local`, `dev`, `development` or `test`.
- First admin: set `ADMIN_EMAIL`, `ADMIN_PASSWORD` and `ADMIN_FULL_NAME`, then run `npm run build && npm run auth:create-admin`

Environment variables: `DATABASE_URL`, `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET` (different values, at least 32 bytes each), `JWT_ACCESS_TTL_SECONDS` (default 900), `JWT_REFRESH_TTL_SECONDS` (default 604800), `APP_ENV`.

## E2E tests

- `app` and `swagger` e2e override `PrismaService` and `AuthTokenConfig`, so they need no database.
- `channel`, `vod` and `epg` e2e run against a real, migrated Postgres. They are skipped unless `CHANNEL_TEST_DATABASE_URL`, `VOD_TEST_DATABASE_URL` or `EPG_TEST_DATABASE_URL` is set. They create rows with a random prefix and sign JWTs directly with a test secret.

## Architecture

- **Routes require auth by default.** `JwtAuthGuard` and `RolesGuard` are global `APP_GUARD`s in `app.module.ts`. Every route needs a bearer access token unless it is marked `@Public()`. Write endpoints use `@Roles(UserRole.ADMIN)`. `@CurrentUser()` returns the `AuthUser`.
- **Tokens:** access and refresh JWTs use separate secrets (`AuthTokenConfig`). Only a hash of the refresh token is stored, in `User.refreshTokenHash`, so each user has one session. Logging in replaces it, refresh rotates it, logout revokes it.
- **Validation:** the global `ValidationPipe` uses `whitelist`, `forbidNonWhitelisted` and `transform`, so unknown fields return 400. Integer query params use the `queryInteger` transform from `common/dto/pagination-query.dto.ts`.
- **Errors:** `HttpExceptionFilter` catches every exception and returns `{ statusCode, code, message }`. Validation errors return `code: 'VALIDATION_ERROR'` with `details`. 5xx messages are replaced with a generic message and logged.
- **Data:** `PrismaModule` is global. Services convert Prisma error codes to HTTP errors: P2002 → 409, P2025 → 404.
- **EPG rules live in the database.** Migration `20261205150000_epg_schedule_time_constraints` adds the `epg_schedules_valid_time` CHECK (`start_time < end_time`) and the `epg_schedules_no_overlap` `btree_gist` exclusion constraint, which stops schedules on the same channel from overlapping. `schema.prisma` can't express these, so keep them when editing migrations or resetting the schema. `writeSchedule` in `epg.service.ts` retries a write up to 3 times on serialization or deadlock errors (P2034, 40001, 40P01). It matches the constraint names in the error message to return 409 for an overlap and 400 for invalid times.
- **Swagger** is mounted only when `APP_ENV` is `local` or `dev`, at `/docs` and `/docs-json`. When you add a feature module, register it in `app.module.ts` and in the `include` list in `src/swagger.ts`.
