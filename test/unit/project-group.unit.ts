import { Prisma } from "@/prisma/generated/client";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AppError } from "@/lib/errors";

const prismaMock = vi.hoisted(() => ({
  projects: {
    findUnique: vi.fn(),
  },
  project_groups: {
    create: vi.fn(),
    findUnique: vi.fn(),
    findFirst: vi.fn(),
    findMany: vi.fn(),
    count: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
  },
  project_group_projects: {
    findUnique: vi.fn(),
    create: vi.fn(),
    delete: vi.fn(),
  },
  commits: {
    groupBy: vi.fn(),
  },
  todos: {
    findMany: vi.fn(),
  },
}));

vi.mock("@/lib/prisma", () => ({ prisma: prismaMock }));

import {
  addProjectToGroup,
  createProjectGroup,
  deleteProjectGroup,
  findOwnedProjectGroup,
  getProjectGroup,
  getProjectGroupPage,
  listProjectGroups,
  removeProjectFromGroup,
  updateProjectGroup,
} from "@/services/project-group.services";
import {
  validateCreateProjectGroup,
  validateGroupId,
  validateListProjectGroups,
  validateUpdateProjectGroup,
} from "@/validators/project-group.validators";

const USER_ID = "user-1";

const groupRow = {
  id: "group-1",
  user_id: USER_ID,
  title: "Study Buddy",
  description: null,
  created_at: new Date("2026-01-01T00:00:00.000Z"),
  updated_at: new Date("2026-01-02T00:00:00.000Z"),
};

const projectRow = {
  id: "project-1",
  user_id: USER_ID,
  title: "study-buddy-api",
  description: "API",
  created_at: new Date("2026-01-01T00:00:00.000Z"),
  updated_at: new Date("2026-01-02T00:00:00.000Z"),
};

function createKnownError(code: string) {
  return new Prisma.PrismaClientKnownRequestError("boom", {
    code,
    clientVersion: "test",
  });
}

function getError(fn: () => unknown): AppError {
  try {
    fn();
  } catch (error) {
    return error as AppError;
  }

  throw new Error("Expected function to throw");
}

beforeEach(() => {
  vi.resetAllMocks();
});

describe("findOwnedProjectGroup", () => {
  it("throws 404 when the group does not exist", async () => {
    prismaMock.project_groups.findUnique.mockResolvedValue(null);

    await expect(
      findOwnedProjectGroup(USER_ID, "group-1"),
    ).rejects.toMatchObject({
      status: 404,
      message: "Project group not found",
    });
  });

  it("throws 403 when the group belongs to another user", async () => {
    prismaMock.project_groups.findUnique.mockResolvedValue({
      ...groupRow,
      user_id: "someone-else",
    });

    await expect(
      findOwnedProjectGroup(USER_ID, "group-1"),
    ).rejects.toMatchObject({ status: 403 });
  });

  it("returns the group when owned", async () => {
    prismaMock.project_groups.findUnique.mockResolvedValue(groupRow);

    await expect(findOwnedProjectGroup(USER_ID, "group-1")).resolves.toEqual(
      groupRow,
    );
  });
});

describe("createProjectGroup", () => {
  it("throws 409 when a case-insensitive duplicate title exists", async () => {
    prismaMock.project_groups.findFirst.mockResolvedValue({ id: "group-2" });

    await expect(
      createProjectGroup(USER_ID, { title: "Study Buddy" }),
    ).rejects.toMatchObject({
      status: 409,
      message: "A project group with this title already exists",
    });
  });

  it("creates the group when the title is free", async () => {
    prismaMock.project_groups.findFirst.mockResolvedValue(null);
    prismaMock.project_groups.create.mockResolvedValue(groupRow);

    await expect(
      createProjectGroup(USER_ID, { title: "Study Buddy" }),
    ).resolves.toEqual({
      id: "group-1",
      title: "Study Buddy",
      description: null,
      created_at: "2026-01-01T00:00:00.000Z",
      updated_at: "2026-01-02T00:00:00.000Z",
    });

    expect(prismaMock.project_groups.create).toHaveBeenCalledWith({
      data: {
        user_id: USER_ID,
        title: "Study Buddy",
        description: null,
      },
    });
  });

  it("stores a provided description", async () => {
    prismaMock.project_groups.findFirst.mockResolvedValue(null);
    prismaMock.project_groups.create.mockResolvedValue({
      ...groupRow,
      description: "API and web",
    });

    await createProjectGroup(USER_ID, {
      title: "Study Buddy",
      description: "API and web",
    });

    expect(prismaMock.project_groups.create).toHaveBeenCalledWith({
      data: {
        user_id: USER_ID,
        title: "Study Buddy",
        description: "API and web",
      },
    });
  });
});

