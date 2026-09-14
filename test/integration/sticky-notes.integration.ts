import { beforeEach, describe, expect, it } from "vitest";
import { POST as createProject } from "@/app/api/projects/route";
import {
  GET as listNotes,
  POST as createNote,
} from "@/app/api/projects/[project_id]/sticky-notes/route";
import {
  DELETE as deleteNote,
  PATCH as patchNote,
} from "@/app/api/sticky-notes/[id]/route";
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
const noteParams = (id: string) => ({ params: Promise.resolve({ id }) });

async function createProjectFor(user: TestUser, title = "My project") {
  const response = await createProject(
    jsonRequest("/api/projects", {
      cookie: user.accessCookie,
      body: { title },
    }),
  );

  return (await response.json()) as { id: string };
}

async function createNoteFor(
  user: TestUser,
  projectId: string,
  content = "remember this",
) {
  const response = await createNote(
    jsonRequest(`/api/projects/${projectId}/sticky-notes`, {
      cookie: user.accessCookie,
      body: { content },
    }),
    projectParams(projectId),
  );

  return { response, note: await response.json() };
}

beforeEach(async () => {
  await truncateAll();
});

describe("auth", () => {
  it("rejects listing without a cookie with 401", async () => {
    const response = await listNotes(
      getRequest("/api/projects/some-id/sticky-notes"),
      projectParams(crypto.randomUUID()),
    );
    expect(response.status).toBe(401);
  });

  it("rejects creating without a cookie with 401", async () => {
    const response = await createNote(
      jsonRequest("/api/projects/some-id/sticky-notes", {
        body: { content: "x" },
      }),
      projectParams(crypto.randomUUID()),
    );
    expect(response.status).toBe(401);
  });

  it("rejects updating and deleting without a cookie with 401", async () => {
    const id = crypto.randomUUID();

    const patched = await patchNote(
      jsonRequest(`/api/sticky-notes/${id}`, {
        method: "PATCH",
        body: { content: "x" },
      }),
      noteParams(id),
    );
    expect(patched.status).toBe(401);

    const removed = await deleteNote(
      getRequest(`/api/sticky-notes/${id}`),
      noteParams(id),
    );
    expect(removed.status).toBe(401);
  });
});

describe("POST /api/projects/{project_id}/sticky-notes", () => {
  it("creates and persists the note", async () => {
    const user = await registerUser();
    const project = await createProjectFor(user);

    const { response, note } = await createNoteFor(user, project.id);

    expect(response.status).toBe(201);
    expect(note.content).toBe("remember this");

    const stored = await prisma.sticky_notes.findUnique({
      where: { id: note.id },
    });
    expect(stored?.project_id).toBe(project.id);
  });

  it("returns 404 for an unknown project", async () => {
    const user = await registerUser();
    const id = crypto.randomUUID();

    const response = await createNote(
      jsonRequest(`/api/projects/${id}/sticky-notes`, {
        cookie: user.accessCookie,
        body: { content: "x" },
      }),
      projectParams(id),
    );

    expect(response.status).toBe(404);
  });

  it("returns 403 for another user's project", async () => {
    const owner = await registerUser();
    const intruder = await registerUser();
    const project = await createProjectFor(owner);

    const response = await createNote(
      jsonRequest(`/api/projects/${project.id}/sticky-notes`, {
        cookie: intruder.accessCookie,
        body: { content: "x" },
      }),
      projectParams(project.id),
    );

    expect(response.status).toBe(403);
  });

  it("rejects blank content with 422", async () => {
    const user = await registerUser();
    const project = await createProjectFor(user);

    const { response } = await createNoteFor(user, project.id, "   ");

    expect(response.status).toBe(422);
  });

  it("rejects a missing body with 422", async () => {
    const user = await registerUser();
    const project = await createProjectFor(user);

    const response = await createNote(
      jsonRequest(`/api/projects/${project.id}/sticky-notes`, {
        cookie: user.accessCookie,
      }),
      projectParams(project.id),
    );

    expect(response.status).toBe(422);
  });
});

