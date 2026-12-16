import { beforeEach, describe, expect, it } from "vitest";
import {
  GET as listProjects,
  POST as createProject,
} from "@/app/api/projects/route";
import {
  DELETE as deleteProject,
  GET as getProject,
  PATCH as patchProject,
} from "@/app/api/projects/[project_id]/route";
import { POST as createNote } from "@/app/api/projects/[project_id]/sticky-notes/route";
import { POST as createTodo } from "@/app/api/projects/[project_id]/todos/route";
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

async function createProjectFor(user: TestUser, title = "My project") {
  const response = await createProject(
    jsonRequest("/api/projects", {
      cookie: user.accessCookie,
      body: { title },
    }),
  );

  return { response, project: await response.json() };
}

beforeEach(async () => {
  await truncateAll();
});

describe("auth", () => {
  it("rejects listing without a cookie with 401", async () => {
    const response = await listProjects(getRequest("/api/projects"));
    expect(response.status).toBe(401);
  });

  it("rejects creating without a cookie with 401", async () => {
    const response = await createProject(
      jsonRequest("/api/projects", { body: { title: "x" } }),
    );
    expect(response.status).toBe(401);
  });
});

describe("POST /api/projects", () => {
  it("creates and persists the project", async () => {
    const user = await registerUser();

    const { response, project } = await createProjectFor(user);

    expect(response.status).toBe(201);
    expect(project).toMatchObject({
      title: "My project",
      description: null,
    });

    const stored = await prisma.projects.findUnique({
      where: { id: project.id },
    });
    expect(stored?.user_id).toBe(user.id);
  });

  it("rejects a case-insensitive duplicate title with 409", async () => {
    const user = await registerUser();
    await createProjectFor(user, "My Project");

    const { response } = await createProjectFor(user, "my project");

    expect(response.status).toBe(409);
  });

  it("rejects a blank title with 422", async () => {
    const user = await registerUser();

    const { response } = await createProjectFor(user, "   ");

    expect(response.status).toBe(422);
  });

  it("rejects a missing body with 422", async () => {
    const user = await registerUser();

    const response = await createProject(
      jsonRequest("/api/projects", { cookie: user.accessCookie }),
    );

    expect(response.status).toBe(422);
  });
});

describe("GET /api/projects", () => {
  it("lists only the authenticated user's projects with a total", async () => {
    const user = await registerUser();
    const other = await registerUser();
    await createProjectFor(user, "First");
    await createProjectFor(user, "Second");
    await createProjectFor(other, "Not mine");

    const response = await listProjects(
      getRequest("/api/projects", user.accessCookie),
    );

    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.total).toBe(2);
    expect(body.projects.map((p: { title: string }) => p.title)).not.toContain(
      "Not mine",
    );
  });

  it("filters by title case-insensitively", async () => {
    const user = await registerUser();
    await createProjectFor(user, "Side Quest");
    await createProjectFor(user, "Other");

    const response = await listProjects(
      getRequest("/api/projects?title=side", user.accessCookie),
    );

    const body = await response.json();
    expect(body.total).toBe(1);
    expect(body.projects[0].title).toBe("Side Quest");
  });

  it("applies limit and offset and falls back on invalid values", async () => {
    const user = await registerUser();
    await createProjectFor(user, "First");
    await createProjectFor(user, "Second");

    const limited = await (
      await listProjects(getRequest("/api/projects?limit=1", user.accessCookie))
    ).json();
    expect(limited.projects).toHaveLength(1);
    expect(limited.total).toBe(2);

    const fallback = await (
      await listProjects(
        getRequest("/api/projects?limit=abc&offset=-5", user.accessCookie),
      )
    ).json();
    expect(fallback.projects).toHaveLength(2);
  });
});

describe("GET /api/projects/{id}", () => {
  it("returns the project detail", async () => {
    const user = await registerUser();
    const { project } = await createProjectFor(user);

    const response = await getProject(
      getRequest(`/api/projects/${project.id}`, user.accessCookie),
      projectParams(project.id),
    );

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toMatchObject({
      id: project.id,
      title: "My project",
      github_connection: null,
      latest_summary: null,
    });
  });

  it("returns 404 for an unknown project", async () => {
    const user = await registerUser();
    const id = crypto.randomUUID();

    const response = await getProject(
      getRequest(`/api/projects/${id}`, user.accessCookie),
      projectParams(id),
    );

    expect(response.status).toBe(404);
  });

  it("returns 404 for a malformed id", async () => {
    const user = await registerUser();

    const response = await getProject(
      getRequest("/api/projects/not-a-uuid", user.accessCookie),
      projectParams("not-a-uuid"),
    );

    expect(response.status).toBe(404);
  });

  it("returns 403 for another user's project", async () => {
    const owner = await registerUser();
    const intruder = await registerUser();
    const { project } = await createProjectFor(owner);

    const response = await getProject(
      getRequest(`/api/projects/${project.id}`, intruder.accessCookie),
      projectParams(project.id),
    );

    expect(response.status).toBe(403);
  });
});

