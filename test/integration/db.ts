import { Pool } from "pg";

let pool: Pool | undefined;

function getPool(): Pool {
  if (!pool) {
    pool = new Pool({ connectionString: process.env.DATABASE_URL });
  }

  return pool;
}

export function truncateAll(): Promise<unknown> {
  return getPool().query(
    "TRUNCATE users, projects, project_groups, project_group_projects, sticky_notes, todos, refresh_tokens, summary, commits, github_connections RESTART IDENTITY CASCADE",
  );
}

export async function closePool(): Promise<void> {
  if (pool) {
    await pool.end();
    pool = undefined;
  }
}