describe("listProjectGroups", () => {
  const rows = [
    {
      ...groupRow,
      id: "group-1",
      project_group_projects: [
        { project_id: "project-1" },
        { project_id: "project-2" },
      ],
    },
    {
      ...groupRow,
      id: "group-2",
      project_group_projects: [],
    },
  ];

  it("returns groups with project and commit counts", async () => {
    prismaMock.project_groups.findMany.mockResolvedValue(rows);
    prismaMock.project_groups.count.mockResolvedValue(2);
    prismaMock.commits.groupBy.mockResolvedValue([
      { project_id: "project-1", _count: { _all: 3 } },
      { project_id: "project-2", _count: { _all: 4 } },
    ]);

    const result = await listProjectGroups(USER_ID, {
      limit: 20,
      offset: 0,
    });

    expect(result.total).toBe(2);
    expect(result.groups[0]).toMatchObject({
      id: "group-1",
      project_count: 2,
      total_commit_count: 7,
    });
    expect(result.groups[1]).toMatchObject({
      id: "group-2",
      project_count: 0,
      total_commit_count: 0,
    });
    expect(prismaMock.project_groups.findMany).toHaveBeenCalledWith({
      where: { user_id: USER_ID },
      skip: 0,
      take: 20,
      orderBy: { created_at: "desc" },
      include: {
        project_group_projects: { select: { project_id: true } },
      },
    });
  });

  it("skips the commit lookup when there are no member projects", async () => {
    prismaMock.project_groups.findMany.mockResolvedValue([
      { ...groupRow, project_group_projects: [] },
    ]);
    prismaMock.project_groups.count.mockResolvedValue(1);

    await listProjectGroups(USER_ID, { limit: 20, offset: 0 });

    expect(prismaMock.commits.groupBy).not.toHaveBeenCalled();
  });

  it("applies the title filter when provided", async () => {
    prismaMock.project_groups.findMany.mockResolvedValue([]);
    prismaMock.project_groups.count.mockResolvedValue(0);

    await listProjectGroups(USER_ID, { limit: 5, offset: 10, title: "web" });

    expect(prismaMock.project_groups.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          user_id: USER_ID,
          title: { contains: "web", mode: "insensitive" },
        },
        skip: 10,
        take: 5,
      }),
    );
  });
});

describe("getProjectGroup", () => {
  it("throws 404 when the group does not exist", async () => {
    prismaMock.project_groups.findUnique.mockResolvedValue(null);

    await expect(getProjectGroup(USER_ID, "group-1")).rejects.toMatchObject({
      status: 404,
    });
  });

  it("throws 403 when the group belongs to another user", async () => {
    prismaMock.project_groups.findUnique.mockResolvedValue({
      ...groupRow,
      user_id: "someone-else",
      project_group_projects: [],
    });

    await expect(getProjectGroup(USER_ID, "group-1")).rejects.toMatchObject({
      status: 403,
    });
  });

  it("maps member projects and combined commit count", async () => {
    prismaMock.project_groups.findUnique.mockResolvedValue({
      ...groupRow,
      project_group_projects: [
        {
          project_id: "project-1",
          projects: {
            ...projectRow,
            github_connections: { id: "conn-1" },
          },
        },
      ],
    });
    prismaMock.commits.groupBy.mockResolvedValue([
      { project_id: "project-1", _count: { _all: 5 } },
    ]);

    const result = await getProjectGroup(USER_ID, "group-1");

    expect(result).toMatchObject({
      id: "group-1",
      title: "Study Buddy",
      total_commit_count: 5,
    });
    expect(result.projects).toEqual([
      {
        id: "project-1",
        title: "study-buddy-api",
        description: "API",
        created_at: "2026-01-01T00:00:00.000Z",
        updated_at: "2026-01-02T00:00:00.000Z",
        has_github_connection: true,
        group: { id: "group-1", title: "Study Buddy" },
        commit_count: 5,
      },
    ]);
  });

  it("returns an empty project list without a commit lookup", async () => {
    prismaMock.project_groups.findUnique.mockResolvedValue({
      ...groupRow,
      project_group_projects: [],
    });

    const result = await getProjectGroup(USER_ID, "group-1");

    expect(result.projects).toEqual([]);
    expect(result.total_commit_count).toBe(0);
    expect(prismaMock.commits.groupBy).not.toHaveBeenCalled();
  });
});

