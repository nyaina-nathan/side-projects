import { beforeEach, describe, expect, it } from "vitest";
import { GET as getOpenTodos } from "@/app/api/open-todos/route";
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

async function createTodo(
  projectId: string,
  title: string,
  status: "todo" | "in_progress" | "done",
) {
  return prisma.todos.create({
    data: { project_id: projectId, title, status },
  });
}

beforeEach(async () => {
  await truncateAll();
});

describe("GET /api/open-todos", () => {
  it("rejects unauthenticated requests", async () => {
    const response = await getOpenTodos(getRequest("/api/open-todos"));

    expect(response.status).toBe(401);
  });

  it("returns zeros for a user without open todos", async () => {
    const user = await registerUser();
    const project = await createProjectFor(user, "study-buddy");
    await createTodo(project.id, "finished task", "done");

    const response = await getOpenTodos(
      getRequest("/api/open-todos", user.accessCookie),
    );

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      total_open_todos: 0,
      projects: [],
    });
  });

  it("counts open todos, excludes done todos, and sorts projects by count", async () => {
    const user = await registerUser();
    const alpha = await createProjectFor(user, "alpha");
    const beta = await createProjectFor(user, "beta");

    await createTodo(alpha.id, "alpha todo", "todo");
    await createTodo(alpha.id, "alpha done", "done");
    await createTodo(beta.id, "beta todo 1", "todo");
    await createTodo(beta.id, "beta in progress", "in_progress");
    await createTodo(beta.id, "beta todo 2", "todo");

    const response = await getOpenTodos(
      getRequest("/api/open-todos", user.accessCookie),
    );
    const body = (await response.json()) as {
      total_open_todos: number;
      projects: { id: string; title: string; open_todo_count: number }[];
    };

    expect(body).toEqual({
      total_open_todos: 4,
      projects: [
        { id: beta.id, title: "beta", open_todo_count: 3 },
        { id: alpha.id, title: "alpha", open_todo_count: 1 },
      ],
    });
  });

  it("never includes another user's projects or todos", async () => {
    const user = await registerUser();
    const other = await registerUser();
    const mine = await createProjectFor(user, "mine");
    const theirs = await createProjectFor(other, "theirs");

    await createTodo(mine.id, "my todo", "todo");
    await createTodo(theirs.id, "their todo", "todo");
    await createTodo(theirs.id, "their other todo", "in_progress");

    const response = await getOpenTodos(
      getRequest("/api/open-todos", user.accessCookie),
    );

    await expect(response.json()).resolves.toEqual({
      total_open_todos: 1,
      projects: [{ id: mine.id, title: "mine", open_todo_count: 1 }],
    });
  });
});
