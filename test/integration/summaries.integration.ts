import { beforeEach, describe, expect, it } from "vitest";
import { POST as createProject } from "@/app/api/projects/route";
import { GET as listSummaries } from "@/app/api/projects/[project_id]/summaries/route";
import { GET as getLatestSummary } from "@/app/api/projects/[project_id]/summaries/latest/route";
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

  return (await response.json()) as { id: string };
}

async function createSummaryFor(
  projectId: string,
  content: string,
  createdAt: Date,
) {
  return prisma.summary.create({
    data: { project_id: projectId, content, created_at: createdAt },
  });
}

beforeEach(async () => {
  await truncateAll();
});

describe("auth", () => {
  it("rejects listing without a cookie with 401", async () => {
    const response = await listSummaries(
      getRequest("/api/projects/some-id/summaries"),
      projectParams(crypto.randomUUID()),
    );
    expect(response.status).toBe(401);
  });

  it("rejects fetching the latest without a cookie with 401", async () => {
    const response = await getLatestSummary(
      getRequest("/api/projects/some-id/summaries/latest"),
      projectParams(crypto.randomUUID()),
    );
    expect(response.status).toBe(401);
  });
});

describe("GET /api/projects/{project_id}/summaries", () => {
  it("returns an empty list and zero total when there are no summaries", async () => {
    const user = await registerUser();
    const project = await createProjectFor(user);

    const response = await listSummaries(
      getRequest(
        `/api/projects/${project.id}/summaries`,
        user.accessCookie,
      ),
      projectParams(project.id),
    );

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      summaries: [],
      total: 0,
    });
  });

  it("lists the project's summaries newest first with the total", async () => {
    const user = await registerUser();
    const project = await createProjectFor(user);
    await createSummaryFor(
      project.id,
      "older",
      new Date("2026-01-01T00:00:00.000Z"),
    );
    await createSummaryFor(
      project.id,
      "newer",
      new Date("2026-02-01T00:00:00.000Z"),
    );

    const response = await listSummaries(
      getRequest(
        `/api/projects/${project.id}/summaries`,
        user.accessCookie,
      ),
      projectParams(project.id),
    );

    expect(response.status).toBe(200);
    const body = (await response.json()) as {
      summaries: { content: string }[];
      total: number;
    };
    expect(body.summaries.map((s) => s.content)).toEqual(["newer", "older"]);
    expect(body.total).toBe(2);
  });

  it("paginates with limit and offset", async () => {
    const user = await registerUser();
    const project = await createProjectFor(user);
    await createSummaryFor(
      project.id,
      "first",
      new Date("2026-01-01T00:00:00.000Z"),
    );
    await createSummaryFor(
      project.id,
      "second",
      new Date("2026-02-01T00:00:00.000Z"),
    );
    await createSummaryFor(
      project.id,
      "third",
      new Date("2026-03-01T00:00:00.000Z"),
    );

    const response = await listSummaries(
      getRequest(
        `/api/projects/${project.id}/summaries?limit=1&offset=1`,
        user.accessCookie,
      ),
      projectParams(project.id),
    );

    expect(response.status).toBe(200);
    const body = (await response.json()) as {
      summaries: { content: string }[];
      total: number;
    };
    expect(body.summaries.map((s) => s.content)).toEqual(["second"]);
    expect(body.total).toBe(3);
  });

  it("returns 404 for an unknown project", async () => {
    const user = await registerUser();
    const id = crypto.randomUUID();

    const response = await listSummaries(
      getRequest(`/api/projects/${id}/summaries`, user.accessCookie),
      projectParams(id),
    );

    expect(response.status).toBe(404);
  });

  it("returns 403 for another user's project", async () => {
    const owner = await registerUser();
    const intruder = await registerUser();
    const project = await createProjectFor(owner);

    const response = await listSummaries(
      getRequest(
        `/api/projects/${project.id}/summaries`,
        intruder.accessCookie,
      ),
      projectParams(project.id),
    );

    expect(response.status).toBe(403);
  });
});

describe("GET /api/projects/{project_id}/summaries/latest", () => {
  it("returns 204 when no summary has been generated", async () => {
    const user = await registerUser();
    const project = await createProjectFor(user);

    const response = await getLatestSummary(
      getRequest(
        `/api/projects/${project.id}/summaries/latest`,
        user.accessCookie,
      ),
      projectParams(project.id),
    );

    expect(response.status).toBe(204);
    expect(response.body).toBeNull();
  });

  it("returns the latest summary", async () => {
    const user = await registerUser();
    const project = await createProjectFor(user);
    await createSummaryFor(
      project.id,
      "older",
      new Date("2026-01-01T00:00:00.000Z"),
    );
    const latest = await createSummaryFor(
      project.id,
      "newest",
      new Date("2026-02-01T00:00:00.000Z"),
    );

    const response = await getLatestSummary(
      getRequest(
        `/api/projects/${project.id}/summaries/latest`,
        user.accessCookie,
      ),
      projectParams(project.id),
    );

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toMatchObject({
      id: latest.id,
      content: "newest",
    });
  });

  it("returns 404 for an unknown project", async () => {
    const user = await registerUser();
    const id = crypto.randomUUID();

    const response = await getLatestSummary(
      getRequest(`/api/projects/${id}/summaries/latest`, user.accessCookie),
      projectParams(id),
    );

    expect(response.status).toBe(404);
  });

  it("returns 403 for another user's project", async () => {
    const owner = await registerUser();
    const intruder = await registerUser();
    const project = await createProjectFor(owner);

    const response = await getLatestSummary(
      getRequest(
        `/api/projects/${project.id}/summaries/latest`,
        intruder.accessCookie,
      ),
      projectParams(project.id),
    );

    expect(response.status).toBe(403);
  });
});
