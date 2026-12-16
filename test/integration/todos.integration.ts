import { beforeEach, describe, expect, it } from "vitest";
import { POST as createProject } from "@/app/api/projects/route";
import {
  GET as listTodos,
  POST as createTodo,
} from "@/app/api/projects/[project_id]/todos/route";
import {
  DELETE as deleteTodo,
  PATCH as patchTodo,
} from "@/app/api/todos/[id]/route";
import { prisma } from "@/lib/prisma";
import { truncateAll } from "./db";
import {
  getRequest,
  jsonRequest,
  registerUser,
  type TestUser,
} from "./helpers";

const projectParams = (project_id: string) => ({
  params: Promise.resolve({ project_id }),
});
const todoParams = (id: string) => ({ params: Promise.resolve({ id }) });

type TodoResponse = {
  id: string;
  title: string;
  description: string | null;
  status: string;
  deadline: string | null;
  created_at: string;
  updated_at: string;
};

async function createProjectFor(user: TestUser, title = "My project") {
  const response = await createProject(
    jsonRequest("/api/projects", {
      cookie: user.accessCookie,
      body: { title },
    }),
  );

  return (await response.json()) as { id: string };
}

async function createTodoFor(
  user: TestUser,
  projectId: string,
  body: Record<string, unknown> = { title: "Ship the todo feature" },
) {
  const response = await createTodo(
    jsonRequest(`/api/projects/${projectId}/todos`, {
      cookie: user.accessCookie,
      body,
    }),
    projectParams(projectId),
  );

  return { response, todo: (await response.json()) as TodoResponse };
}

async function patchTodoFor(
  user: TestUser,
  todoId: string,
  body: Record<string, unknown>,
) {
  return patchTodo(
    jsonRequest(`/api/todos/${todoId}`, {
      method: "PATCH",
      cookie: user.accessCookie,
      body,
    }),
    todoParams(todoId),
  );
}

async function listTodosFor(
  user: TestUser,
  projectId: string,
  query = "",
) {
  const response = await listTodos(
    getRequest(
      `/api/projects/${projectId}/todos${query ? `?${query}` : ""}`,
      user.accessCookie,
    ),
    projectParams(projectId),
  );

  return { response, body: await response.json() };
}

beforeEach(async () => {
  await truncateAll();
});

describe("todo auth", () => {
  it("rejects listing and creating without a cookie with 401", async () => {
    const id = crypto.randomUUID();

    const listed = await listTodos(
      getRequest(`/api/projects/${id}/todos`),
      projectParams(id),
    );
    expect(listed.status).toBe(401);

    const created = await createTodo(
      jsonRequest(`/api/projects/${id}/todos`, { body: { title: "x" } }),
      projectParams(id),
    );
    expect(created.status).toBe(401);
  });

  it("rejects updating and deleting without a cookie with 401", async () => {
    const id = crypto.randomUUID();

    const patched = await patchTodo(
      jsonRequest(`/api/todos/${id}`, {
        method: "PATCH",
        body: { status: "done" },
      }),
      todoParams(id),
    );
    expect(patched.status).toBe(401);

    const removed = await deleteTodo(
      getRequest(`/api/todos/${id}`),
      todoParams(id),
    );
    expect(removed.status).toBe(401);
  });
});

describe("POST /api/projects/{project_id}/todos", () => {
  it("creates a todo with defaults and persists it", async () => {
    const user = await registerUser();
    const project = await createProjectFor(user);

    const { response, todo } = await createTodoFor(user, project.id, {
      title: "  Ship the todo feature  ",
    });

    expect(response.status).toBe(201);
    expect(todo).toMatchObject({
      title: "Ship the todo feature",
      description: null,
      status: "todo",
      deadline: null,
    });

    const stored = await prisma.todos.findUnique({ where: { id: todo.id } });
    expect(stored?.project_id).toBe(project.id);
    expect(stored?.status).toBe("todo");
  });

  it("accepts a description and a date-only deadline", async () => {
    const user = await registerUser();
    const project = await createProjectFor(user);

    const { response, todo } = await createTodoFor(user, project.id, {
      title: "Write release notes",
      description: "Summarize the auth changes.",
      deadline: "2028-02-29",
    });

    expect(response.status).toBe(201);
    expect(todo).toMatchObject({
      description: "Summarize the auth changes.",
      deadline: "2028-02-29",
    });

    const stored = await prisma.todos.findUnique({ where: { id: todo.id } });
    expect(stored?.deadline?.toISOString().slice(0, 10)).toBe("2028-02-29");
  });

  it("accepts explicit null description and deadline", async () => {
    const user = await registerUser();
    const project = await createProjectFor(user);

    const { response, todo } = await createTodoFor(user, project.id, {
      title: "No extras",
      description: null,
      deadline: null,
    });

    expect(response.status).toBe(201);
    expect(todo.description).toBeNull();
    expect(todo.deadline).toBeNull();
  });

  it("returns 404 for an unknown project and 403 for another user's project", async () => {
    const owner = await registerUser();
    const intruder = await registerUser();
    const project = await createProjectFor(owner);
    const unknown = crypto.randomUUID();

    const missing = await createTodoFor(owner, unknown);
    expect(missing.response.status).toBe(404);

    const forbidden = await createTodoFor(intruder, project.id);
    expect(forbidden.response.status).toBe(403);
  });

  it("rejects missing or invalid fields with 422", async () => {
    const user = await registerUser();
    const project = await createProjectFor(user);

    const invalidBodies: unknown[] = [
      undefined,
      {},
      { title: "   " },
      { title: "x".repeat(201) },
      { title: "Valid", description: "x".repeat(2001) },
      { title: "Valid", deadline: "2026-02-30" },
      { title: "Valid", deadline: "2026-2-3" },
      { title: "Valid", deadline: "tomorrow" },
      { title: "Valid", status: "done" },
      { title: "Valid", unknown: true },
    ];

    for (const body of invalidBodies) {
      const response = await createTodo(
        jsonRequest(`/api/projects/${project.id}/todos`, {
          cookie: user.accessCookie,
          body,
        }),
        projectParams(project.id),
      );

      expect(response.status, JSON.stringify(body)).toBe(422);
    }
  });
});

