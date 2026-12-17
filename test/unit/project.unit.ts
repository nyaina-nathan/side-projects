import { Prisma } from "@/prisma/generated/client";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AppError } from "@/lib/errors";

const prismaMock = vi.hoisted(() => ({
  projects: {
    create: vi.fn(),
    findUnique: vi.fn(),
    findFirst: vi.fn(),
    findMany: vi.fn(),
    count: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
  },
}));

vi.mock("@/lib/prisma", () => ({ prisma: prismaMock }));

import {
  createProject,
  deleteProject,
  findOwnedProject,
  getProject,
  listProjects,
  updateProject,
} from "@/services/project.services";
import {
  validateCreateProject,
  validateListProjects,
  validateProjectId,
  validateUpdateProject,
} from "@/validators/project.validators";

const USER_ID = "user-1";

const projectRow = {
  id: "project-1",
  user_id: USER_ID,
  title: "My project",
  description: null,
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

describe("findOwnedProject", () => {
  it("throws 404 when the project does not exist", async () => {
    prismaMock.projects.findUnique.mockResolvedValue(null);

    await expect(findOwnedProject(USER_ID, "project-1")).rejects.toMatchObject({
      status: 404,
      message: "Project not found",
    });
  });

  it("throws 403 when the project belongs to another user", async () => {
    prismaMock.projects.findUnique.mockResolvedValue({
      ...projectRow,
      user_id: "someone-else",
    });

    await expect(findOwnedProject(USER_ID, "project-1")).rejects.toMatchObject({
      status: 403,
    });
  });

  it("returns the project when owned", async () => {
    prismaMock.projects.findUnique.mockResolvedValue(projectRow);

    await expect(findOwnedProject(USER_ID, "project-1")).resolves.toEqual(
      projectRow,
    );
  });
});

describe("createProject", () => {
  it("throws 409 when a case-insensitive duplicate title exists", async () => {
    prismaMock.projects.findFirst.mockResolvedValue({ id: "project-2" });

    await expect(
      createProject(USER_ID, { title: "My project" }),
    ).rejects.toMatchObject({
      status: 409,
      message: "A project with this title already exists",
    });

    expect(prismaMock.projects.findFirst).toHaveBeenCalledWith({
      where: {
        user_id: USER_ID,
        title: { equals: "My project", mode: "insensitive" },
      },
      select: { id: true },
    });
  });

  it("creates the project when the title is free", async () => {
    prismaMock.projects.findFirst.mockResolvedValue(null);
    prismaMock.projects.create.mockResolvedValue(projectRow);

    await expect(
      createProject(USER_ID, { title: "My project" }),
    ).resolves.toEqual({
      id: "project-1",
      title: "My project",
      description: null,
      created_at: "2026-01-01T00:00:00.000Z",
      updated_at: "2026-01-02T00:00:00.000Z",
    });

    expect(prismaMock.projects.create).toHaveBeenCalledWith({
      data: {
        user_id: USER_ID,
        title: "My project",
        description: null,
      },
    });
  });

  it("stores a provided description", async () => {
    prismaMock.projects.findFirst.mockResolvedValue(null);
    prismaMock.projects.create.mockResolvedValue({
      ...projectRow,
      description: "hello",
    });

    await createProject(USER_ID, { title: "My project", description: "hello" });

    expect(prismaMock.projects.create).toHaveBeenCalledWith({
      data: {
        user_id: USER_ID,
        title: "My project",
        description: "hello",
      },
    });
  });
});

describe("listProjects", () => {
  const rows = [
    {
      ...projectRow,
      id: "project-1",
      github_connections: { id: "conn-1" },
      project_group_projects: {
        project_groups: { id: "group-1", title: "Group one" },
      },
    },
    {
      ...projectRow,
      id: "project-2",
      github_connections: null,
      project_group_projects: null,
    },
  ];

  it("returns mapped projects and the total", async () => {
    prismaMock.projects.findMany.mockResolvedValue(rows);
    prismaMock.projects.count.mockResolvedValue(2);

    const result = await listProjects(USER_ID, {
      limit: 20,
      offset: 0,
    });

    expect(result.total).toBe(2);
    expect(result.projects).toHaveLength(2);
    expect(result.projects[0].has_github_connection).toBe(true);
    expect(result.projects[0].group).toEqual({
      id: "group-1",
      title: "Group one",
    });
    expect(result.projects[1].has_github_connection).toBe(false);
    expect(result.projects[1].group).toBeNull();
    expect(prismaMock.projects.findMany).toHaveBeenCalledWith({
      where: { user_id: USER_ID },
      skip: 0,
      take: 20,
      orderBy: { created_at: "desc" },
      include: {
        github_connections: { select: { id: true } },
        project_group_projects: {
          select: {
            project_groups: { select: { id: true, title: true } },
          },
        },
      },
    });
    expect(prismaMock.projects.count).toHaveBeenCalledWith({
      where: { user_id: USER_ID },
    });
  });

  it("applies the title filter when provided", async () => {
    prismaMock.projects.findMany.mockResolvedValue([]);
    prismaMock.projects.count.mockResolvedValue(0);

    await listProjects(USER_ID, { limit: 5, offset: 10, title: "side" });

    expect(prismaMock.projects.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          user_id: USER_ID,
          title: { contains: "side", mode: "insensitive" },
        },
        skip: 10,
        take: 5,
      }),
    );
  });
});