describe("PATCH /api/projects/{id}", () => {
  it("updates the title", async () => {
    const user = await registerUser();
    const { project } = await createProjectFor(user);

    const response = await patchProject(
      jsonRequest(`/api/projects/${project.id}`, {
        method: "PATCH",
        cookie: user.accessCookie,
        body: { title: "Renamed" },
      }),
      projectParams(project.id),
    );

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toMatchObject({
      id: project.id,
      title: "Renamed",
    });
  });

  it("rejects a duplicate title with 409", async () => {
    const user = await registerUser();
    const { project } = await createProjectFor(user, "First");
    await createProjectFor(user, "Second");

    const response = await patchProject(
      jsonRequest(`/api/projects/${project.id}`, {
        method: "PATCH",
        cookie: user.accessCookie,
        body: { title: "second" },
      }),
      projectParams(project.id),
    );

    expect(response.status).toBe(409);
  });

  it("clears the description when an empty string is sent", async () => {
    const user = await registerUser();
    const { project } = await createProjectFor(user);
    await prisma.projects.update({
      where: { id: project.id },
      data: { description: "something" },
    });

    const response = await patchProject(
      jsonRequest(`/api/projects/${project.id}`, {
        method: "PATCH",
        cookie: user.accessCookie,
        body: { description: "" },
      }),
      projectParams(project.id),
    );

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toMatchObject({
      description: null,
    });
  });

  it("leaves the description untouched when omitted", async () => {
    const user = await registerUser();
    const { project } = await createProjectFor(user);
    await prisma.projects.update({
      where: { id: project.id },
      data: { description: "keep me" },
    });

    const response = await patchProject(
      jsonRequest(`/api/projects/${project.id}`, {
        method: "PATCH",
        cookie: user.accessCookie,
        body: { title: "Renamed" },
      }),
      projectParams(project.id),
    );

    await expect(response.json()).resolves.toMatchObject({
      description: "keep me",
    });
  });

  it("rejects an empty body with 422", async () => {
    const user = await registerUser();
    const { project } = await createProjectFor(user);

    const response = await patchProject(
      jsonRequest(`/api/projects/${project.id}`, {
        method: "PATCH",
        cookie: user.accessCookie,
        body: {},
      }),
      projectParams(project.id),
    );

    expect(response.status).toBe(422);
  });

  it("returns 404 and 403 appropriately", async () => {
    const owner = await registerUser();
    const intruder = await registerUser();
    const { project } = await createProjectFor(owner);
    const unknown = crypto.randomUUID();

    const missing = await patchProject(
      jsonRequest(`/api/projects/${unknown}`, {
        method: "PATCH",
        cookie: owner.accessCookie,
        body: { title: "x" },
      }),
      projectParams(unknown),
    );
    expect(missing.status).toBe(404);

    const forbidden = await patchProject(
      jsonRequest(`/api/projects/${project.id}`, {
        method: "PATCH",
        cookie: intruder.accessCookie,
        body: { title: "x" },
      }),
      projectParams(project.id),
    );
    expect(forbidden.status).toBe(403);
  });
});

describe("DELETE /api/projects/{id}", () => {
  it("deletes the project and cascades to sticky notes and todos", async () => {
    const user = await registerUser();
    const { project } = await createProjectFor(user);

    await createNote(
      jsonRequest(`/api/projects/${project.id}/sticky-notes`, {
        cookie: user.accessCookie,
        body: { content: "note" },
      }),
      projectParams(project.id),
    );
    await createTodo(
      jsonRequest(`/api/projects/${project.id}/todos`, {
        cookie: user.accessCookie,
        body: { title: "todo" },
      }),
      projectParams(project.id),
    );

    const response = await deleteProject(
      getRequest(`/api/projects/${project.id}`, user.accessCookie),
      projectParams(project.id),
    );
    expect(response.status).toBe(204);

    const followUp = await getProject(
      getRequest(`/api/projects/${project.id}`, user.accessCookie),
      projectParams(project.id),
    );
    expect(followUp.status).toBe(404);

    const notes = await prisma.sticky_notes.findMany({
      where: { project_id: project.id },
    });
    expect(notes).toHaveLength(0);

    const todos = await prisma.todos.findMany({
      where: { project_id: project.id },
    });
    expect(todos).toHaveLength(0);
  });

  it("returns 403 for another user's project", async () => {
    const owner = await registerUser();
    const intruder = await registerUser();
    const { project } = await createProjectFor(owner);

    const response = await deleteProject(
      getRequest(`/api/projects/${project.id}`, intruder.accessCookie),
      projectParams(project.id),
    );

    expect(response.status).toBe(403);
  });
});
