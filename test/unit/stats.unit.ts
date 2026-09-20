import { beforeEach, describe, expect, it, vi } from "vitest";

const prismaMock = vi.hoisted(() => ({
  projects: {
    findMany: vi.fn(),
  },
  commits: {
    groupBy: vi.fn(),
  },
}));

vi.mock("@/lib/prisma", () => ({ prisma: prismaMock }));

import { getStats } from "@/services/stats.services";

const USER_ID = "user-1";

function project(id: string, title: string, createdAt: string) {
  return { id, title, created_at: new Date(createdAt) };
}

beforeEach(() => {
  vi.resetAllMocks();
});

describe("getStats", () => {
  it("returns zeros and skips the commit lookup when the user has no projects", async () => {
    prismaMock.projects.findMany.mockResolvedValue([]);

    await expect(getStats(USER_ID)).resolves.toEqual({
      total_projects: 0,
      total_commits: 0,
      most_worked_project: null,
    });

    expect(prismaMock.commits.groupBy).not.toHaveBeenCalled();
  });

  it("counts the user's projects and commits and picks the most worked project", async () => {
    prismaMock.projects.findMany.mockResolvedValue([
      project("project-1", "study-buddy", "2026-01-01T00:00:00.000Z"),
      project("project-2", "design-system", "2026-02-01T00:00:00.000Z"),
    ]);
    prismaMock.commits.groupBy.mockResolvedValue([
      { project_id: "project-1", _count: { _all: 12 } },
      { project_id: "project-2", _count: { _all: 5 } },
    ]);

    await expect(getStats(USER_ID)).resolves.toEqual({
      total_projects: 2,
      total_commits: 17,
      most_worked_project: {
        id: "project-1",
        title: "study-buddy",
        commit_count: 12,
      },
    });
  });

  it("queries commits only for the user's project ids", async () => {
    prismaMock.projects.findMany.mockResolvedValue([
      project("project-1", "study-buddy", "2026-01-01T00:00:00.000Z"),
    ]);
    prismaMock.commits.groupBy.mockResolvedValue([]);

    await getStats(USER_ID);

    expect(prismaMock.projects.findMany).toHaveBeenCalledWith({
      where: { user_id: USER_ID },
      select: { id: true, title: true, created_at: true },
    });
    expect(prismaMock.commits.groupBy).toHaveBeenCalledWith({
      by: ["project_id"],
      where: { project_id: { in: ["project-1"] } },
      _count: { _all: true },
    });
  });

  it("treats projects without commits as zero and returns null when nothing was committed", async () => {
    prismaMock.projects.findMany.mockResolvedValue([
      project("project-1", "study-buddy", "2026-01-01T00:00:00.000Z"),
      project("project-2", "design-system", "2026-02-01T00:00:00.000Z"),
    ]);
    prismaMock.commits.groupBy.mockResolvedValue([]);

    await expect(getStats(USER_ID)).resolves.toEqual({
      total_projects: 2,
      total_commits: 0,
      most_worked_project: null,
    });
  });

  it("breaks commit ties in favour of the most recently created project", async () => {
    prismaMock.projects.findMany.mockResolvedValue([
      project("project-1", "study-buddy", "2026-01-01T00:00:00.000Z"),
      project("project-2", "design-system", "2026-02-01T00:00:00.000Z"),
    ]);
    prismaMock.commits.groupBy.mockResolvedValue([
      { project_id: "project-1", _count: { _all: 7 } },
      { project_id: "project-2", _count: { _all: 7 } },
    ]);

    const stats = await getStats(USER_ID);

    expect(stats.most_worked_project).toEqual({
      id: "project-2",
      title: "design-system",
      commit_count: 7,
    });
  });
});