describe("getProject", () => {
  it("throws 404 when the project does not exist", async () => {
    prismaMock.projects.findUnique.mockResolvedValue(null);

    await expect(getProject(USER_ID, "project-1")).rejects.toMatchObject({
      status: 404,
    });
  });

  it("throws 403 when the project belongs to another user", async () => {
    prismaMock.projects.findUnique.mockResolvedValue({
      ...projectRow,
      user_id: "someone-else",
      github_connections: null,
      summary: [],
    });

    await expect(getProject(USER_ID, "project-1")).rejects.toMatchObject({
      status: 403,
    });
  });

  it("maps the connection and latest summary", async () => {
    prismaMock.projects.findUnique.mockResolvedValue({
      ...projectRow,
      github_connections: {
        id: "conn-1",
        repo_owner: "adadev",
        repo_name: "myproject",
        status: "active",
        last_synced_at: new Date("2026-01-03T00:00:00.000Z"),
      },
      summary: [
        {
          id: "summary-1",
          content: "did things",
          created_at: new Date("2026-01-04T00:00:00.000Z"),
        },
      ],
    });

    const result = await getProject(USER_ID, "project-1");

    expect(result.github_connection).toEqual({
      connected: true,
      repo_owner: "adadev",
      repo_name: "myproject",
      status: "active",
      last_synced_at: "2026-01-03T00:00:00.000Z",
    });
    expect(result.latest_summary).toEqual({
      id: "summary-1",
      content: "did things",
      created_at: "2026-01-04T00:00:00.000Z",
    });
  });

  it("returns null connection and summary when absent", async () => {
    prismaMock.projects.findUnique.mockResolvedValue({
      ...projectRow,
      github_connections: {
        id: "conn-1",
        repo_owner: "adadev",
        repo_name: "myproject",
        status: "revoked",
        last_synced_at: null,
      },
      summary: [],
    });

    const result = await getProject(USER_ID, "project-1");

    expect(result.github_connection).toEqual({
      connected: true,
      repo_owner: "adadev",
      repo_name: "myproject",
      status: "revoked",
      last_synced_at: null,
    });
    expect(result.latest_summary).toBeNull();
  });

  it("returns null for both when there is no connection or summary", async () => {
    prismaMock.projects.findUnique.mockResolvedValue({
      ...projectRow,
      github_connections: null,
      summary: [],
    });

    const result = await getProject(USER_ID, "project-1");

    expect(result.github_connection).toBeNull();
    expect(result.latest_summary).toBeNull();
    expect(result.group).toBeNull();
  });

  it("returns the group summary when the project belongs to a group", async () => {
    prismaMock.projects.findUnique.mockResolvedValue({
      ...projectRow,
      github_connections: null,
      summary: [],
      project_group_projects: {
        project_groups: { id: "group-1", title: "Group one" },
      },
    });

    const result = await getProject(USER_ID, "project-1");

    expect(result.group).toEqual({ id: "group-1", title: "Group one" });
  });
});

