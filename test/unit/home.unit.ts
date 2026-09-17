import { beforeEach, describe, expect, it, vi } from "vitest";

const prismaMock = vi.hoisted(() => ({
  commits: {
    groupBy: vi.fn(),
  },
}));

const listProjectsMock = vi.hoisted(() => vi.fn());

vi.mock("@/lib/prisma", () => ({ prisma: prismaMock }));
vi.mock("@/services/project.services", () => ({
  listProjects: listProjectsMock,
}));

import { listHomeProjects } from "@/services/home.services";

const USER_ID = "user-1";

const projectRows = [
  {
    id: "project-1",
    title: "study-buddy",
    description: "Track study sessions.",
    created_at: "2026-09-14T00:00:00.000Z",
    updated_at: "2026-09-14T00:00:00.000Z",
    has_github_connection: true,
  },
  {
    id: "project-2",
    title: "design-system",
    description: null,
    created_at: "2026-08-22T00:00:00.000Z",
    updated_at: "2026-08-22T00:00:00.000Z",
    has_github_connection: false,
  },
];

beforeEach(() => {
  vi.resetAllMocks();
});

describe("listHomeProjects", () => {
  it("lists projects with the home page limit and offset", async () => {
    listProjectsMock.mockResolvedValue({ projects: projectRows, total: 2 });
    prismaMock.commits.groupBy.mockResolvedValue([]);

    await listHomeProjects(USER_ID);

    expect(listProjectsMock).toHaveBeenCalledWith(USER_ID, {
      limit: 100,
      offset: 0,
    });
  });

  it("returns an empty list and skips the commit lookup when there are no projects", async () => {
    listProjectsMock.mockResolvedValue({ projects: [], total: 0 });

    await expect(listHomeProjects(USER_ID)).resolves.toEqual([]);

    expect(prismaMock.commits.groupBy).not.toHaveBeenCalled();
  });

  it("attaches commit counts by project id and defaults missing ones to zero", async () => {
    listProjectsMock.mockResolvedValue({ projects: projectRows, total: 2 });
    prismaMock.commits.groupBy.mockResolvedValue([
      { project_id: "project-1", _count: { _all: 12 } },
    ]);

    const result = await listHomeProjects(USER_ID);

    expect(result).toHaveLength(2);
    expect(result[0]).toMatchObject({
      id: "project-1",
      commit_count: 12,
      has_github_connection: true,
    });
    expect(result[1]).toMatchObject({
      id: "project-2",
      commit_count: 0,
      has_github_connection: false,
    });
  });

  it("groups commits for the listed project ids only", async () => {
    listProjectsMock.mockResolvedValue({ projects: projectRows, total: 2 });
    prismaMock.commits.groupBy.mockResolvedValue([]);

    await listHomeProjects(USER_ID);

    expect(prismaMock.commits.groupBy).toHaveBeenCalledWith({
      by: ["project_id"],
      where: { project_id: { in: ["project-1", "project-2"] } },
      _count: { _all: true },
    });
  });
});
