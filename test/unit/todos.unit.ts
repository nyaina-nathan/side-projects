import { beforeEach, describe, expect, it, vi } from "vitest";
import { AppError } from "@/lib/errors";

const prismaMock = vi.hoisted(() => ({
  projects: {
    findUnique: vi.fn(),
  },
  todos: {
    create: vi.fn(),
    findUnique: vi.fn(),
    findMany: vi.fn(),
    groupBy: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
  },
}));

vi.mock("@/lib/prisma", () => ({ prisma: prismaMock }));

import {
  createTodo,
  deleteTodo,
  listTodos,
  updateTodo,
} from "@/services/todo.services";
import {
  validateCreateTodo,
  validateListTodos,
  validateTodoId,
  validateUpdateTodo,
} from "@/validators/todo.validators";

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

const todoRow = {
  id: "todo-1",
  project_id: PROJECT_ID,
  title: "Fix auth redirect",
  description: "Check the cookie path",
  status: "in_progress",
  deadline: new Date("2026-09-20T00:00:00.000Z"),
  created_at: new Date("2026-01-01T00:00:00.000Z"),
  updated_at: new Date("2026-01-02T00:00:00.000Z"),
};

const todoWithOwner = {
  ...todoRow,
  projects: { user_id: USER_ID },
};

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

describe("todo validators", () => {
  it("trims title and normalizes an empty description and null deadline", () => {
    expect(
      validateCreateTodo({
        title: "  Ship it  ",
        description: "   ",
        deadline: null,
      }),
    ).toEqual({ title: "Ship it", description: null, deadline: null });
  });

  it("accepts real calendar dates and rejects impossible ones", () => {
    expect(
      validateCreateTodo({ title: "Leap day", deadline: "2028-02-29" }),
    ).toMatchObject({ deadline: "2028-02-29" });

    for (const deadline of ["2026-02-29", "2026-13-01", "2026-1-1", "soon"]) {
      const error = getError(() =>
        validateCreateTodo({ title: "Bad date", deadline }),
      );
      expect(error.status).toBe(422);
    }
  });

  it("rejects unknown or create-only fields", () => {
    const error = getError(() =>
      validateCreateTodo({ title: "Nope", status: "done" }),
    );
    expect(error.status).toBe(422);
  });

  it("requires at least one update field and allows clearing values", () => {
    expect(getError(() => validateUpdateTodo({})).status).toBe(422);
    expect(getError(() => validateUpdateTodo({ status: "blocked" })).status).toBe(
      422,
    );

    expect(
      validateUpdateTodo({
        status: "done",
        description: "",
        deadline: null,
      }),
    ).toEqual({ status: "done", description: null, deadline: null });
  });

  it("parses list defaults, trims search, and rejects invalid query values", () => {
    expect(validateListTodos(new URLSearchParams())).toEqual({
      status: undefined,
      q: undefined,
      sort: "newest",
    });

    expect(
      validateListTodos(
        new URLSearchParams("status=todo&q=%20auth%20&sort=deadline"),
      ),
    ).toEqual({ status: "todo", q: "auth", sort: "deadline" });

    expect(
      getError(() =>
        validateListTodos(new URLSearchParams("status=all")),
      ).status,
    ).toBe(422);
    expect(
      getError(() =>
        validateListTodos(new URLSearchParams("q=" + "x".repeat(201))),
      ).status,
    ).toBe(422);
    expect(
      getError(() =>
        validateListTodos(new URLSearchParams("sort=title")),
      ).status,
    ).toBe(422);
  });

  it("returns 404 for a non-UUID todo id", () => {
    expect(getError(() => validateTodoId("not-a-uuid"))).toMatchObject({
      status: 404,
      message: "Todo not found",
    });
    expect(validateTodoId("00000000-0000-4000-8000-000000000001")).toBe(
      "00000000-0000-4000-8000-000000000001",
    );
  });
});

describe("listTodos", () => {
  it("throws 404 when the project does not exist", async () => {
    prismaMock.projects.findUnique.mockResolvedValue(null);

    await expect(
      listTodos(USER_ID, PROJECT_ID, { sort: "newest" }),
    ).rejects.toMatchObject({ status: 404 });
  });

  it("throws 403 for another user's project", async () => {
    prismaMock.projects.findUnique.mockResolvedValue({
      ...projectRow,
      user_id: "someone-else",
    });

    await expect(
      listTodos(USER_ID, PROJECT_ID, { sort: "newest" }),
    ).rejects.toMatchObject({ status: 403 });
  });

  it("applies search, status, sort, and counts as specified", async () => {
    prismaMock.projects.findUnique.mockResolvedValue(projectRow);
    prismaMock.todos.findMany.mockResolvedValue([todoRow]);
    prismaMock.todos.groupBy.mockResolvedValue([
      { status: "todo", _count: { _all: 2 } },
      { status: "done", _count: { _all: 1 } },
    ]);

    const result = await listTodos(USER_ID, PROJECT_ID, {
      status: "in_progress",
      q: "auth",
      sort: "deadline",
    });

    const search = {
      OR: [
        { title: { contains: "auth", mode: "insensitive" } },
        { description: { contains: "auth", mode: "insensitive" } },
      ],
    };

    expect(prismaMock.todos.findMany).toHaveBeenCalledWith({
      where: { project_id: PROJECT_ID, ...search, status: "in_progress" },
      orderBy: [
        { deadline: { sort: "asc", nulls: "last" } },
        { created_at: "desc" },
      ],
    });
    expect(prismaMock.todos.groupBy).toHaveBeenCalledWith({
      by: ["status"],
      where: { project_id: PROJECT_ID, ...search },
      _count: { _all: true },
    });
    expect(result).toEqual({
      todos: [
        {
          id: "todo-1",
          title: "Fix auth redirect",
          description: "Check the cookie path",
          status: "in_progress",
          deadline: "2026-09-20",
          created_at: "2026-01-01T00:00:00.000Z",
          updated_at: "2026-01-02T00:00:00.000Z",
        },
      ],
      counts: { all: 3, todo: 2, in_progress: 0, done: 1 },
    });
  });

  it("uses newest-first ordering and no search filter by default", async () => {
    prismaMock.projects.findUnique.mockResolvedValue(projectRow);
    prismaMock.todos.findMany.mockResolvedValue([]);
    prismaMock.todos.groupBy.mockResolvedValue([]);

    const result = await listTodos(USER_ID, PROJECT_ID, { sort: "newest" });

    expect(prismaMock.todos.findMany).toHaveBeenCalledWith({
      where: { project_id: PROJECT_ID },
      orderBy: [{ created_at: "desc" }],
    });
    expect(result).toEqual({
      todos: [],
      counts: { all: 0, todo: 0, in_progress: 0, done: 0 },
    });
  });
});

