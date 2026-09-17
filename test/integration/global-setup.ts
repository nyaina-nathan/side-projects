import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { PostgreSqlContainer } from "@testcontainers/postgresql";
import { Client } from "pg";
import type { TestProject } from "vitest/node";

export default async function setup(project: TestProject) {
  const container = await new PostgreSqlContainer("postgres:16-alpine").start();
  const connectionUri = container.getConnectionUri();

  const client = new Client({ connectionString: connectionUri });
  await client.connect();

  const schema = await readFile(
    fileURLToPath(new URL("../../docs/v1/api/schema.sql", import.meta.url)),
    "utf8",
  );
  await client.query(schema);
  await client.end();

  project.provide("databaseUrl", connectionUri);

  return async () => {
    await container.stop();
  };
}