describe("updateProject", () => {
  it("throws 404 when the project is missing", async () => {
    prismaMock.projects.findUnique.mockResolvedValue(null);

    await expect(
      updateProject(USER_ID, "project-1", { title: "New" }),
    ).rejects.toMatchObject({ status: 404 });
  });

  it("throws 403 when the project belongs to another user", async () => {
    prismaMock.projects.findUnique.mockResolvedValue({
      ...projectRow,
      user_id: "someone-else",
    });

    await expect(
      updateProject(USER_ID, "project-1", { title: "New" }),
    ).rejects.toMatchObject({ status: 403 });
  });

  it("throws 409 when the new title collides with another project", async () => {
    prismaMock.projects.findUnique.mockResolvedValue(projectRow);
    prismaMock.projects.findFirst.mockResolvedValue({ id: "project-2" });

    await expect(
      updateProject(USER_ID, "project-1", { title: "Taken" }),
    ).rejects.toMatchObject({ status: 409 });

    expect(prismaMock.projects.findFirst).toHaveBeenCalledWith({
      where: {
        user_id: USER_ID,
        title: { equals: "Taken", mode: "insensitive" },
        id: { not: "project-1" },
      },
      select: { id: true },
    });
  });

  it("updates only the title when description is omitted", async () => {
    prismaMock.projects.findUnique.mockResolvedValue(projectRow);
    prismaMock.projects.findFirst.mockResolvedValue(null);
    prismaMock.projects.update.mockResolvedValue({
      ...projectRow,
      title: "Renamed",
    });

    await updateProject(USER_ID, "project-1", { title: "Renamed" });

    expect(prismaMock.projects.update).toHaveBeenCalledWith({
      where: { id: "project-1" },
      data: { title: "Renamed" },
    });
  });

  it("clears the description when an empty string is provided", async () => {
    prismaMock.projects.findUnique.mockResolvedValue(projectRow);
    prismaMock.projects.update.mockResolvedValue(projectRow);

    await updateProject(USER_ID, "project-1", { description: "" });

    expect(prismaMock.projects.findFirst).not.toHaveBeenCalled();
    expect(prismaMock.projects.update).toHaveBeenCalledWith({
      where: { id: "project-1" },
      data: { description: null },
    });
  });

  it("stores a non-empty description", async () => {
    prismaMock.projects.findUnique.mockResolvedValue(projectRow);
    prismaMock.projects.update.mockResolvedValue(projectRow);

    await updateProject(USER_ID, "project-1", { description: "hello" });

    expect(prismaMock.projects.update).toHaveBeenCalledWith({
      where: { id: "project-1" },
      data: { description: "hello" },
    });
  });

  it("throws 409 when the update hits the unique constraint", async () => {
    prismaMock.projects.findUnique.mockResolvedValue(projectRow);
    prismaMock.projects.findFirst.mockResolvedValue(null);
    prismaMock.projects.update.mockRejectedValue(createKnownError("P2002"));

    await expect(
      updateProject(USER_ID, "project-1", { title: "Renamed" }),
    ).rejects.toMatchObject({ status: 409 });
  });

  it("rethrows other update errors", async () => {
    const error = new Error("db down");
    prismaMock.projects.findUnique.mockResolvedValue(projectRow);
    prismaMock.projects.update.mockRejectedValue(error);

    await expect(
      updateProject(USER_ID, "project-1", { description: "hello" }),
    ).rejects.toBe(error);
  });
});