describe("getProjectGroupPage", () => {
  it("attaches todos and counts to each member project", async () => {
    prismaMock.project_groups.findUnique.mockResolvedValue({
      ...groupRow,
      project_group_projects: [
        {
          project_id: "project-1",
          projects: {
            ...projectRow,
            github_connections: null,
          },
        },
        {
          project_id: "project-2",
          projects: {
            ...projectRow,
            id: "project-2",
            title: "study-buddy-web",
            description: null,
            github_connections: null,
          },
        },
      ],
    });
    prismaMock.commits.groupBy.mockResolvedValue([]);
    prismaMock.todos.findMany.mockResolvedValue([
      {
        id: "todo-1",
        project_id: "project-1",
        title: "Build API",
        description: "Create endpoints",
        status: "in_progress",
        deadline: new Date("2026-02-01T00:00:00.000Z"),
        created_at: new Date("2026-01-03T00:00:00.000Z"),
        updated_at: new Date("2026-01-04T00:00:00.000Z"),
      },
      {
        id: "todo-2",
        project_id: "project-2",
        title: "Build UI",
        description: null,
        status: "done",
        deadline: null,
        created_at: new Date("2026-01-02T00:00:00.000Z"),
        updated_at: new Date("2026-01-03T00:00:00.000Z"),
      },
    ]);

    const result = await getProjectGroupPage(USER_ID, "group-1");

    expect(prismaMock.todos.findMany).toHaveBeenCalledWith({
      where: { project_id: { in: ["project-1", "project-2"] } },
      orderBy: { created_at: "desc" },
    });
    expect(result.projects[0]).toMatchObject({
      id: "project-1",
      todos: [
        {
          id: "todo-1",
          title: "Build API",
          description: "Create endpoints",
          status: "in_progress",
          deadline: "2026-02-01",
          created_at: "2026-01-03T00:00:00.000Z",
          updated_at: "2026-01-04T00:00:00.000Z",
        },
      ],
      todo_counts: { all: 1, todo: 0, in_progress: 1, done: 0 },
    });
    expect(result.projects[1]).toMatchObject({
      id: "project-2",
      todos: [
        {
          id: "todo-2",
          title: "Build UI",
          status: "done",
          deadline: null,
        },
      ],
      todo_counts: { all: 1, todo: 0, in_progress: 0, done: 1 },
    });
  });

  it("skips the todo query when the group has no projects", async () => {
    prismaMock.project_groups.findUnique.mockResolvedValue({
      ...groupRow,
      project_group_projects: [],
    });

    const result = await getProjectGroupPage(USER_ID, "group-1");

    expect(result.projects).toEqual([]);
    expect(prismaMock.todos.findMany).not.toHaveBeenCalled();
  });
});

describe("updateProjectGroup", () => {
  it("throws 404 when the group is missing", async () => {
    prismaMock.project_groups.findUnique.mockResolvedValue(null);

    await expect(
      updateProjectGroup(USER_ID, "group-1", { title: "New" }),
    ).rejects.toMatchObject({ status: 404 });
  });

  it("throws 409 when the new title collides with another group", async () => {
    prismaMock.project_groups.findUnique.mockResolvedValue(groupRow);
    prismaMock.project_groups.findFirst.mockResolvedValue({ id: "group-2" });

    await expect(
      updateProjectGroup(USER_ID, "group-1", { title: "Taken" }),
    ).rejects.toMatchObject({ status: 409 });
  });

  it("clears the description when an empty string is provided", async () => {
    prismaMock.project_groups.findUnique.mockResolvedValue(groupRow);
    prismaMock.project_groups.update.mockResolvedValue(groupRow);

    await updateProjectGroup(USER_ID, "group-1", { description: "" });

    expect(prismaMock.project_groups.findFirst).not.toHaveBeenCalled();
    expect(prismaMock.project_groups.update).toHaveBeenCalledWith({
      where: { id: "group-1" },
      data: { description: null },
    });
  });

  it("throws 409 when the update hits the unique constraint", async () => {
    prismaMock.project_groups.findUnique.mockResolvedValue(groupRow);
    prismaMock.project_groups.findFirst.mockResolvedValue(null);
    prismaMock.project_groups.update.mockRejectedValue(
      createKnownError("P2002"),
    );

    await expect(
      updateProjectGroup(USER_ID, "group-1", { title: "Renamed" }),
    ).rejects.toMatchObject({ status: 409 });
  });
});

describe("deleteProjectGroup", () => {
  it("deletes an owned group", async () => {
    prismaMock.project_groups.findUnique.mockResolvedValue(groupRow);
    prismaMock.project_groups.delete.mockResolvedValue(groupRow);

    await deleteProjectGroup(USER_ID, "group-1");

    expect(prismaMock.project_groups.delete).toHaveBeenCalledWith({
      where: { id: "group-1" },
    });
  });
});

