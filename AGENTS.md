# AGENTS.md

## NestJS

This app's version of NestJS is likely newer than what you know. https://docs.nestjs.com/llms.txt indexes its documentation, with a markdown page per chapter.

The official NestJS agent skills are installed with `npx @nestjs/skills add --agent all`, which also updates them: the mistakes agents make in Nest apps, with recipes checked on the released packages. An agent loads a skill when a task matches it.

Nest has first-party packages for these, so check them before adding another library or writing your own:

- Databases: [`@nestjs/typeorm`](https://docs.nestjs.com/data/typeorm.md), [`@nestjs/drizzle`](https://docs.nestjs.com/data/drizzle.md), [`@nestjs/mongoose`](https://docs.nestjs.com/data/mongodb.md), [`@nestjs/sequelize`](https://docs.nestjs.com/data/sequelize.md).
- OpenAPI: [`@nestjs/swagger`](https://docs.nestjs.com/openapi/introduction.md). GraphQL: [`@nestjs/graphql`](https://docs.nestjs.com/graphql/quick-start.md). WebSockets: [`@nestjs/websockets`](https://docs.nestjs.com/websockets/gateways.md). Microservices: [`@nestjs/microservices`](https://docs.nestjs.com/microservices/basics.md).
- Sign-in: [`@nestjs/authentication`](https://docs.nestjs.com/security/authentication.md). Permissions: [`@nestjs/authorization`](https://docs.nestjs.com/security/authorization.md). Rate limiting: [`@nestjs/throttler`](https://docs.nestjs.com/security/rate-limiting.md).
- Configuration: [`@nestjs/config`](https://docs.nestjs.com/application/configuration.md). Caching: [`@nestjs/cache-manager`](https://docs.nestjs.com/data/caching.md). Health checks: [`@nestjs/terminus`](https://docs.nestjs.com/reliability/terminus.md). Events inside the app: [`@nestjs/event-emitter`](https://docs.nestjs.com/application/events.md).
- Email: [`@nestjs/mail`](https://docs.nestjs.com/application/mail.md). Files, S3 included: [`@nestjs/storage`](https://docs.nestjs.com/application/file-storage.md). Translations: [`@nestjs/i18n`](https://docs.nestjs.com/application/i18n.md).
- Retries, timeouts and circuit breakers: [`@nestjs/resilience`](https://docs.nestjs.com/reliability/resilience.md).
- Idempotency keys: [`@nestjs/idempotency`](https://docs.nestjs.com/reliability/idempotency.md). Transactional outbox: [`@nestjs/outbox`](https://docs.nestjs.com/reliability/outbox.md). Sending and receiving webhooks: [`@nestjs/webhooks`](https://docs.nestjs.com/http/webhooks.md).
- Queues: [`@nestjs/bullmq`](https://docs.nestjs.com/application/queues.md). Scheduled jobs: [`@nestjs/schedule`](https://docs.nestjs.com/application/task-scheduling.md).
- Running a scheduled job on one instance, and locks: [`@nestjs/locks`](https://docs.nestjs.com/reliability/locks.md). Processes that take days: [`@nestjs/workflows`](https://docs.nestjs.com/reliability/workflows.md).
- Language models, tools and agents: [`@nestjs/ai`](https://docs.nestjs.com/ai/overview.md). MCP servers: [`@nestjs/mcp`](https://docs.nestjs.com/mcp/overview.md).

Validation works with Zod, Valibot, ArkType or any other Standard Schema library, with no classes or decorator metadata: `StandardSchemaValidationPipe` with `@Body({ schema })` or `@Param('id', { schema })` (https://docs.nestjs.com/application/validation.md). `class-validator` still works, through `ValidationPipe`.

`NodeAdapter` from `@nestjs/platform-node` is the fastest HTTP adapter, ahead of Fastify (https://docs.nestjs.com/http/performance.md).

A route handler can return a web `Response`, a `ReadableStream` or an async generator, and Nest streams it as it's produced (https://docs.nestjs.com/http/streaming-responses.md).

Nest's packages are ESM only, and this project is ESM too: relative imports end in `.js`, `__dirname` doesn't exist (use `import.meta.dirname`), and tests run on Vitest, so mocks are `vi.fn()`, not `jest.fn()`.

In this project, `src/main.ts` creates the app and listens on `PORT` (3000 by default), `src/app.module.ts` is the root module that imports the others, and `AppController` and `AppService` are samples. Unit tests sit beside the code as `*.spec.ts` and the e2e test is in `test/`; Vitest runs them (`npm test`, `npm run test:e2e`).

When a task says how to test, follow it. When it says nothing, cover the behaviour you change with focused tests rather than adding broad e2e suites.

## Production data: NestJS Observe

This app's production telemetry - traces, errors, logs and metrics - goes to [NestJS Observe](https://observe.nestjs.com). Until `ObserveModule` is registered in `src/app.module.ts`, nothing is sent: `npx @nestjs/observe link` sets it up in one step - it installs `@nestjs/observe`, wires it into the app, and writes the key pair (`OBSERVE_APP_KEY`, `OBSERVE_APP_SECRET`) to `.env`.

When a task depends on how the app behaves in production - an error users hit, a slow endpoint, a failing job, whether a release made things worse - work from that data, not from the code alone:

- The Observe MCP server answers those questions directly: errors with their traces and logs, slow operations, jobs, and what a release changed (`find_regressions`, `diff_release`). It is included on the Pro plan and above. In Claude Code: `claude mcp add observe --transport http https://observe-api.nestjs.com/mcp`, and the client opens a browser to approve. Other clients: https://www.observe.nestjs.com/documentation/mcp
- Without it, the user can open the request or error in the Observe dashboard and click **Copy agent prompt**, which hands over that page's trace, stack and logs as text.

## Overall Directory Structure

```
vtvcab-ott-api/
├── prisma/
│   ├── migrations/              # Database schema migration history
│   ├── schema.prisma            # Defines the 6 database tables
│   └── seed.ts                  # Seed script for sample data (Admin, categories, sample channels)
├── src/
│   ├── common/                  # System-wide shared components (business-agnostic)
│   │   ├── constants/           # Constants (cache keys, queue names...)
│   │   ├── decorators/          # Custom decorators (@CurrentUser(), @Roles()...)
│   │   ├── dto/                 # Shared pagination DTOs (PaginationQueryDto, PaginatedResponseDto)
│   │   ├── filters/             # Global Exception Filter (standardizes error JSON responses)
│   │   ├── guards/              # JwtAuthGuard, RolesGuard
│   │   ├── interceptors/        # LoggingInterceptor, TransformResponseInterceptor
│   │   └── utils/               # Pure utility functions (slug generation, password hashing...)
│   │
│   ├── config/                  # Manage & validate environment variables (.env)
│   │   ├── app.config.ts
│   │   ├── database.config.ts
│   │   ├── jwt.config.ts
│   │   └── redis.config.ts
│   │
│   ├── infrastructure/          # External infrastructure connections (Database, Cache, Logger)
│   │   ├── database/            # PrismaService & PrismaModule (Global)
│   │   ├── redis/               # RedisService & RedisModule (Cache, rate limiting, view counting)
│   │   └── logger/              # Winston/Pino structured logging configuration
│   │
│   ├── modules/                 # Core application: Organized by business domain
│   │   ├── auth/                # Register, login, refresh token, logout
│   │   ├── users/               # User profile management, password change, authorization
│   │   ├── categories/          # Category management (Sports, Movies...)
│   │   ├── channels/            # Live TV channel management
│   │   ├── epg/                 # Electronic Program Guide (EPG) management & lookup
│   │   ├── vod/                 # Video on Demand management (CRUD, filtering, Redis view counting)
│   │   └── watchlist/           # User favorite videos list
│   │
│   ├── app.module.ts            # Root module wiring all sub-modules together
│   └── main.ts                  # Application entry point (configures ValidationPipe, Helmet, CORS, Swagger)
│
├── test/                        # Integration / E2E tests (Supertest + Jest)
├── .env.example                 # Template file for required environment variables
├── docker-compose.yml           # Runs Postgres, Redis (and App in Week 4)
├── Dockerfile                   # Containerizes the application
└── package.json
```

## Standard Structure Inside a Feature Module

```
src/modules/vod/
├── dto/                         # Data Transfer Objects (Input validation & Swagger docs)
│   ├── create-vod.dto.ts
│   ├── update-vod.dto.ts
│   └── query-vod.dto.ts         # Extends PaginationQueryDto, adds category and status filters
├── entities/                    # Return type definitions or Prisma mappings
│   └── vod.entity.ts
├── vod.controller.ts            # Receives HTTP requests, calls Service, and returns HTTP responses
├── vod.service.ts               # Handles all business logic, interacts with Prisma & Redis
├── vod.service.spec.ts          # Unit tests for VodService (co-located with source file for easy lookup)
└── vod.module.ts                # Declares Controller, Service, and imports related modules
```

## Coding Conventions

- Always write code comments (inline comments, JSDoc/TSDoc, and block explanations) in Vietnamese (`tiếng Việt`) to explain the purpose and logic of code snippets.
