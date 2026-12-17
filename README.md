# Side Projects

Side Projects helps developers pick up their side projects where they left off. Connect a GitHub repository, leave a note to future self, and get an AI-generated re-entry summary built from recent commits, diffs, and project context — without spending 30 minutes re-reading old commit messages.

| Dashboard | Sticky notes |
| --- | --- |
| ![Project dashboard](public/dashboard.png) | ![Sticky note editor](public/notes.png) |
| **AI summary** | **GitHub sync** |
| ![AI summary view](public/summary.png) | ![GitHub sync status](public/github.png) |

## Features

- **Authentication & profile** — email/password sign-up and login with JWT access tokens and rotating refresh tokens stored in HTTP-only cookies. Update your profile and upload/crop a profile picture.
- **Dashboard** — view all projects with commit counts, total projects/commits, your most-worked project, and quick project search.
- **Projects** — create, edit, and delete projects. Each project title is unique per user (case-insensitive).
- **Project groups** — bundle related projects (for example a backend and frontend repo) into one group with its own detail page and combined commit count. Each project belongs to at most one group; deleting a group keeps its projects.
- **Todos** — per-project todos with `todo`, `in_progress`, and `done` statuses, optional deadlines, search, status filtering, and sorting by newest or nearest deadline.
- **Sticky notes** — keep a per-project "note to future self" that feeds into the AI summary.
- **GitHub App integration** — install the GitHub App, list accessible repositories, connect one repository per project, sync commit history, and browse persisted commits.
- **AI summaries** — generate a re-entry summary from the latest work session (commits, diffs, README, dependency manifest, and your latest note) using OpenRouter. Summaries are cached when nothing changed since the last one, and manual generation is rate-limited per user/project per day.
- **API documentation** — OpenAPI specification in [`docs/v1/docs/openapi.yaml`](docs/v1/docs/openapi.yaml).

## Tech stack

