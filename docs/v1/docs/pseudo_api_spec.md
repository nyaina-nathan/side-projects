# API Specification — Side Projects App

Base URL: `/api`
Auth: JWT Bearer access token (`Authorization: Bearer <access_token>`) unless noted as public. Access tokens are short-lived; refresh tokens are persisted in the database and exchanged via `POST /api/auth/refresh`.
Content type: `application/json` for all requests/responses.

All timestamps are ISO 8601 / `timestamptz`. All IDs are UUIDs.

---

## 1. Auth

### `POST /api/auth/signup`
Public.

**Request**
```json
{
  "email": "dev@example.com",
  "password": "plaintext-password",
  "full_name": "Ada Dev",
  "username": "adadev",
  "bio": "Building small things.",
  "profile_picture_url": "https://example.com/avatars/ada.png"
}
```

`email`, `password`, `full_name`, and `username` are all required. `password` must be at least 8 characters. `bio` and `profile_picture_url` are optional and default to `null`.

**Response `201`**
```json
{
  "user": {
    "id": "uuid",
    "email": "dev@example.com",
    "full_name": "Ada Dev",
    "username": "adadev",
    "bio": "Building small things.",
    "profile_picture_url": "https://example.com/avatars/ada.png",
    "created_at": "2026-09-14T10:00:00Z"
  },
  "access_token": "jwt-access-token",
  "refresh_token": "opaque-refresh-token"
}
```

**Errors:** `409` email already in use, `422` invalid input.

---

### `POST /api/auth/login`
Public.

**Request**
```json
{ "email": "dev@example.com", "password": "plaintext-password" }
```

**Response `200`**
```json
{ "user": { "...": "same shape as signup" }, "access_token": "jwt-access-token", "refresh_token": "opaque-refresh-token" }
```

**Errors:** `401` invalid credentials.

---

### `POST /api/auth/refresh`
Public — reads the `refresh_token` cookie. No request body.

**Response `200`** (not rotated)
```json
{ "access_token": "new-jwt-access-token" }
```

**Response `200`** (rotated — when the refresh token is within 24 hours of expiring)
```json
{ "access_token": "new-jwt-access-token", "refresh_token": "new-opaque-refresh-token" }
```

Refresh tokens are persisted in the `refresh_tokens` table. A request is valid only if the token exists, has status `active`, and is not past `validity_end`. A fresh access token is always issued. The refresh token is rotated only when it is within 24 hours of expiring: the old row is marked `revoked` and a new row is issued. When it is not rotated, the existing `refresh_token` cookie is left untouched. On `401` both auth cookies are cleared.

**Errors:** `401` missing/invalid/expired/revoked refresh token.

---

### `POST /api/auth/logout`
Public — reads the `refresh_token` cookie. No request body.

**Response `200`**
```json
{ "ok": true }
```

Revokes the refresh token: the matching `refresh_tokens` row with status `active` is marked `revoked`. Both auth cookies (`access_token` and `refresh_token`) are always cleared. Idempotent: missing, unknown, expired or already revoked tokens do not cause an error — the response is always `200`.

---

### `GET /api/auth/me`
Auth required — reads the `access_token` cookie, verifies it, and returns the user identified by its `sub` claim.

**Response `200`**
```json
{ "id": "uuid", "email": "dev@example.com", "full_name": "Ada Dev", "username": "adadev", "bio": null, "profile_picture_url": null }
```

---

### `PATCH /api/auth/me`
Auth required — reads the `access_token` cookie. Partially updates the authenticated user's profile. All fields are optional, but **at least one field is required**.

**Request** (partial)
```json
{
  "full_name": "Ada Lovelace",
  "username": "ada",
  "bio": "Building small things.",
  "profile_picture_url": "https://example.com/avatars/ada.png"
}
```

`full_name` and `username` are trimmed before use and must be non-empty. If another user already has the requested `username` (case-insensitive), the request fails with `409`. Omitting a field leaves it unchanged. `bio` and `profile_picture_url` can be cleared: an empty string is stored as-is, and `null` is stored as `NULL`.

**Response `200`** — updated user profile.
```json
{ "id": "uuid", "email": "dev@example.com", "full_name": "Ada Lovelace", "username": "ada", "bio": "Building small things.", "profile_picture_url": "https://example.com/avatars/ada.png" }
```