describe("GET /api/projects/{project_id}/todos", () => {
  async function seedTodos(user: TestUser, projectId: string) {
    const auth = await createTodoFor(user, projectId, {
      title: "Fix Auth Redirect",
      description: "Check the stale cookie path.",
      deadline: "2026-09-20",
    });
    const docs = await createTodoFor(user, projectId, {
      title: "Write launch notes",
      description: "AUTH docs and env setup.",
      deadline: "2026-09-01",
    });
    const done = await createTodoFor(user, projectId, {
      title: "Old finished task",
      description: "Already shipped.",
    });

    await patchTodoFor(user, docs.todo.id, { status: "in_progress" });
    await patchTodoFor(user, done.todo.id, { status: "done" });

    await prisma.todos.update({
      where: { id: auth.todo.id },
      data: { created_at: new Date("2026-01-01T00:00:00.000Z") },
    });
    await prisma.todos.update({
      where: { id: docs.todo.id },
      data: { created_at: new Date("2026-02-01T00:00:00.000Z") },
    });
    await prisma.todos.update({
      where: { id: done.todo.id },
      data: { created_at: new Date("2026-03-01T00:00:00.000Z") },
    });

    return { auth: auth.todo, docs: docs.todo, done: done.todo };
  }

  it("lists todos newest first with status counts", async () => {
    const user = await registerUser();
    const project = await createProjectFor(user);
    const seeded = await seedTodos(user, project.id);

    const { response, body } = await listTodosFor(user, project.id);

    expect(response.status).toBe(200);
    expect(
      body.todos.map((todo: TodoResponse) => todo.id),
    ).toEqual([seeded.done.id, seeded.docs.id, seeded.auth.id]);
    expect(body.counts).toEqual({ all: 3, todo: 1, in_progress: 1, done: 1 });
  });

  it("searches title and description case-insensitively", async () => {
    const user = await registerUser();
    const project = await createProjectFor(user);
    const seeded = await seedTodos(user, project.id);

    const { response, body } = await listTodosFor(user, project.id, "q=aUtH");

    expect(response.status).toBe(200);
    expect(body.todos.map((todo: TodoResponse) => todo.id)).toEqual([
      seeded.docs.id,
      seeded.auth.id,
    ]);
    expect(body.counts).toEqual({ all: 2, todo: 1, in_progress: 1, done: 0 });
  });

  it("filters by status while counts still cover every status", async () => {
    const user = await registerUser();
    const project = await createProjectFor(user);
    const seeded = await seedTodos(user, project.id);

    const { response, body } = await listTodosFor(
      user,
      project.id,
      "status=todo&q=auth",
    );

    expect(response.status).toBe(200);
    expect(body.todos.map((todo: TodoResponse) => todo.id)).toEqual([
      seeded.auth.id,
    ]);
    expect(body.counts).toEqual({ all: 2, todo: 1, in_progress: 1, done: 0 });
  });

  it("sorts by deadline with the nearest first and undated todos last", async () => {
    const user = await registerUser();
    const project = await createProjectFor(user);
    const seeded = await seedTodos(user, project.id);

    const { response, body } = await listTodosFor(
      user,
      project.id,
      "sort=deadline",
    );

    expect(response.status).toBe(200);
    expect(body.todos.map((todo: TodoResponse) => todo.id)).toEqual([
      seeded.docs.id,
      seeded.auth.id,
      seeded.done.id,
    ]);
  });

  it("does not leak todos from another project", async () => {
    const user = await registerUser();
    const first = await createProjectFor(user, "First");
    const second = await createProjectFor(user, "Second");
    await createTodoFor(user, first.id, { title: "First project todo" });
    await createTodoFor(user, second.id, { title: "Second project todo" });

    const { body } = await listTodosFor(user, first.id);

    expect(body.todos).toHaveLength(1);
    expect(body.todos[0].title).toBe("First project todo");
    expect(body.counts.all).toBe(1);
  });

  it("returns 422 for invalid query values", async () => {
    const user = await registerUser();
    const project = await createProjectFor(user);

    for (const query of [
      "status=blocked",
      "status=all",
      "sort=title",
      `q=${"x".repeat(201)}`,
    ]) {
      const { response } = await listTodosFor(user, project.id, query);
      expect(response.status, query).toBe(422);
    }
  });

  it("returns 404 for an unknown project and 403 for another user's project", async () => {
    const owner = await registerUser();
    const intruder = await registerUser();
    const project = await createProjectFor(owner);
    const unknown = crypto.randomUUID();

    const missing = await listTodosFor(owner, unknown);
    expect(missing.response.status).toBe(404);

    const forbidden = await listTodosFor(intruder, project.id);
    expect(forbidden.response.status).toBe(403);
  });
});

