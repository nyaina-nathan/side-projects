import { beforeEach, describe, expect, it, vi } from "vitest";
import { AppError } from "@/lib/errors";

const prismaMock = vi.hoisted(() => ({
  projects: {
    findUnique: vi.fn(),
  },
  sticky_notes: {
    create: vi.fn(),
    findUnique: vi.fn(),
    findMany: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
  },
}));

vi.mock("@/lib/prisma", () => ({ prisma: prismaMock }));

import {
  createStickyNote,
  deleteStickyNote,
  listStickyNotes,
  updateStickyNote,
} from "@/services/sticky-note.services";
import {
  validateCreateStickyNote,
  validateStickyNoteId,
  validateUpdateStickyNote,
} from "@/validators/sticky-note.validators";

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

const noteRow = {
  id: "note-1",
  project_id: PROJECT_ID,
  content: "remember this",
  created_at: new Date("2026-01-01T00:00:00.000Z"),
  updated_at: new Date("2026-01-02T00:00:00.000Z"),
};

const noteWithOwner = {
  ...noteRow,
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

describe("listStickyNotes", () => {
  it("throws 404 when the project does not exist", async () => {
    prismaMock.projects.findUnique.mockResolvedValue(null);

    await expect(listStickyNotes(USER_ID, PROJECT_ID)).rejects.toMatchObject({
      status: 404,
      message: "Project not found",
    });
  });

  it("returns the mapped notes, newest first", async () => {
    prismaMock.projects.findUnique.mockResolvedValue(projectRow);
    prismaMock.sticky_notes.findMany.mockResolvedValue([noteRow]);

    const result = await listStickyNotes(USER_ID, PROJECT_ID);

    expect(prismaMock.sticky_notes.findMany).toHaveBeenCalledWith({
      where: { project_id: PROJECT_ID },
      orderBy: { created_at: "desc" },
    });
    expect(result).toEqual({
      sticky_notes: [
        {
          id: "note-1",
          content: "remember this",
          created_at: "2026-01-01T00:00:00.000Z",
          updated_at: "2026-01-02T00:00:00.000Z",
        },
      ],
    });
  });
});

describe("createStickyNote", () => {
  it("throws 404 when the project does not exist", async () => {
    prismaMock.projects.findUnique.mockResolvedValue(null);

    await expect(
      createStickyNote(USER_ID, PROJECT_ID, { content: "x" }),
    ).rejects.toMatchObject({ status: 404 });
  });

  it("creates and maps the note", async () => {
    prismaMock.projects.findUnique.mockResolvedValue(projectRow);
    prismaMock.sticky_notes.create.mockResolvedValue(noteRow);

    const result = await createStickyNote(USER_ID, PROJECT_ID, {
      content: "remember this",
    });

    expect(prismaMock.sticky_notes.create).toHaveBeenCalledWith({
      data: { project_id: PROJECT_ID, content: "remember this" },
    });
    expect(result.id).toBe("note-1");
  });
});

describe("updateStickyNote", () => {
  it("throws 404 when the note does not exist", async () => {
    prismaMock.sticky_notes.findUnique.mockResolvedValue(null);

    await expect(
      updateStickyNote(USER_ID, "note-1", { content: "x" }),
    ).rejects.toMatchObject({
      status: 404,
      message: "Sticky note not found",
    });
  });

  it("throws 403 when the note belongs to another user's project", async () => {
    prismaMock.sticky_notes.findUnique.mockResolvedValue({
      ...noteRow,
      projects: { user_id: "someone-else" },
    });

    await expect(
      updateStickyNote(USER_ID, "note-1", { content: "x" }),
    ).rejects.toMatchObject({ status: 403 });
  });

  it("replaces the content and maps the note", async () => {
    prismaMock.sticky_notes.findUnique.mockResolvedValue(noteWithOwner);
    prismaMock.sticky_notes.update.mockResolvedValue({
      ...noteRow,
      content: "updated",
    });

    const result = await updateStickyNote(USER_ID, "note-1", {
      content: "updated",
    });

    expect(prismaMock.sticky_notes.update).toHaveBeenCalledWith({
      where: { id: "note-1" },
      data: { content: "updated" },
    });
    expect(result.content).toBe("updated");
  });
});

describe("deleteStickyNote", () => {
  it("throws 404 when the note does not exist", async () => {
    prismaMock.sticky_notes.findUnique.mockResolvedValue(null);

    await expect(
      deleteStickyNote(USER_ID, "note-1"),
    ).rejects.toMatchObject({ status: 404 });
  });

  it("throws 403 when the note belongs to another user's project", async () => {
    prismaMock.sticky_notes.findUnique.mockResolvedValue({
      ...noteRow,
      projects: { user_id: "someone-else" },
    });

    await expect(
      deleteStickyNote(USER_ID, "note-1"),
    ).rejects.toMatchObject({ status: 403 });
  });

  it("deletes an owned note", async () => {
    prismaMock.sticky_notes.findUnique.mockResolvedValue(noteWithOwner);
    prismaMock.sticky_notes.delete.mockResolvedValue(noteRow);

    await deleteStickyNote(USER_ID, "note-1");

    expect(prismaMock.sticky_notes.delete).toHaveBeenCalledWith({
      where: { id: "note-1" },
    });
  });
});

describe("validateCreateStickyNote", () => {
  it("trims and returns the content", () => {
    expect(validateCreateStickyNote({ content: "  hi  " })).toEqual({
      content: "hi",
    });
  });

  it("throws 422 for a missing body", () => {
    expect(getError(() => validateCreateStickyNote(undefined)).status).toBe(
      422,
    );
  });

  it("throws 422 for whitespace-only content", () => {
    expect(
      getError(() => validateCreateStickyNote({ content: "   " })).message,
    ).toContain("Invalid fields: content");
    expect(
      getError(() => validateCreateStickyNote({ content: "" })).status,
    ).toBe(422);
  });

  it("throws 422 for unrecognized fields", () => {
    expect(
      getError(() => validateCreateStickyNote({ content: "x", extra: 1 }))
        .message,
    ).toContain("Unrecognized fields: extra.");
  });
});

describe("validateUpdateStickyNote", () => {
  it("trims and returns the content", () => {
    expect(validateUpdateStickyNote({ content: "  hi  " })).toEqual({
      content: "hi",
    });
  });

  it("throws 422 for whitespace-only content", () => {
    expect(
      getError(() => validateUpdateStickyNote({ content: "   " })).status,
    ).toBe(422);
  });
});

describe("validateStickyNoteId", () => {
  const id = "3f2504e0-4f89-41d3-9a0c-0305e82c3301";

  it("returns a valid uuid", () => {
    expect(validateStickyNoteId(id)).toBe(id);
  });

  it("throws 404 for a malformed id", () => {
    expect(getError(() => validateStickyNoteId("nope"))).toMatchObject({
      status: 404,
      message: "Sticky note not found",
    });
  });
});