**Errors:** `409` username already taken, `422` invalid input or no fields provided.

---

## 2. Projects

### `GET /api/projects`
Auth required — reads the `access_token` cookie. Lists the authenticated user's projects, newest first (`created_at` desc).

**Query params:** `?limit=20&offset=0&title=side`

`limit` and `offset` default to `20` and `0`; invalid values fall back to those defaults. `title` is optional and performs a case-insensitive partial match on the project title.

**Response `200`**
```json
{
  "projects": [
    {
      "id": "uuid",
      "title": "My side project",
      "description": "...",
      "created_at": "2026-09-14T10:00:00Z",
      "updated_at": "2026-09-14T10:00:00Z",
      "has_github_connection": true,
      "group": { "id": "uuid", "title": "Study Buddy" }
    }
  ],
  "total": 4
}
```

Each project's `group` is either `{ id, title }` for its project group or `null` when it is ungrouped.

---

### `POST /api/projects`
Auth required — reads the `access_token` cookie.

**Request**
```json
{ "title": "My side project", "description": "optional" }
```

`title` is trimmed before use. If the user already has a project with the same title (case-insensitive exact match), the request fails with `409`.

**Response `201`** — single project object (same shape as above, minus `has_github_connection`).

---

### `GET /api/projects/{project_id}`
Auth required — reads the `access_token` cookie. Returns the project plus its latest summary and connection status inline, since this is the "open project" screen.

**Response `200`**
```json
{
  "id": "uuid",
  "title": "My side project",
  "description": "...",
  "created_at": "2026-09-14T10:00:00Z",
  "updated_at": "2026-09-14T10:00:00Z",
  "group": { "id": "uuid", "title": "Study Buddy" },
  "github_connection": {
    "connected": true,
    "repo_owner": "adadev",
    "repo_name": "myproject",
    "status": "active",
    "last_synced_at": "2026-09-14T09:00:00Z"
  },
  "latest_summary": {
    "id": "uuid",
    "content": "...",
    "created_at": "2026-09-14T09:05:00Z"
  }
}
```

**Errors:** `403` not the project owner, `404` not found.

---

### `PATCH /api/projects/{project_id}`
Auth required — reads the `access_token` cookie. Partially updates the project.

**Request** (partial)
```json
{ "title": "Renamed project" }
```

`title` is trimmed and must be unique per user (case-insensitive), otherwise `409`. An empty string `description` clears it; omitting `description` leaves it unchanged. At least one field is required.

**Response `200`** — updated project object.

---

### `DELETE /api/projects/{project_id}`
Auth required — reads the `access_token` cookie. Cascades to sticky notes, todos, summaries, the GitHub connection, and any project group membership.

**Response `204`**

---

## 3. Project Groups

Project groups bundle related projects that live in separate repositories (for example a backend and a frontend). A group belongs to one user and can hold many projects. **A project can belong to at most one group.** Deleting a group removes its memberships but leaves the projects intact; deleting a project removes its membership.

Groups are stored in `project_groups` and memberships in `project_group_projects` (`group_id`, `project_id`, `added_at`, with `project_id` unique).

### `GET /api/project-groups`
Auth required — reads the `access_token` cookie. Lists the authenticated user's groups, newest first (`created_at` desc).

**Query params:** `?limit=20&offset=0&title=web`

`limit` and `offset` default to `20` and `0`; invalid values fall back to those defaults. `title` is optional and performs a case-insensitive partial match on the group title.

**Response `200`**
```json
{
  "groups": [
    {
      "id": "uuid",
      "title": "Study Buddy",
      "description": "Backend and frontend repos.",
      "created_at": "2026-09-14T10:00:00Z",
      "updated_at": "2026-09-14T10:00:00Z",
      "project_count": 2,
      "total_commit_count": 45
    }
  ],
  "total": 1
}
```

### `POST /api/project-groups`
Auth required — reads the `access_token` cookie.

**Request**
```json
{ "title": "Study Buddy", "description": "Backend and frontend repos." }
```

`title` is trimmed before use. If the user already has a group with the same title (case-insensitive exact match), the request fails with `409`.

**Response `201`** — single group base object (`id`, `title`, `description`, `created_at`, `updated_at`).

**Errors:** `409` duplicate title, `422` invalid input.

