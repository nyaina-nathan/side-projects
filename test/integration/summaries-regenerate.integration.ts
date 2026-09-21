import { beforeEach, describe, expect, it, vi } from "vitest";
import { POST as createProject } from "@/app/api/projects/route";
import { POST as generate } from "@/app/api/projects/[project_id]/summaries/generate/route";
import { POST as prepare } from "@/app/api/projects/[project_id]/summaries/prepare/route";
import { generateSummary } from "@/lib/openrouter";
import { prisma } from "@/lib/prisma";
import { truncateAll } from "./db";
import {
  createGithubConnection,
  jsonRequest,
  registerUser,
  type TestUser,
} from "./helpers";

vi.mock("@/lib/openrouter", () => ({ generateSummary: vi.fn() }));

vi.mock("@/lib/github", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/github")>();
  return {
    ...actual,
    fetchCommitDiff: vi.fn().mockResolvedValue("diff --git a/x b/x"),
    fetchReadme: vi.fn().mockResolvedValue("# Readme"),
    fetchRepoFile: vi.fn().mockResolvedValue('{"name":"myproject"}'),
  };
});

const mockGenerateSummary = vi.mocked(generateSummary);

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

  return (await response.json()) as { id: string };
}

async function createCommit(
  projectId: string,
  sha: string,
  authoredAt: Date,
  createdAt: Date,
) {
  return prisma.commits.create({
    data: {
      project_id: projectId,
      sha,
      message: `commit ${sha.slice(0, 7)}`,
      author_name: "Ada Dev",
      author_username: "adadev",
      authored_at: authoredAt,
      url: `https://github.com/adadev/myproject/commit/${sha}`,
      created_at: createdAt,
    },
  });
}

async function createSummary(projectId: string, createdAt: Date) {
  return prisma.summary.create({
    data: {
      project_id: projectId,
      content: "existing summary",
      created_at: createdAt,
    },
  });
}

beforeEach(async () => {
  await truncateAll();
  mockGenerateSummary.mockReset();
  mockGenerateSummary.mockResolvedValue(
    "Fresh summary.\n\nNext Steps\n- keep going",
  );
});

describe("POST /api/projects/{project_id}/summaries/prepare", () => {
  it("rejects without a cookie with 401", async () => {
    const id = crypto.randomUUID();

    const response = await prepare(
      jsonRequest(`/api/projects/${id}/summaries/prepare`),
      projectParams(id),
    );

    expect(response.status).toBe(401);
  });

  it("returns 404 for an unknown project and 403 for another user's", async () => {
    const owner = await registerUser();
    const intruder = await registerUser();
    const project = await createProjectFor(owner);
    const unknown = crypto.randomUUID();

    const missing = await prepare(
      jsonRequest(`/api/projects/${unknown}/summaries/prepare`, {
        cookie: owner.accessCookie,
      }),
      projectParams(unknown),
    );
    expect(missing.status).toBe(404);

    const forbidden = await prepare(
      jsonRequest(`/api/projects/${project.id}/summaries/prepare`, {
        cookie: intruder.accessCookie,
      }),
      projectParams(project.id),
    );
    expect(forbidden.status).toBe(403);
  });

  it("returns 409 when the project has no GitHub connection", async () => {
    const user = await registerUser();
    const project = await createProjectFor(user);

    const response = await prepare(
      jsonRequest(`/api/projects/${project.id}/summaries/prepare`, {
        cookie: user.accessCookie,
      }),
      projectParams(project.id),
    );

    expect(response.status).toBe(409);
  });

  it("returns the full context when changes are detected", async () => {
    const user = await registerUser();
    const project = await createProjectFor(user);
    await createGithubConnection(project.id, user.id);
    await createCommit(
      project.id,
      "a".repeat(40),
      new Date("2026-01-01T00:00:00.000Z"),
      new Date("2026-01-01T00:00:00.000Z"),
    );

    const response = await prepare(
      jsonRequest(`/api/projects/${project.id}/summaries/prepare`, {
        cookie: user.accessCookie,
      }),
      projectParams(project.id),
    );

    expect(response.status).toBe(200);
    const body = (await response.json()) as {
      changed: true;
      context: {
        project: { title: string };
        diffs: string;
        commits: { sha: string }[];
      };
    };
    expect(body.changed).toBe(true);
    expect(body.context.project.title).toBe("My project");
    expect(body.context.diffs).toContain("diff --git a/x b/x");
    expect(body.context.commits).toHaveLength(1);
  });

  it("returns the cached summary when nothing changed", async () => {
    const user = await registerUser();
    const project = await createProjectFor(user);
    await createGithubConnection(project.id, user.id);
    await createCommit(
      project.id,
      "a".repeat(40),
      new Date("2026-01-01T00:00:00.000Z"),
      new Date("2026-01-01T00:00:00.000Z"),
    );
    const existing = await createSummary(
      project.id,
      new Date("2026-02-01T00:00:00.000Z"),
    );

    const response = await prepare(
      jsonRequest(`/api/projects/${project.id}/summaries/prepare`, {
        cookie: user.accessCookie,
      }),
      projectParams(project.id),
    );

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toMatchObject({
      changed: false,
      summary: { id: existing.id, content: "existing summary" },
    });
  });
});