describe("GET /api/projects/{project_id}/sticky-notes", () => {
  it("lists the project's notes newest first", async () => {
    const user = await registerUser();
    const project = await createProjectFor(user);
    const older = await createNoteFor(user, project.id, "older");
    const newer = await createNoteFor(user, project.id, "newer");

    await prisma.sticky_notes.update({
      where: { id: older.note.id },
      data: { created_at: new Date("2026-01-01T00:00:00.000Z") },
    });
    await prisma.sticky_notes.update({
      where: { id: newer.note.id },
      data: { created_at: new Date("2026-02-01T00:00:00.000Z") },
    });

    const response = await listNotes(
      getRequest(`/api/projects/${project.id}/sticky-notes`, user.accessCookie),
      projectParams(project.id),
    );

    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.sticky_notes.map((n: { content: string }) => n.content)).toEqual(
      ["newer", "older"],
    );
  });

  it("returns 404 for an unknown project", async () => {
    const user = await registerUser();
    const id = crypto.randomUUID();

    const response = await listNotes(
      getRequest(`/api/projects/${id}/sticky-notes`, user.accessCookie),
      projectParams(id),
    );

    expect(response.status).toBe(404);
  });
});

describe("PATCH /api/sticky-notes/{id}", () => {
  it("replaces the content", async () => {
    const user = await registerUser();
    const project = await createProjectFor(user);
    const { note } = await createNoteFor(user, project.id);

    const response = await patchNote(
      jsonRequest(`/api/sticky-notes/${note.id}`, {
        method: "PATCH",
        cookie: user.accessCookie,
        body: { content: "updated" },
      }),
      noteParams(note.id),
    );

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toMatchObject({
      id: note.id,
      content: "updated",
    });
  });

  it("returns 404 for an unknown note", async () => {
    const user = await registerUser();
    const id = crypto.randomUUID();

    const response = await patchNote(
      jsonRequest(`/api/sticky-notes/${id}`, {
        method: "PATCH",
        cookie: user.accessCookie,
        body: { content: "x" },
      }),
      noteParams(id),
    );

    expect(response.status).toBe(404);
  });

  it("returns 403 for another user's note", async () => {
    const owner = await registerUser();
    const intruder = await registerUser();
    const project = await createProjectFor(owner);
    const { note } = await createNoteFor(owner, project.id);

    const response = await patchNote(
      jsonRequest(`/api/sticky-notes/${note.id}`, {
        method: "PATCH",
        cookie: intruder.accessCookie,
        body: { content: "x" },
      }),
      noteParams(note.id),
    );

    expect(response.status).toBe(403);
  });

  it("rejects blank content with 422", async () => {
    const user = await registerUser();
    const project = await createProjectFor(user);
    const { note } = await createNoteFor(user, project.id);

    const response = await patchNote(
      jsonRequest(`/api/sticky-notes/${note.id}`, {
        method: "PATCH",
        cookie: user.accessCookie,
        body: { content: "  " },
      }),
      noteParams(note.id),
    );

    expect(response.status).toBe(422);
  });
});

describe("DELETE /api/sticky-notes/{id}", () => {
  it("deletes the note", async () => {
    const user = await registerUser();
    const project = await createProjectFor(user);
    const { note } = await createNoteFor(user, project.id);

    const response = await deleteNote(
      getRequest(`/api/sticky-notes/${note.id}`, user.accessCookie),
      noteParams(note.id),
    );

    expect(response.status).toBe(204);
    await expect(
      prisma.sticky_notes.findUnique({ where: { id: note.id } }),
    ).resolves.toBeNull();
  });

  it("returns 404 for an unknown note", async () => {
    const user = await registerUser();
    const id = crypto.randomUUID();

    const response = await deleteNote(
      getRequest(`/api/sticky-notes/${id}`, user.accessCookie),
      noteParams(id),
    );

    expect(response.status).toBe(404);
  });

  it("returns 403 for another user's note", async () => {
    const owner = await registerUser();
    const intruder = await registerUser();
    const project = await createProjectFor(owner);
    const { note } = await createNoteFor(owner, project.id);

    const response = await deleteNote(
      getRequest(`/api/sticky-notes/${note.id}`, intruder.accessCookie),
      noteParams(note.id),
    );

    expect(response.status).toBe(403);
  });
});