describe("deleteProject", () => {
  it("throws 404 when the project is missing", async () => {
    prismaMock.projects.findUnique.mockResolvedValue(null);

    await expect(deleteProject(USER_ID, "project-1")).rejects.toMatchObject({
      status: 404,
    });
  });

  it("throws 403 when the project belongs to another user", async () => {
    prismaMock.projects.findUnique.mockResolvedValue({
      ...projectRow,
      user_id: "someone-else",
    });

    await expect(deleteProject(USER_ID, "project-1")).rejects.toMatchObject({
      status: 403,
    });
  });

  it("deletes an owned project", async () => {
    prismaMock.projects.findUnique.mockResolvedValue(projectRow);
    prismaMock.projects.delete.mockResolvedValue(projectRow);

    await deleteProject(USER_ID, "project-1");

    expect(prismaMock.projects.delete).toHaveBeenCalledWith({
      where: { id: "project-1" },
    });
  });
});

describe("validateCreateProject", () => {
  it("trims the title", () => {
    expect(validateCreateProject({ title: "  My project  " })).toEqual({
      title: "My project",
    });
  });

  it("throws 422 for a missing body", () => {
    expect(getError(() => validateCreateProject(undefined)).status).toBe(422);
  });

  it("throws 422 for an empty title", () => {
    expect(
      getError(() => validateCreateProject({ title: "   " })).message,
    ).toContain("Invalid fields: title");
  });

  it("throws 422 for unrecognized fields", () => {
    expect(
      getError(() => validateCreateProject({ title: "x", extra: 1 })).message,
    ).toContain("Unrecognized fields: extra.");
  });
});

describe("validateUpdateProject", () => {
  it("accepts a title only", () => {
    expect(validateUpdateProject({ title: "New" })).toEqual({ title: "New" });
  });

  it("accepts a description only", () => {
    expect(validateUpdateProject({ description: "hi" })).toEqual({
      description: "hi",
    });
  });

  it("throws 422 for an empty object", () => {
    expect(getError(() => validateUpdateProject({})).message).toContain(
      "Invalid fields: body",
    );
  });

  it("throws 422 for a missing body", () => {
    expect(getError(() => validateUpdateProject(null)).status).toBe(422);
  });

  it("throws 422 for invalid values", () => {
    expect(
      getError(() => validateUpdateProject({ title: "" })).message,
    ).toContain("Invalid fields: title");
  });

  it("throws 422 for unrecognized fields", () => {
    expect(
      getError(() => validateUpdateProject({ title: "x", extra: 1 })).message,
    ).toContain("Unrecognized fields: extra.");
  });
});

describe("validateListProjects", () => {
  it("applies defaults", () => {
    expect(validateListProjects(new URLSearchParams())).toEqual({
      limit: 20,
      offset: 0,
    });
  });

  it("parses valid params", () => {
    expect(
      validateListProjects(new URLSearchParams("limit=5&offset=2&title=side")),
    ).toEqual({ limit: 5, offset: 2, title: "side" });
  });

  it("falls back to defaults for invalid params", () => {
    expect(
      validateListProjects(new URLSearchParams("limit=999&offset=-1")),
    ).toEqual({ limit: 20, offset: 0 });
    expect(validateListProjects(new URLSearchParams("limit=abc"))).toEqual({
      limit: 20,
      offset: 0,
    });
  });
});

describe("validateProjectId", () => {
  const id = "3f2504e0-4f89-41d3-9a0c-0305e82c3301";

  it("returns a valid uuid", () => {
    expect(validateProjectId(id)).toBe(id);
  });

  it("throws 404 for a malformed id", () => {
    expect(getError(() => validateProjectId("not-a-uuid"))).toMatchObject({
      status: 404,
      message: "Project not found",
    });
  });
});
