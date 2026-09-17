import { beforeEach, describe, expect, it } from "vitest";
import { POST as createProject } from "@/app/api/projects/route";
import { prisma } from "@/lib/prisma";
import { listHomeProjects } from "@/services/home.services";
import { truncateAll } from "./db";
import {
  createGithubConnection,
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

async function createCommit(projectId: string, index: number) {
  return prisma.commits.create({
    data: {
      project_id: projectId,
      sha: index.toString(16).padStart(40, "0"),
      message: `commit ${index}`,
      authored_at: new Date("2026-01-01T00:00:00.000Z"),
      url: `https://example.com/commits/${index}`,
    },
  });
}

beforeEach(async () => {
  await truncateAll();
});

describe("listHomeProjects", () => {
  it("returns an empty list for a user without projects", async () => {
    const user = await registerUser();

    await expect(listHomeProjects(user.id)).resolves.toEqual([]);
  });

  it("attaches commit counts and github connection flags", async () => {
    const user = await registerUser();
    const withCommits = await createProjectFor(user, "study-buddy");
    await createProjectFor(user, "design-system");

    await createCommit(withCommits.id, 1);
    await createCommit(withCommits.id, 2);
    await createGithubConnection(withCommits.id, user.id);

    const projects = await listHomeProjects(user.id);
    const byTitle = new Map(projects.map((project) => [project.title, project]));

    expect(byTitle.get("study-buddy")).toMatchObject({
      commit_count: 2,
      has_github_connection: true,
    });
    expect(byTitle.get("design-system")).toMatchObject({
      commit_count: 0,
      has_github_connection: false,
    });
  });

  it("never returns another user's projects", async () => {
    const user = await registerUser();
    const other = await registerUser();
    await createProjectFor(user, "mine");
    await createProjectFor(other, "theirs");

    const projects = await listHomeProjects(user.id);

    expect(projects.map((project) => project.title)).toEqual(["mine"]);
  });
});
