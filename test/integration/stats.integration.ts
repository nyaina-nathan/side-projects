import { beforeEach, describe, expect, it } from "vitest";
import { GET as getStats } from "@/app/api/stats/route";
import { POST as createProject } from "@/app/api/projects/route";
import { prisma } from "@/lib/prisma";
import { truncateAll } from "./db";
import {
  getRequest,
  jsonRequest,
  registerUser,
  type TestUser,
} from "./helpers";

async function createProjectFor(user: TestUser, title: string) {
  const response = await createProject(
    jsonRequest("/api/projects", {
      cookie: user.accessCookie,
      body: { title },
    }),
  );

  return (await response.json()) as { id: string };
}

async function createCommit(projectId: string, index: number) {
  return prisma.commits.create({
    data: {
      project_id: projectId,
      sha: index.toString(16).padStart(40, "0"),
      message: `commit ${index}`,
      authored_at: new Date("2026-01-01T00:00:00.000Z"),
      url: `https://example.com/commits/${index}`,
    },
  });
}

beforeEach(async () => {
  await truncateAll();
});

describe("GET /api/stats", () => {
  it("rejects unauthenticated requests", async () => {
    const response = await getStats(getRequest("/api/stats"));

    expect(response.status).toBe(401);
  });

  it("returns zeros for a user without projects", async () => {
    const user = await registerUser();

    const response = await getStats(
      getRequest("/api/stats", user.accessCookie),
    );

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      total_projects: 0,
      total_commits: 0,
      most_worked_project: null,
    });
  });

  it("aggregates totals and the most worked project", async () => {
    const user = await registerUser();
    const studyBuddy = await createProjectFor(user, "study-buddy");
    const designSystem = await createProjectFor(user, "design-system");

    await createCommit(studyBuddy.id, 1);
    await createCommit(studyBuddy.id, 2);
    await createCommit(designSystem.id, 3);

    const response = await getStats(
      getRequest("/api/stats", user.accessCookie),
    );
    const body = (await response.json()) as {
      total_projects: number;
      total_commits: number;
      most_worked_project: { id: string; title: string; commit_count: number };
    };

    expect(body.total_projects).toBe(2);
    expect(body.total_commits).toBe(3);
    expect(body.most_worked_project).toEqual({
      id: studyBuddy.id,
      title: "study-buddy",
      commit_count: 2,
    });
  });

  it("never counts another user's projects or commits", async () => {
    const user = await registerUser();
    const other = await registerUser();
    const mine = await createProjectFor(user, "mine");
    const theirs = await createProjectFor(other, "theirs");

    await createCommit(mine.id, 1);
    await createCommit(theirs.id, 2);
    await createCommit(theirs.id, 3);

    const response = await getStats(
      getRequest("/api/stats", user.accessCookie),
    );
    const body = (await response.json()) as {
      total_projects: number;
      total_commits: number;
      most_worked_project: { id: string; title: string; commit_count: number };
    };

    expect(body.total_projects).toBe(1);
    expect(body.total_commits).toBe(1);
    expect(body.most_worked_project).toEqual({
      id: mine.id,
      title: "mine",
      commit_count: 1,
    });
  });
});