describe("POST /api/projects/{project_id}/summaries/generate", () => {
  it("rejects without a cookie with 401", async () => {
    const id = crypto.randomUUID();

    const response = await generate(
      jsonRequest(`/api/projects/${id}/summaries/generate`, {
        body: { context: {} },
      }),
      projectParams(id),
    );

    expect(response.status).toBe(401);
  });

  it("returns 404 for an unknown project and 403 for another user's", async () => {
    const owner = await registerUser();
    const intruder = await registerUser();
    const project = await createProjectFor(owner);
    const unknown = crypto.randomUUID();

    const missing = await generate(
      jsonRequest(`/api/projects/${unknown}/summaries/generate`, {
        cookie: owner.accessCookie,
        body: { context: {} },
      }),
      projectParams(unknown),
    );
    expect(missing.status).toBe(404);

    const forbidden = await generate(
      jsonRequest(`/api/projects/${project.id}/summaries/generate`, {
        cookie: intruder.accessCookie,
        body: { context: {} },
      }),
      projectParams(project.id),
    );
    expect(forbidden.status).toBe(403);
  });

  it("generates and persists a summary from a prepared context", async () => {
    const user = await registerUser();
    const project = await createProjectFor(user);
    await createGithubConnection(project.id, user.id);
    await createCommit(
      project.id,
      "a".repeat(40),
      new Date("2026-01-01T00:00:00.000Z"),
      new Date("2026-01-01T00:00:00.000Z"),
    );

    const prepareResponse = await prepare(
      jsonRequest(`/api/projects/${project.id}/summaries/prepare`, {
        cookie: user.accessCookie,
      }),
      projectParams(project.id),
    );

    const { context } = (await prepareResponse.json()) as {
      changed: true;
      context: Record<string, unknown>;
    };

    const response = await generate(
      jsonRequest(`/api/projects/${project.id}/summaries/generate`, {
        cookie: user.accessCookie,
        body: context,
      }),
      projectParams(project.id),
    );

    expect(response.status).toBe(200);
    const body = (await response.json()) as {
      regenerated: boolean;
      summary: { id: string; content: string };
    };
    expect(body.regenerated).toBe(true);
    expect(body.summary.content).toContain("Fresh summary");
    expect(mockGenerateSummary).toHaveBeenCalledTimes(1);

    const stored = await prisma.summary.findMany({
      where: { project_id: project.id },
    });
    expect(stored).toHaveLength(1);
  });

  it("regenerates when a new commit was synced after the last summary", async () => {
    const user = await registerUser();
    const project = await createProjectFor(user);
    await createGithubConnection(project.id, user.id);
    await createSummary(project.id, new Date("2026-02-01T00:00:00.000Z"));
    await createCommit(
      project.id,
      "a".repeat(40),
      new Date("2026-01-15T00:00:00.000Z"),
      new Date("2026-02-02T00:00:00.000Z"),
    );

    const prepareResponse = await prepare(
      jsonRequest(`/api/projects/${project.id}/summaries/prepare`, {
        cookie: user.accessCookie,
      }),
      projectParams(project.id),
    );

    const { context } = (await prepareResponse.json()) as {
      changed: true;
      context: Record<string, unknown>;
    };

    const response = await generate(
      jsonRequest(`/api/projects/${project.id}/summaries/generate`, {
        cookie: user.accessCookie,
        body: context,
      }),
      projectParams(project.id),
    );

    const body = (await response.json()) as { regenerated: boolean };
    expect(body.regenerated).toBe(true);
    expect(mockGenerateSummary).toHaveBeenCalledTimes(1);

    const stored = await prisma.summary.count({
      where: { project_id: project.id },
    });
    expect(stored).toBe(2);
  });

  it("regenerates when the sticky note changed after the last summary", async () => {
    const user = await registerUser();
    const project = await createProjectFor(user);
    await createGithubConnection(project.id, user.id);
    await createSummary(project.id, new Date("2026-02-01T00:00:00.000Z"));
    await prisma.sticky_notes.create({
      data: {
        project_id: project.id,
        content: "remember the webhook retry",
        created_at: new Date("2026-01-01T00:00:00.000Z"),
        updated_at: new Date("2026-02-05T00:00:00.000Z"),
      },
    });

    const prepareResponse = await prepare(
      jsonRequest(`/api/projects/${project.id}/summaries/prepare`, {
        cookie: user.accessCookie,
      }),
      projectParams(project.id),
    );

    const { context } = (await prepareResponse.json()) as {
      changed: true;
      context: Record<string, unknown>;
    };

    const response = await generate(
      jsonRequest(`/api/projects/${project.id}/summaries/generate`, {
        cookie: user.accessCookie,
        body: context,
      }),
      projectParams(project.id),
    );

    const body = (await response.json()) as { regenerated: boolean };
    expect(body.regenerated).toBe(true);
    expect(mockGenerateSummary).toHaveBeenCalledTimes(1);
  });

  it("returns 500 and writes nothing when summary generation fails", async () => {
    const user = await registerUser();
    const project = await createProjectFor(user);
    await createGithubConnection(project.id, user.id);
    mockGenerateSummary.mockRejectedValue(new Error("openrouter down"));

    const response = await generate(
      jsonRequest(`/api/projects/${project.id}/summaries/generate`, {
        cookie: user.accessCookie,
        body: {
          project: { title: "My project", description: null },
          repo: { owner: "adadev", name: "myproject", branch: "main" },
          commits: [],
          diffs: "",
          readme: null,
          manifest: null,
          note: null,
        },
      }),
      projectParams(project.id),
    );

    expect(response.status).toBe(500);
    const stored = await prisma.summary.count({
      where: { project_id: project.id },
    });
    expect(stored).toBe(0);
  });
});
