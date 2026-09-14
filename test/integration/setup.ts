import { afterAll, inject } from "vitest";
import { closePool } from "./db";

process.env.DATABASE_URL = inject("databaseUrl");
process.env.JWT_SECRET = "integration-test-jwt-secret";

afterAll(async () => {
  const { prisma } = await import("@/lib/prisma");
  await prisma.$disconnect();
  await closePool();
});