describe("PATCH /api/todos/{id}", () => {
  it("updates only the supplied fields and preserves the deadline when omitted", async () => {
    const user = await registerUser();
    const project = await createProjectFor(user);
    const { todo } = await createTodoFor(user, project.id, {
      title: "Original title",
      description: "Original description",
      deadline: "2026-09-20",
    });

    const response = await patchTodoFor(user, todo.id, {
      title: "  Updated title  ",
      status: "in_progress",
    });

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toMatchObject({
      id: todo.id,
      title: "Updated title",
      description: "Original description",
      status: "in_progress",
      deadline: "2026-09-20",
    });
  });

  it("clears the deadline and description with null", async () => {
    const user = await registerUser();
    const project = await createProjectFor(user);
    const { todo } = await createTodoFor(user, project.id, {
      title: "Has extras",
      description: "Remove me",
      deadline: "2026-09-20",
    });

    const response = await patchTodoFor(user, todo.id, {
      description: null,
      deadline: null,
      status: "done",
    });

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toMatchObject({
      id: todo.id,
      description: null,
      deadline: null,
      status: "done",
    });
  });

  it("clears the description with an empty string", async () => {
    const user = await registerUser();
    const project = await createProjectFor(user);
    const { todo } = await createTodoFor(user, project.id, {
      title: "Has description",
      description: "Remove me",
    });

    const response = await patchTodoFor(user, todo.id, {
      description: "   ",
    });

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toMatchObject({
      description: null,
    });
  });

  it("rejects empty or invalid updates with 422 and leaves the todo unchanged", async () => {
    const user = await registerUser();
    const project = await createProjectFor(user);
    const { todo } = await createTodoFor(user, project.id, {
      title: "Stable title",
      deadline: "2026-09-20",
    });

    const invalidBodies: Record<string, unknown>[] = [
      {},
      { title: "   " },
      { status: "blocked" },
      { deadline: "2026-02-30" },
      { deadline: "" },
      { unknown: true },
    ];

    for (const body of invalidBodies) {
      const response = await patchTodoFor(user, todo.id, body);
      expect(response.status, JSON.stringify(body)).toBe(422);
    }

    const stored = await prisma.todos.findUnique({ where: { id: todo.id } });
    expect(stored?.title).toBe("Stable title");
    expect(stored?.deadline?.toISOString().slice(0, 10)).toBe("2026-09-20");
  });

  it("returns 404 for an unknown todo and 403 for another user's todo", async () => {
    const owner = await registerUser();
    const intruder = await registerUser();
    const project = await createProjectFor(owner);
    const { todo } = await createTodoFor(owner, project.id);
    const unknown = crypto.randomUUID();

    const missing = await patchTodoFor(owner, unknown, { status: "done" });
    expect(missing.status).toBe(404);

    const forbidden = await patchTodoFor(intruder, todo.id, {
      status: "done",
    });
    expect(forbidden.status).toBe(403);
  });
});

describe("DELETE /api/todos/{id}", () => {
  it("deletes the todo", async () => {
    const user = await registerUser();
    const project = await createProjectFor(user);
    const { todo } = await createTodoFor(user, project.id);

    const response = await deleteTodo(
      getRequest(`/api/todos/${todo.id}`, user.accessCookie),
      todoParams(todo.id),
    );

    expect(response.status).toBe(204);
    await expect(
      prisma.todos.findUnique({ where: { id: todo.id } }),
    ).resolves.toBeNull();
  });

  it("returns 404 for an unknown todo and 403 for another user's todo", async () => {
    const owner = await registerUser();
    const intruder = await registerUser();
    const project = await createProjectFor(owner);
    const { todo } = await createTodoFor(owner, project.id);
    const unknown = crypto.randomUUID();

    const missing = await deleteTodo(
      getRequest(`/api/todos/${unknown}`, owner.accessCookie),
      todoParams(unknown),
    );
    expect(missing.status).toBe(404);

    const forbidden = await deleteTodo(
      getRequest(`/api/todos/${todo.id}`, intruder.accessCookie),
      todoParams(todo.id),
    );
    expect(forbidden.status).toBe(403);
  });
});
