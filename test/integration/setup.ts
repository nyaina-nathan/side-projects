import { afterAll, inject } from "vitest";
import { closePool } from "./db";

process.env.DATABASE_URL = inject("databaseUrl");
process.env.JWT_SECRET = "integration-test-jwt-secret";
process.env.GH_APP_ID = "1";
process.env.GH_PRIVATE_KEY = "integration-test-private-key";
process.env.GH_APP_SLUG = "integration-test-app";
process.env.APP_BASE_URL = "http://localhost:3000";
process.env.STATE_SECRET = "integration-test-state-secret";

afterAll(async () => {
  const { prisma } = await import("@/lib/prisma");
  await prisma.$disconnect();
  await closePool();
});