### `GET /api/project-groups/{group_id}`
Auth required — reads the `access_token` cookie. Returns the group plus its member projects and their combined commit count.

**Response `200`**
```json
{
  "id": "uuid",
  "title": "Study Buddy",
  "description": "Backend and frontend repos.",
  "created_at": "2026-09-14T10:00:00Z",
  "updated_at": "2026-09-14T10:00:00Z",
  "projects": [
    {
      "id": "uuid",
      "title": "study-buddy-api",
      "description": "...",
      "created_at": "2026-09-14T10:00:00Z",
      "updated_at": "2026-09-14T10:00:00Z",
      "has_github_connection": true,
      "group": { "id": "uuid", "title": "Study Buddy" },
      "commit_count": 30
    }
  ],
  "total_commit_count": 30
}
```

**Errors:** `403` not the group owner, `404` not found.

### `PATCH /api/project-groups/{group_id}`
Auth required — reads the `access_token` cookie. Partially updates the group.

**Request** (partial)
```json
{ "title": "Renamed group" }
```

`title` is trimmed and must be unique per user (case-insensitive), otherwise `409`. An empty string `description` clears it; omitting `description` leaves it unchanged. At least one field is required.

**Response `200`** — updated group base object.

### `DELETE /api/project-groups/{group_id}`
Auth required — reads the `access_token` cookie. Removes the group and its memberships; the projects themselves remain.

**Response `204`**

### `POST /api/project-groups/{group_id}/projects/{project_id}`
Auth required — reads the `access_token` cookie. Adds one of the user's projects to the group. No request body.

**Response `201`**
```json
{
  "group_id": "uuid",
  "project_id": "uuid",
  "added_at": "2026-09-14T10:05:00Z"
}
```

**Errors:** `403` group or project belongs to another user, `404` group or project not found, `409` the project already belongs to this or another group.

### `DELETE /api/project-groups/{group_id}/projects/{project_id}`
Auth required — reads the `access_token` cookie. Removes the project from the group; the project itself is not deleted.

**Response `204`**

**Errors:** `403` group or project belongs to another user, `404` group or project not found, or the project is not in this group.

---

## 4. Sticky Notes

### `GET /api/projects/{project_id}/sticky-notes`
Auth required — reads the `access_token` cookie. Returns the project's sticky notes, newest first (`created_at` desc).

**Response `200`**
```json
{
  "sticky_notes": [
    { "id": "uuid", "content": "check auth edge case", "created_at": "...", "updated_at": "..." }
  ]
}
```

### `POST /api/projects/{project_id}/sticky-notes`
Auth required — reads the `access_token` cookie.

**Request**
```json
{ "content": "remember to fix the webhook retry" }
```

**Response `201`** — single sticky note object.

### `PATCH /api/sticky-notes/{id}`
Auth required — reads the `access_token` cookie. `content` is trimmed and replaces the existing value.

**Request**
```json
{ "content": "updated text" }
```

**Response `200`** — updated sticky note object.

### `DELETE /api/sticky-notes/{id}`
Auth required — reads the `access_token` cookie.

**Response `204`**

---

## 5. Todos

Todos belong to a project and have a `status` of `todo`, `in_progress`, or `done`. `deadline` is an optional calendar date (`YYYY-MM-DD`) with no time or timezone.

### `GET /api/projects/{project_id}/todos`
Auth required — reads the `access_token` cookie. Returns matching todos with per-status counts.

**Query params:**
- `status` — optional: `todo`, `in_progress`, or `done`. Omit for all statuses.
- `q` — optional, trimmed, max 200 characters. Case-insensitive partial match on title and description.
- `sort` — optional: `newest` (default, creation date descending) or `deadline` (nearest first, undated todos last).

`counts` includes every status. Counts respect `q` but ignore `status`, so each count is the number of search matches under that status tab. Invalid query values return `422`.

**Response `200`**
```json
{
  "todos": [
    {
      "id": "uuid",
      "title": "Fix auth redirect",
      "description": "Check the stale cookie path.",
      "status": "in_progress",
      "deadline": "2026-09-20",
      "created_at": "...",
      "updated_at": "..."
    }
  ],
  "counts": { "all": 3, "todo": 1, "in_progress": 1, "done": 1 }
}
```