describe("createTodo", () => {
  it("creates a todo with normalized deadline and nullable description", async () => {
    prismaMock.projects.findUnique.mockResolvedValue(projectRow);
    prismaMock.todos.create.mockResolvedValue({
      ...todoRow,
      status: "todo",
      deadline: null,
      description: null,
    });

    const result = await createTodo(USER_ID, PROJECT_ID, {
      title: "Fix auth redirect",
      description: null,
      deadline: "2026-09-20",
    });

    expect(prismaMock.todos.create).toHaveBeenCalledWith({
      data: {
        project_id: PROJECT_ID,
        title: "Fix auth redirect",
        description: null,
        deadline: new Date("2026-09-20T00:00:00.000Z"),
      },
    });
    expect(result).toMatchObject({
      status: "todo",
      deadline: null,
      description: null,
    });
  });

  it("maps a stored date to a date-only string and an empty deadline to null", async () => {
    prismaMock.projects.findUnique.mockResolvedValue(projectRow);
    prismaMock.todos.create.mockResolvedValue(todoRow);

    const result = await createTodo(USER_ID, PROJECT_ID, {
      title: "Fix auth redirect",
    });

    expect(result.deadline).toBe("2026-09-20");
  });
});

describe("updateTodo", () => {
  it("throws 404 for an unknown todo and 403 for another user's todo", async () => {
    prismaMock.todos.findUnique.mockResolvedValueOnce(null);
    await expect(
      updateTodo(USER_ID, "todo-1", { status: "done" }),
    ).rejects.toMatchObject({ status: 404 });

    prismaMock.todos.findUnique.mockResolvedValueOnce({
      ...todoWithOwner,
      projects: { user_id: "someone-else" },
    });
    await expect(
      updateTodo(USER_ID, "todo-1", { status: "done" }),
    ).rejects.toMatchObject({ status: 403 });
  });

  it("sends only supplied fields so omitted values stay unchanged", async () => {
    prismaMock.todos.findUnique.mockResolvedValue(todoWithOwner);
    prismaMock.todos.update.mockResolvedValue({
      ...todoRow,
      title: "Renamed",
    });

    await updateTodo(USER_ID, "todo-1", { title: "Renamed" });

    expect(prismaMock.todos.update).toHaveBeenCalledWith({
      where: { id: "todo-1" },
      data: { title: "Renamed" },
    });
  });

  it("clears the deadline with null and converts a new date", async () => {
    prismaMock.todos.findUnique.mockResolvedValue(todoWithOwner);
    prismaMock.todos.update.mockResolvedValue({
      ...todoRow,
      deadline: null,
    });

    await updateTodo(USER_ID, "todo-1", {
      status: "done",
      description: null,
      deadline: null,
    });

    expect(prismaMock.todos.update).toHaveBeenCalledWith({
      where: { id: "todo-1" },
      data: { status: "done", description: null, deadline: null },
    });

    prismaMock.todos.update.mockClear();
    await updateTodo(USER_ID, "todo-1", { deadline: "2026-10-01" });

    expect(prismaMock.todos.update).toHaveBeenCalledWith({
      where: { id: "todo-1" },
      data: { deadline: new Date("2026-10-01T00:00:00.000Z") },
    });
  });
});

describe("deleteTodo", () => {
  it("deletes an owned todo", async () => {
    prismaMock.todos.findUnique.mockResolvedValue(todoWithOwner);

    await deleteTodo(USER_ID, "todo-1");

    expect(prismaMock.todos.delete).toHaveBeenCalledWith({
      where: { id: "todo-1" },
    });
  });

  it("does not delete an unknown or unowned todo", async () => {
    prismaMock.todos.findUnique.mockResolvedValueOnce(null);
    await expect(deleteTodo(USER_ID, "todo-1")).rejects.toMatchObject({
      status: 404,
    });

    prismaMock.todos.findUnique.mockResolvedValueOnce({
      ...todoWithOwner,
      projects: { user_id: "someone-else" },
    });
    await expect(deleteTodo(USER_ID, "todo-1")).rejects.toMatchObject({
      status: 403,
    });
    expect(prismaMock.todos.delete).not.toHaveBeenCalled();
  });
});
