import { beforeEach, describe, expect, it, vi } from "vitest";

const prismaMock = vi.hoisted(() => ({
  projects: {
    findUnique: vi.fn(),
  },
  summary: {
    findMany: vi.fn(),
    findFirst: vi.fn(),
    count: vi.fn(),
  },
}));

vi.mock("@/lib/prisma", () => ({ prisma: prismaMock }));
vi.mock("@/lib/github", () => ({
  fetchCommitDiff: vi.fn(),
  fetchReadme: vi.fn(),
  fetchRepoFile: vi.fn(),
}));
vi.mock("@/lib/openrouter", () => ({ generateSummary: vi.fn() }));

import { getLatestSummary, listSummaries } from "@/services/summary.services";
import { validateListSummaries } from "@/validators/summary.validators";

const USER_ID = "user-1";
const PROJECT_ID = "project-1";

const projectRow = {
  id: PROJECT_ID,
  user_id: USER_ID,
  title: "My project",
  description: null,
  created_at: new Date("2026-01-01T00:00:00.000Z"),
  updated_at: new Date("2026-01-01T00:00:00.000Z"),
};

const summaryRow = {
  id: "summary-1",
  project_id: PROJECT_ID,
  content: "the project is doing well",
  created_at: new Date("2026-01-01T00:00:00.000Z"),
};

const mappedSummary = {
  id: "summary-1",
  content: "the project is doing well",
  created_at: "2026-01-01T00:00:00.000Z",
};

beforeEach(() => {
  vi.resetAllMocks();
});

describe("listSummaries", () => {
  it("throws 404 when the project does not exist", async () => {
    prismaMock.projects.findUnique.mockResolvedValue(null);

    await expect(
      listSummaries(USER_ID, PROJECT_ID, { limit: 10, offset: 0 }),
    ).rejects.toMatchObject({
      status: 404,
      message: "Project not found",
    });
  });

  it("throws 403 when the project belongs to another user", async () => {
    prismaMock.projects.findUnique.mockResolvedValue({
      ...projectRow,
      user_id: "someone-else",
    });

    await expect(
      listSummaries(USER_ID, PROJECT_ID, { limit: 10, offset: 0 }),
    ).rejects.toMatchObject({ status: 403 });
  });

  it("returns the mapped summaries, newest first, with the total", async () => {
    prismaMock.projects.findUnique.mockResolvedValue(projectRow);
    prismaMock.summary.findMany.mockResolvedValue([summaryRow]);
    prismaMock.summary.count.mockResolvedValue(6);

    const result = await listSummaries(USER_ID, PROJECT_ID, {
      limit: 10,
      offset: 0,
    });

    expect(prismaMock.summary.findMany).toHaveBeenCalledWith({
      where: { project_id: PROJECT_ID },
      orderBy: { created_at: "desc" },
      skip: 0,
      take: 10,
    });
    expect(prismaMock.summary.count).toHaveBeenCalledWith({
      where: { project_id: PROJECT_ID },
    });
    expect(result).toEqual({ summaries: [mappedSummary], total: 6 });
  });

  it("applies limit and offset pagination", async () => {
    prismaMock.projects.findUnique.mockResolvedValue(projectRow);
    prismaMock.summary.findMany.mockResolvedValue([]);
    prismaMock.summary.count.mockResolvedValue(0);

    await listSummaries(USER_ID, PROJECT_ID, { limit: 5, offset: 20 });

    expect(prismaMock.summary.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ skip: 20, take: 5 }),
    );
  });
});

describe("getLatestSummary", () => {
  it("throws 404 when the project does not exist", async () => {
    prismaMock.projects.findUnique.mockResolvedValue(null);

    await expect(getLatestSummary(USER_ID, PROJECT_ID)).rejects.toMatchObject({
      status: 404,
    });
  });

  it("returns the mapped latest summary", async () => {
    prismaMock.projects.findUnique.mockResolvedValue(projectRow);
    prismaMock.summary.findFirst.mockResolvedValue(summaryRow);

    const result = await getLatestSummary(USER_ID, PROJECT_ID);

    expect(prismaMock.summary.findFirst).toHaveBeenCalledWith({
      where: { project_id: PROJECT_ID },
      orderBy: { created_at: "desc" },
    });
    expect(result).toEqual(mappedSummary);
  });

  it("returns null when there is no summary", async () => {
    prismaMock.projects.findUnique.mockResolvedValue(projectRow);
    prismaMock.summary.findFirst.mockResolvedValue(null);

    await expect(getLatestSummary(USER_ID, PROJECT_ID)).resolves.toBeNull();
  });
});

describe("validateListSummaries", () => {
  it("defaults to limit 10 and offset 0", () => {
    expect(validateListSummaries(new URLSearchParams())).toEqual({
      limit: 10,
      offset: 0,
    });
  });

  it("coerces string values", () => {
    expect(
      validateListSummaries(new URLSearchParams({ limit: "5", offset: "15" })),
    ).toEqual({ limit: 5, offset: 15 });
  });

  it("falls back to defaults for invalid values", () => {
    expect(
      validateListSummaries(
        new URLSearchParams({ limit: "abc", offset: "-1" }),
      ),
    ).toEqual({ limit: 10, offset: 0 });
  });

  it("falls back to the default for a limit above the maximum", () => {
    expect(
      validateListSummaries(new URLSearchParams({ limit: "101" })).limit,
    ).toBe(10);
  });
});