### `POST /api/projects/{project_id}/todos`
Auth required — reads the `access_token` cookie. Creates a todo in `todo` status.

**Request**
```json
{
  "title": "Fix auth redirect",
  "description": "Check the stale cookie path.",
  "deadline": "2026-09-20"
}
```

`title` is required, trimmed, and 1–200 characters. `description` (max 2,000 characters) and `deadline` are optional and may be `null`. A past deadline is allowed.

**Response `201`** — single todo object.

### `PATCH /api/todos/{id}`
Auth required — reads the `access_token` cookie. Partially updates `title`, `description`, `status`, or `deadline`. At least one field is required.

Omitting a field leaves it unchanged. Sending `null` for `description` or `deadline` clears it; an empty description string also clears it. Status may move directly between any of the three values. Invalid dates, statuses, or empty bodies return `422`.

**Request**
```json
{ "status": "done", "deadline": null }
```

**Response `200`** — updated todo object.

### `DELETE /api/todos/{id}`
Auth required — reads the `access_token` cookie.

**Response `204`**

---

## 6. Summaries

Summaries are a history log (one row per regeneration). The app always shows the latest one; older ones are kept for reference.

### `GET /api/projects/{project_id}/summaries`
Paginated history, newest first.

**Query params:** `?limit=10&offset=0`

**Response `200`**
```json
{
  "summaries": [
    { "id": "uuid", "content": "...", "created_at": "2026-09-14T09:05:00Z" }
  ],
  "total": 6
}
```

### `GET /api/projects/{project_id}/summaries/latest`

**Response `200`** — single summary object, or `204` if none generated yet.

### `POST /api/projects/{project_id}/summaries/regenerate`
Manually triggers a re-check: pulls new commits since `last_synced_sha`, and if anything changed (new commits or a new/edited sticky note since the last summary), generates and inserts a new summary row. If nothing changed, returns the existing latest summary without generating a new one.

Subject to a daily rate limit on manual triggers (server-enforced backstop against spam).

**Response `200`** (new summary generated)
```json
{ "regenerated": true, "summary": { "id": "uuid", "content": "...", "created_at": "..." } }
```

**Response `200`** (nothing changed, cached one returned)
```json
{ "regenerated": false, "summary": { "id": "uuid", "content": "...", "created_at": "..." } }
```

**Errors:** `409` no GitHub connection on this project, `429` daily manual-trigger limit reached.

---

## 7. GitHub Integration

Uses a GitHub App (installation-based), not a plain OAuth App — see schema notes. The install step is the one user-facing "permission ask"; everything after is silent, server-side token minting.

### `GET /api/projects/{project_id}/github-connection`
Current connection status for a project.

**Response `200`**
```json
{
  "connected": true,
  "repo_owner": "adadev",
  "repo_name": "myproject",
  "default_branch": "main",
  "status": "active",
  "last_synced_sha": "a1b2c3d",
  "last_synced_at": "2026-09-14T09:00:00Z",
  "connected_at": "2026-09-01T12:00:00Z"
}
```

**Response `200`** (not connected)
```json
{ "connected": false }
```

---

### `POST /api/projects/{project_id}/github-connection`
Connects one of the user's authorized repositories (from `GET /api/github/repos`) to the project. Verifies the repository belongs to the user's GitHub installation, then creates or updates the project's `github_connections` row (`id_user` is the connection owner). Switching to a different repository clears the project's previously synced commits, then the full commit history is fetched and stored immediately.

**Request body**
```json
{ "repo_full_name": "adadev/myproject" }
```

**Response `201`** — the project's connection status (same shape as the GET above).

**Errors:** `409` the user has no GitHub installation or the repo is not authorized, `502` GitHub authentication failed.

---

### `POST /api/github/installation-url`
Generates the GitHub App install/authorize URL for the frontend to redirect the user to. Encodes `user_id` into a signed `state` param so the callback can associate the installation with the right user.

**Response `200`**
```json
{ "install_url": "https://github.com/apps/your-app/installations/new?state=signed-state-token" }
```

---

### `GET /api/github/repos`
Lists every repository the authenticated user's GitHub App installation has access to.

**Response `200`**
```json
{
  "repos": [
    {
      "id": 123456789,
      "name": "myproject",
      "full_name": "adadev/myproject",
      "owner": "adadev",
      "private": false,
      "default_branch": "main",
      "html_url": "https://github.com/adadev/myproject",
      "description": "A side project",
      "updated_at": "2026-09-14T09:00:00Z"
    }
  ]
}
```

