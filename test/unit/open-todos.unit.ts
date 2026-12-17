import { beforeEach, describe, expect, it, vi } from "vitest";

const prismaMock = vi.hoisted(() => ({
  projects: {
    findMany: vi.fn(),
  },
}));

vi.mock("@/lib/prisma", () => ({ prisma: prismaMock }));

import { getOpenTodosSummary } from "@/services/open-todo.services";

const USER_ID = "user-1";

function project(id: string, title: string, openTodoCount: number) {
  return { id, title, _count: { todos: openTodoCount } };
}

beforeEach(() => {
  vi.resetAllMocks();
});

describe("getOpenTodosSummary", () => {
  it("returns an empty summary when the user has no projects", async () => {
    prismaMock.projects.findMany.mockResolvedValue([]);

    await expect(getOpenTodosSummary(USER_ID)).resolves.toEqual({
      total_open_todos: 0,
      projects: [],
    });
  });

  it("queries only the user's projects and counts todo and in_progress todos", async () => {
    prismaMock.projects.findMany.mockResolvedValue([]);

    await getOpenTodosSummary(USER_ID);

    expect(prismaMock.projects.findMany).toHaveBeenCalledWith({
      where: { user_id: USER_ID },
      select: {
        id: true,
        title: true,
        _count: {
          select: {
            todos: {
              where: { status: { in: ["todo", "in_progress"] } },
            },
          },
        },
      },
      orderBy: { title: "asc" },
    });
  });

  it("excludes projects without open todos and sorts by count then title", async () => {
    prismaMock.projects.findMany.mockResolvedValue([
      project("project-1", "alpha", 2),
      project("project-2", "beta", 0),
      project("project-3", "delta", 3),
      project("project-4", "gamma", 5),
      project("project-5", "epsilon", 2),
    ]);

    await expect(getOpenTodosSummary(USER_ID)).resolves.toEqual({
      total_open_todos: 12,
      projects: [
        { id: "project-4", title: "gamma", open_todo_count: 5 },
        { id: "project-3", title: "delta", open_todo_count: 3 },
        { id: "project-1", title: "alpha", open_todo_count: 2 },
        { id: "project-5", title: "epsilon", open_todo_count: 2 },
      ],
    });
  });
});