- [Next.js 16](https://nextjs.org) (App Router) with React 19 and TypeScript
- PostgreSQL with [Prisma 7](https://www.prisma.io) (`@prisma/adapter-pg`)
- Tailwind CSS 4
- [Zod](https://zod.dev) for request validation
- `jose` for JWTs and `bcryptjs` for password hashing
- [Octokit](https://github.com/octokit) GitHub App integration
- [OpenRouter](https://openrouter.ai) SDK for AI summaries
- [Cloudinary](https://cloudinary.com) for image uploads
- [Vitest](https://vitest.dev) with Testcontainers for integration tests

## Getting started

### Prerequisites

- Node.js 24 (the version used in CI)
- PostgreSQL
- A [GitHub App](https://docs.github.com/apps/creating-github-apps) with repository read access
- An OpenRouter API key
- A Cloudinary account
- Docker (only for running integration tests)

### Setup

1. Install dependencies:

   ```bash
   npm install
   ```

2. Copy the example environment file and fill in the values:

   ```bash
   cp .env.example .env
   ```

   | Variable | Purpose |
   | --- | --- |
   | `DATABASE_URL` | PostgreSQL connection string |
   | `JWT_SECRET` | Secret used to sign JWT access tokens (HS256) |
   | `GH_APP_ID`, `GH_PRIVATE_KEY`, `GH_APP_SLUG`, `GH_CLIENT_ID`, `GH_CLIENT_SECRETS` | GitHub App credentials |
   | `STATE_SECRET` | Secret used to sign the GitHub OAuth state parameter |
   | `APP_BASE_URL` | Public base URL of the app, used for GitHub callbacks |
   | `OPENROUTER_API_KEY`, `OPENROUTER_MODEL` | OpenRouter credentials and model used for summaries |
   | `SUMMARY_DAILY_LIMIT` | Maximum manual summary generations per user/project per day (default `10`) |
   | `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Cloudinary credentials for image uploads |
   | `CRON_SECRET` | Secret that authorizes Vercel Cron requests, sent as `Authorization: Bearer <CRON_SECRET>` |

3. Set up the database schema. You can apply the SQL schema used by the test suite:

   ```bash
   psql "$DATABASE_URL" -f docs/v1/api/schema.sql
   ```

   Alternatively, push the Prisma schema:

   ```bash
   npx prisma db push --config prisma7.config.ts
   ```

4. Start the development server:

   ```bash
   npm run dev
   ```

5. Open [http://localhost:3000](http://localhost:3000).

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the Next.js development server |
| `npm run build` | Build the production application |
| `npm run start` | Start the production server |
| `npm run lint` | Run ESLint |
| `npm run lint:api` | Validate the OpenAPI document with Redocly |
| `npm test` | Run unit tests |
| `npm run test:watch` | Run unit tests in watch mode |
| `npm run test:integration` | Run integration tests (requires Docker) |
| `npm run test:all` | Run unit and integration tests |
| `npm run test:coverage` | Run unit tests with coverage |
| `npm run test:coverage:all` | Run all tests with coverage |

## Cron jobs

[`vercel.json`](vercel.json) schedules `GET /api/cron/github-sync` once a day at **00:00 UTC** (`0 0 * * *`). The route syncs commits for every active GitHub connection. Connections in an error state are skipped until the user reconnects GitHub.

Set `CRON_SECRET` in the Vercel project's environment variables. Vercel sends it automatically as `Authorization: Bearer <CRON_SECRET>` when invoking the cron job, and the route rejects requests without it. Cron jobs only run for production deployments.

To trigger the route locally:

```bash
curl -H "Authorization: Bearer $CRON_SECRET" http://localhost:3000/api/cron/github-sync
```

The route processes connections with bounded concurrency and has a 60-second execution limit.

## Testing

Unit tests live in `test/unit/` and do not require a database or Docker.

Integration tests live in `test/integration/`. They use Testcontainers to start a temporary `postgres:16-alpine` instance, load [`docs/v1/api/schema.sql`](docs/v1/api/schema.sql), and exercise the API routes end to end. Docker must be running:

```bash
npm run test:integration
```

The CI workflow (`.github/workflows/ci.yml`) runs ESLint, OpenAPI linting, a production build, and the full test suite on Node.js 24.

## API overview

All API routes live under `app/api/` and return JSON unless noted. Authentication is cookie-based: protected endpoints read the `access_token` cookie, and `POST /api/auth/refresh` exchanges the `refresh_token` cookie for a new access token.

| Area | Endpoints |
| --- | --- |
| Auth | `POST /api/auth/signup`, `POST /api/auth/login`, `POST /api/auth/logout`, `POST /api/auth/refresh`, `GET`/`PATCH /api/auth/me` |
| Projects | `GET`/`POST /api/projects`, `GET`/`PATCH`/`DELETE /api/projects/{project_id}` |
| Project groups | `GET`/`POST /api/project-groups`, `GET`/`PATCH`/`DELETE /api/project-groups/{group_id}`, `POST`/`DELETE /api/project-groups/{group_id}/projects/{project_id}` |
| Sticky notes | `GET`/`POST /api/projects/{project_id}/sticky-notes`, `PATCH`/`DELETE /api/sticky-notes/{id}` |
| Todos | `GET`/`POST /api/projects/{project_id}/todos`, `PATCH`/`DELETE /api/todos/{id}` |
| Summaries | `GET /api/projects/{project_id}/summaries`, `GET .../summaries/latest`, `POST .../summaries/prepare`, `POST .../summaries/generate` |
| GitHub | `POST /api/github/installation-url`, `GET /api/github/repos`, `GET /api/github/callback`, `GET`/`POST`/`DELETE /api/projects/{project_id}/github-connection`, `POST .../github-connection/sync`, `GET .../github-connection/commits` |
| Stats | `GET /api/stats` |
| Upload | `POST /api/upload`, `DELETE /api/upload/{public_id}` |

See [`docs/v1/docs/openapi.yaml`](docs/v1/docs/openapi.yaml) for request/response schemas and error envelopes, and [`docs/v1/docs/pseudo_api_spec.md`](docs/v1/docs/pseudo_api_spec.md) for the longer-form design notes.

## Project structure

```text
app/
  (auth)/             Login and registration pages
  (client)/           Authenticated pages: home, projects, settings
  api/                Route handlers for all API endpoints
components/           UI components grouped by feature
services/             Business logic and database access
lib/                  Shared utilities (auth, Prisma, GitHub, OpenRouter, Cloudinary, etc.)
validators/           Zod request validation
types/                Shared TypeScript types
prisma/               Prisma schema and generated client
docs/v1/              API spec, SQL schema, and design documents
test/
  unit/               Unit tests
  integration/        API integration tests with Testcontainers
proxy.ts              Route protection, auth redirects, and token refresh
```