describe("addProjectToGroup", () => {
  beforeEach(() => {
    prismaMock.project_groups.findUnique.mockResolvedValue(groupRow);
    prismaMock.projects.findUnique.mockResolvedValue(projectRow);
  });

  it("throws 409 when the project is already in this group", async () => {
    prismaMock.project_group_projects.findUnique.mockResolvedValue({
      group_id: "group-1",
      project_id: "project-1",
    });

    await expect(
      addProjectToGroup(USER_ID, "group-1", "project-1"),
    ).rejects.toMatchObject({ status: 409 });
  });

  it("throws 409 when the project belongs to another group", async () => {
    prismaMock.project_group_projects.findUnique.mockResolvedValue({
      group_id: "group-2",
      project_id: "project-1",
    });

    await expect(
      addProjectToGroup(USER_ID, "group-1", "project-1"),
    ).rejects.toMatchObject({
      status: 409,
      message: "Project already belongs to another project group",
    });
  });

  it("creates the membership when the project is ungrouped", async () => {
    prismaMock.project_group_projects.findUnique.mockResolvedValue(null);
    prismaMock.project_group_projects.create.mockResolvedValue({
      group_id: "group-1",
      project_id: "project-1",
      added_at: new Date("2026-01-03T00:00:00.000Z"),
    });

    await expect(
      addProjectToGroup(USER_ID, "group-1", "project-1"),
    ).resolves.toEqual({
      group_id: "group-1",
      project_id: "project-1",
      added_at: "2026-01-03T00:00:00.000Z",
    });

    expect(prismaMock.project_group_projects.create).toHaveBeenCalledWith({
      data: { group_id: "group-1", project_id: "project-1" },
    });
  });

  it("throws 409 when the insert hits the unique constraint", async () => {
    prismaMock.project_group_projects.findUnique.mockResolvedValue(null);
    prismaMock.project_group_projects.create.mockRejectedValue(
      createKnownError("P2002"),
    );

    await expect(
      addProjectToGroup(USER_ID, "group-1", "project-1"),
    ).rejects.toMatchObject({ status: 409 });
  });
});

describe("removeProjectFromGroup", () => {
  beforeEach(() => {
    prismaMock.project_groups.findUnique.mockResolvedValue(groupRow);
    prismaMock.projects.findUnique.mockResolvedValue(projectRow);
  });

  it("throws 404 when the membership does not exist", async () => {
    prismaMock.project_group_projects.findUnique.mockResolvedValue(null);

    await expect(
      removeProjectFromGroup(USER_ID, "group-1", "project-1"),
    ).rejects.toMatchObject({ status: 404 });
  });

  it("throws 404 when the project is in another group", async () => {
    prismaMock.project_group_projects.findUnique.mockResolvedValue({
      group_id: "group-2",
      project_id: "project-1",
    });

    await expect(
      removeProjectFromGroup(USER_ID, "group-1", "project-1"),
    ).rejects.toMatchObject({ status: 404 });
  });

  it("deletes the membership", async () => {
    prismaMock.project_group_projects.findUnique.mockResolvedValue({
      group_id: "group-1",
      project_id: "project-1",
    });

    await removeProjectFromGroup(USER_ID, "group-1", "project-1");

    expect(prismaMock.project_group_projects.delete).toHaveBeenCalledWith({
      where: {
        group_id_project_id: {
          group_id: "group-1",
          project_id: "project-1",
        },
      },
    });
  });
});

describe("project group validators", () => {
  it("trims the title on create", () => {
    expect(validateCreateProjectGroup({ title: "  Study Buddy  " })).toEqual({
      title: "Study Buddy",
    });
  });

  it("rejects blank titles and unrecognized fields", () => {
    expect(
      getError(() => validateCreateProjectGroup({ title: "   " })).status,
    ).toBe(422);
    expect(
      getError(() => validateCreateProjectGroup({ title: "x", extra: 1 }))
        .message,
    ).toContain("Unrecognized fields: extra.");
  });

  it("requires at least one field on update", () => {
    expect(validateUpdateProjectGroup({ title: "Renamed" })).toEqual({
      title: "Renamed",
    });
    expect(getError(() => validateUpdateProjectGroup({})).status).toBe(422);
  });

  it("parses and defaults list params", () => {
    expect(validateListProjectGroups(new URLSearchParams())).toEqual({
      limit: 20,
      offset: 0,
    });
    expect(
      validateListProjectGroups(new URLSearchParams("limit=5&offset=2&title=web")),
    ).toEqual({ limit: 5, offset: 2, title: "web" });
  });

  it("validates group ids", () => {
    const id = "3f2504e0-4f89-41d3-9a0c-0305e82c3301";
    expect(validateGroupId(id)).toBe(id);
    expect(getError(() => validateGroupId("not-a-uuid"))).toMatchObject({
      status: 404,
      message: "Project group not found",
    });
  });
});
