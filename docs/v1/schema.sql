-- Active: 1789372846967@@127.0.0.1@5432@side_projects
-- ============================================================
-- Side Projects App - Database Schema
-- ============================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto"; -- for gen_random_uuid()

-- ============================================================
-- users
-- ============================================================
CREATE TABLE IF NOT EXISTS users (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email           VARCHAR(255) NOT NULL UNIQUE,
    full_name       VARCHAR(255),
    username        VARCHAR(255),
    password_hash   TEXT NOT NULL,
    github_installation_id VARCHAR(20),
    github_connected_at TIMESTAMPTZ,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============================================================
-- refresh_tokens (persisted refresh tokens, rotated on use)
-- ============================================================
CREATE TABLE IF NOT EXISTS refresh_tokens (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    id_user         UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    value           TEXT NOT NULL UNIQUE,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    validity_end    TIMESTAMPTZ NOT NULL,
    status          VARCHAR(20) NOT NULL DEFAULT 'active'
                     CHECK (status IN ('active', 'revoked', 'expired'))
);

CREATE INDEX IF NOT EXISTS idx_refresh_tokens_id_user ON refresh_tokens(id_user);

-- ============================================================
-- projects
-- ============================================================
CREATE TABLE IF NOT EXISTS projects (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id         UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title           VARCHAR(255) NOT NULL,
    description     TEXT,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_projects_user_id ON projects(user_id);

-- case-insensitive unique project title per user
CREATE UNIQUE INDEX IF NOT EXISTS idx_projects_user_id_lower_title
    ON projects (user_id, lower(title));

-- ============================================================
-- summary (history log - one row per regeneration)
-- ============================================================
CREATE TABLE IF NOT EXISTS summary (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id      UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    content         TEXT NOT NULL,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_summary_project_id_created_at ON summary(project_id, created_at DESC);

-- ============================================================
-- sticky_notes (simple for now, layout handled on front-end)
-- ============================================================
CREATE TABLE IF NOT EXISTS sticky_notes (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id      UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    content         TEXT NOT NULL,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_sticky_notes_project_id ON sticky_notes(project_id);

-- ============================================================
-- github_connections (one connection per project for V1)
-- ============================================================
CREATE TABLE IF NOT EXISTS github_connections (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    id_user UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    project_id          UUID NOT NULL UNIQUE REFERENCES projects(id) ON DELETE CASCADE,
    repo_owner          VARCHAR(255) NOT NULL,
    repo_name           VARCHAR(255) NOT NULL,
    default_branch      VARCHAR(255) NOT NULL DEFAULT 'main',
    last_synced_sha     VARCHAR(255),
    last_synced_at      TIMESTAMPTZ,
    connected_by_user_id UUID NOT NULL REFERENCES users(id),
    connected_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
    status              VARCHAR(20) NOT NULL DEFAULT 'active'
                         CHECK (status IN ('active', 'revoked', 'error'))
);

CREATE INDEX IF NOT EXISTS idx_github_connections_connected_by_user_id ON github_connections(connected_by_user_id);
-- ============================================================
-- commits (synced from the project's GitHub connection)
-- ============================================================
CREATE TABLE IF NOT EXISTS commits (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id      UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    sha             VARCHAR(40) NOT NULL,
    message         TEXT NOT NULL,
    author_name     VARCHAR(255),
    author_username VARCHAR(255),
    authored_at     TIMESTAMPTZ NOT NULL,
    url             TEXT NOT NULL,
    additions       INTEGER,
    deletions       INTEGER,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),

    UNIQUE (project_id, sha)
);

CREATE INDEX IF NOT EXISTS idx_commits_project_authored
    ON commits (project_id, authored_at DESC);

-- ============================================================
-- updated_at auto-touch trigger (users, projects, sticky_notes)
-- ============================================================
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_users_updated_at ON users;
CREATE TRIGGER trg_users_updated_at
    BEFORE UPDATE ON users
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS trg_projects_updated_at ON projects;
CREATE TRIGGER trg_projects_updated_at
    BEFORE UPDATE ON projects
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS trg_sticky_notes_updated_at ON sticky_notes;
CREATE TRIGGER trg_sticky_notes_updated_at
    BEFORE UPDATE ON sticky_notes
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();