**Errors:** `409` no GitHub installation for the user, `502` GitHub authentication failed.

---

### `GET /api/github/callback`
Public — GitHub redirects here after the user completes the install flow. Not called directly by the frontend.

**Query params:** `installation_id`, `state` (from above), `setup_action`

Verifies `state`, checks that the `user_id` it carries matches the authenticated user, and confirms the installation is accessible to the GitHub App. On success, stores the installation on the user row (`github_installation_id`, `github_connected_at`). Project-level `github_connections` are linked separately once a repo is chosen.

**Response:** `302` redirect to the app home page (`/{frontend_url}/home`), whether the callback succeeds or fails.

---

### `POST /api/projects/{project_id}/github-connection/sync`
Manual "refresh now" — mints a fresh installation token, refetches the repository's commit history, and replaces the project's stored commits with the fresh set (updating the connection's sync metadata). Does **not** by itself generate a summary; pair with `/summaries/regenerate` on the frontend, or have this endpoint call it internally if you want one button to do both (recommend deciding this once the frontend flow is designed).

**Response `200`**
```json
{ "new_commits": 3, "last_synced_sha": "e4f5g6h", "last_synced_at": "2026-09-14T09:10:00Z" }
```

**Errors:** `409` no connection, `401`/`403` installation revoked or suspended on GitHub's side (also flips `status` to `error`/`revoked` server-side).

---

### `GET /api/projects/{project_id}/github-connection/commits`
Reads commits already persisted for the project (populated by the connect flow and `.../sync`), newest first, with a stable tie-break on SHA.

**Query params:** `?page=1` (default `1`), `?perPage=20` (default `20`, server max `100`)

**Response `200`**
```json
{
  "commits": [
    {
      "id": "uuid",
      "sha": "a1b2c3d4e5...",
      "message": "Fix webhook retry",
      "author_name": "Ada Dev",
      "author_username": "adadev",
      "authored_at": "2026-09-14T08:30:00Z",
      "url": "https://github.com/adadev/myproject/commit/a1b2c3d",
      "created_at": "2026-09-14T09:00:00Z"
    }
  ],
  "meta": {
    "page": 1,
    "perpage": 20,
    "total": 1,
    "totalPage": 1
  }
}
```

**Errors:** `409` no GitHub connection on this project.

---

### `DELETE /api/projects/{project_id}/github-connection`
Disconnects. Does not uninstall the GitHub App on GitHub's side (the user does that from their GitHub settings if they want to fully revoke) — removes the local connection row and the project's synced commits so the project stops syncing.

**Response `204`**

---

## 8. Common Error Shape

All error responses follow the same envelope:

```json
{
  "error": {
    "title": "Not Found",
    "status": 404,
    "message": "Project not found",
    "origin": "projects"
  }
}
```

| Field | Meaning |
|---|---|
| `title` | Short, human-readable headline for the error. |
| `status` | HTTP status code. Mirrors the response status. |
| `message` | Specific, client-safe description of what went wrong. |
| `origin` | Internal source of the error (e.g. `auth`, `projects`, `server`) for debugging. |

Errors thrown as an `AppError` are serialized by the shared route-handler wrapper in `lib/handler.ts`. Unknown/unexpected errors are logged server-side and returned as a generic `500` (`origin: "server"`) without leaking internal details.

| Status | Meaning |
|---|---|
| 400 | Malformed request |
| 401 | Missing/invalid/expired token |
| 403 | Authenticated but not authorized for this resource |
| 404 | Resource not found |
| 409 | Conflict (e.g. duplicate email, missing prerequisite connection) |
| 422 | Validation error |
| 429 | Rate limited |
| 500 | Server error |

---

## Open questions for later

- Should `/github-connection/sync` auto-trigger `/summaries/regenerate`, or should the frontend call both explicitly?
- Refresh token storage: decided — persisted in the `refresh_tokens` table, returned in the auth response bodies, and rotated on every use.
- Summary history: is it ever shown to the user in the UI, or purely internal? Affects whether `GET /api/projects/{project_id}/summaries` needs to be public-facing polish or just an admin/debug route.
