import { beforeEach, describe, expect, it } from "vitest";
import {
  GET as listGroups,
  POST as createGroup,
} from "@/app/api/project-groups/route";
import {
  DELETE as deleteGroup,
  GET as getGroup,
  PATCH as patchGroup,
} from "@/app/api/project-groups/[group_id]/route";
import {
  DELETE as removeProject,
  POST as addProject,
} from "@/app/api/project-groups/[group_id]/projects/[project_id]/route";
import {
  GET as listProjects,
  POST as createProject,
} from "@/app/api/projects/route";
import {
  DELETE as deleteProject,
  GET as getProject,
} from "@/app/api/projects/[project_id]/route";
import { prisma } from "@/lib/prisma";
import { getProjectGroupPage } from "@/services/project-group.services";
import { truncateAll } from "./db";
import {
  getRequest,
  jsonRequest,
  registerUser,
  type TestUser,
} from "./helpers";

const groupParams = (group_id: string) => ({
  params: Promise.resolve({ group_id }),
});

const projectParams = (project_id: string) => ({
  params: Promise.resolve({ project_id }),
});

const membershipParams = (group_id: string, project_id: string) => ({
  params: Promise.resolve({ group_id, project_id }),
});

async function createGroupFor(user: TestUser, title = "Study Buddy") {
  const response = await createGroup(
    jsonRequest("/api/project-groups", {
      cookie: user.accessCookie,
      body: { title },
    }),
  );

  return { response, group: await response.json() };
}

async function createProjectFor(user: TestUser, title = "My project") {
  const response = await createProject(
    jsonRequest("/api/projects", {
      cookie: user.accessCookie,
      body: { title },
    }),
  );

  return { response, project: await response.json() };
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

describe("auth", () => {
  it("rejects listing without a cookie with 401", async () => {
    const response = await listGroups(getRequest("/api/project-groups"));
    expect(response.status).toBe(401);
  });

  it("rejects creating without a cookie with 401", async () => {
    const response = await createGroup(
      jsonRequest("/api/project-groups", { body: { title: "x" } }),
    );
    expect(response.status).toBe(401);
  });
});

describe("POST /api/project-groups", () => {
  it("creates and persists the group", async () => {
    const user = await registerUser();

    const { response, group } = await createGroupFor(user);

    expect(response.status).toBe(201);
    expect(group).toMatchObject({
      title: "Study Buddy",
      description: null,
    });

    const stored = await prisma.project_groups.findUnique({
      where: { id: group.id },
    });
    expect(stored?.user_id).toBe(user.id);
  });

  it("rejects a case-insensitive duplicate title with 409", async () => {
    const user = await registerUser();
    await createGroupFor(user, "Study Buddy");

    const { response } = await createGroupFor(user, "study buddy");

    expect(response.status).toBe(409);
  });

  it("rejects a blank title with 422", async () => {
    const user = await registerUser();

    const { response } = await createGroupFor(user, "   ");

    expect(response.status).toBe(422);
  });

  it("rejects a missing body with 422", async () => {
    const user = await registerUser();

    const response = await createGroup(
      jsonRequest("/api/project-groups", { cookie: user.accessCookie }),
    );

    expect(response.status).toBe(422);
  });
});

describe("GET /api/project-groups", () => {
  it("lists only the authenticated user's groups with counts and a total", async () => {
    const user = await registerUser();
    const other = await registerUser();
    const first = await createGroupFor(user, "First");
    await createGroupFor(user, "Second");
    await createGroupFor(other, "Not mine");

    const { project } = await createProjectFor(user);
    await createCommit(project.id, 1);
    await createCommit(project.id, 2);
    await addProject(
      jsonRequest(
        `/api/project-groups/${first.group.id}/projects/${project.id}`,
        { cookie: user.accessCookie },
      ),
      membershipParams(first.group.id, project.id),
    );

    const response = await listGroups(
      getRequest("/api/project-groups", user.accessCookie),
    );

    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.total).toBe(2);
    expect(body.groups.map((g: { title: string }) => g.title)).not.toContain(
      "Not mine",
    );

    const byTitle = new Map(
      body.groups.map((g: { title: string }) => [g.title, g]),
    );
    expect(byTitle.get("First")).toMatchObject({
      project_count: 1,
      total_commit_count: 2,
    });
    expect(byTitle.get("Second")).toMatchObject({
      project_count: 0,
      total_commit_count: 0,
    });
  });

  it("filters by title case-insensitively", async () => {
    const user = await registerUser();
    await createGroupFor(user, "Side Quest");
    await createGroupFor(user, "Other");

    const response = await listGroups(
      getRequest("/api/project-groups?title=side", user.accessCookie),
    );

    const body = await response.json();
    expect(body.total).toBe(1);
    expect(body.groups[0].title).toBe("Side Quest");
  });

  it("applies limit and offset and falls back on invalid values", async () => {
    const user = await registerUser();
    await createGroupFor(user, "First");
    await createGroupFor(user, "Second");

    const limited = await (
      await listGroups(
        getRequest("/api/project-groups?limit=1", user.accessCookie),
      )
    ).json();
    expect(limited.groups).toHaveLength(1);
    expect(limited.total).toBe(2);

    const fallback = await (
      await listGroups(
        getRequest(
          "/api/project-groups?limit=abc&offset=-5",
          user.accessCookie,
        ),
      )
    ).json();
    expect(fallback.groups).toHaveLength(2);
  });
});

describe("GET /api/project-groups/{id}", () => {
  it("returns the group detail with member projects", async () => {
    const user = await registerUser();
    const { group } = await createGroupFor(user);
    const { project } = await createProjectFor(user);
    await createCommit(project.id, 1);
    await addProject(
      jsonRequest(`/api/project-groups/${group.id}/projects/${project.id}`, {
        cookie: user.accessCookie,
      }),
      membershipParams(group.id, project.id),
    );

    const response = await getGroup(
      getRequest(`/api/project-groups/${group.id}`, user.accessCookie),
      groupParams(group.id),
    );

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toMatchObject({
      id: group.id,
      title: "Study Buddy",
      total_commit_count: 1,
      projects: [
        {
          id: project.id,
          title: "My project",
          has_github_connection: false,
          group: { id: group.id, title: "Study Buddy" },
          commit_count: 1,
        },
      ],
    });
  });

  it("returns 404 for an unknown or malformed group id", async () => {
    const user = await registerUser();
    const unknown = crypto.randomUUID();

    const missing = await getGroup(
      getRequest(`/api/project-groups/${unknown}`, user.accessCookie),
      groupParams(unknown),
    );
    expect(missing.status).toBe(404);

    const malformed = await getGroup(
      getRequest("/api/project-groups/not-a-uuid", user.accessCookie),
      groupParams("not-a-uuid"),
    );
    expect(malformed.status).toBe(404);
  });

  it("returns 403 for another user's group", async () => {
    const owner = await registerUser();
    const intruder = await registerUser();
    const { group } = await createGroupFor(owner);

    const response = await getGroup(
      getRequest(`/api/project-groups/${group.id}`, intruder.accessCookie),
      groupParams(group.id),
    );

    expect(response.status).toBe(403);
  });
});

describe("getProjectGroupPage", () => {
  it("returns each member project's todos and counts", async () => {
    const user = await registerUser();
    const { group } = await createGroupFor(user);
    const api = await createProjectFor(user, "study-buddy-api");
    const web = await createProjectFor(user, "study-buddy-web");

    for (const project of [api.project, web.project]) {
      await addProject(
        jsonRequest(`/api/project-groups/${group.id}/projects/${project.id}`, {
          cookie: user.accessCookie,
        }),
        membershipParams(group.id, project.id),
      );
    }

    await prisma.todos.create({
      data: {
        project_id: api.project.id,
        title: "Build API",
        status: "in_progress",
      },
    });
    await prisma.todos.create({
      data: {
        project_id: web.project.id,
        title: "Build UI",
        status: "todo",
        created_at: new Date("2026-01-02T00:00:00.000Z"),
      },
    });
    await prisma.todos.create({
      data: {
        project_id: web.project.id,
        title: "Ship UI",
        status: "done",
        created_at: new Date("2026-01-03T00:00:00.000Z"),
      },
    });

    const result = await getProjectGroupPage(user.id, group.id);
    const byTitle = new Map(
      result.projects.map((project) => [project.title, project]),
    );

    expect(byTitle.get("study-buddy-api")).toMatchObject({
      todos: [{ title: "Build API", status: "in_progress", deadline: null }],
      todo_counts: { all: 1, todo: 0, in_progress: 1, done: 0 },
    });
    expect(byTitle.get("study-buddy-web")).toMatchObject({
      todo_counts: { all: 2, todo: 1, in_progress: 0, done: 1 },
    });
    expect(byTitle.get("study-buddy-web")?.todos.map((todo) => todo.title)).toEqual([
      "Ship UI",
      "Build UI",
    ]);
  });
});

describe("PATCH /api/project-groups/{id}", () => {
  it("updates the title", async () => {
    const user = await registerUser();
    const { group } = await createGroupFor(user);

    const response = await patchGroup(
      jsonRequest(`/api/project-groups/${group.id}`, {
        method: "PATCH",
        cookie: user.accessCookie,
        body: { title: "Renamed" },
      }),
      groupParams(group.id),
    );

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toMatchObject({
      id: group.id,
      title: "Renamed",
    });
  });

  it("clears the description when an empty string is sent", async () => {
    const user = await registerUser();
    const { group } = await createGroupFor(user);
    await prisma.project_groups.update({
      where: { id: group.id },
      data: { description: "something" },
    });

    const response = await patchGroup(
      jsonRequest(`/api/project-groups/${group.id}`, {
        method: "PATCH",
        cookie: user.accessCookie,
        body: { description: "" },
      }),
      groupParams(group.id),
    );

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toMatchObject({
      description: null,
    });
  });

  it("rejects a duplicate title with 409 and an empty body with 422", async () => {
    const user = await registerUser();
    const { group } = await createGroupFor(user, "First");
    await createGroupFor(user, "Second");

    const duplicate = await patchGroup(
      jsonRequest(`/api/project-groups/${group.id}`, {
        method: "PATCH",
        cookie: user.accessCookie,
        body: { title: "second" },
      }),
      groupParams(group.id),
    );
    expect(duplicate.status).toBe(409);

    const empty = await patchGroup(
      jsonRequest(`/api/project-groups/${group.id}`, {
        method: "PATCH",
        cookie: user.accessCookie,
        body: {},
      }),
      groupParams(group.id),
    );
    expect(empty.status).toBe(422);
  });

  it("returns 404 and 403 appropriately", async () => {
    const owner = await registerUser();
    const intruder = await registerUser();
    const { group } = await createGroupFor(owner);
    const unknown = crypto.randomUUID();

    const missing = await patchGroup(
      jsonRequest(`/api/project-groups/${unknown}`, {
        method: "PATCH",
        cookie: owner.accessCookie,
        body: { title: "x" },
      }),
      groupParams(unknown),
    );
    expect(missing.status).toBe(404);

    const forbidden = await patchGroup(
      jsonRequest(`/api/project-groups/${group.id}`, {
        method: "PATCH",
        cookie: intruder.accessCookie,
        body: { title: "x" },
      }),
      groupParams(group.id),
    );
    expect(forbidden.status).toBe(403);
  });
});

describe("DELETE /api/project-groups/{id}", () => {
  it("deletes the group and its memberships but keeps the projects", async () => {
    const user = await registerUser();
    const { group } = await createGroupFor(user);
    const { project } = await createProjectFor(user);
    await addProject(
      jsonRequest(`/api/project-groups/${group.id}/projects/${project.id}`, {
        cookie: user.accessCookie,
      }),
      membershipParams(group.id, project.id),
    );

    const response = await deleteGroup(
      getRequest(`/api/project-groups/${group.id}`, user.accessCookie),
      groupParams(group.id),
    );
    expect(response.status).toBe(204);

    const memberships = await prisma.project_group_projects.findMany({
      where: { group_id: group.id },
    });
    expect(memberships).toHaveLength(0);

    const projectResponse = await getProject(
      getRequest(`/api/projects/${project.id}`, user.accessCookie),
      projectParams(project.id),
    );
    expect(projectResponse.status).toBe(200);
    await expect(projectResponse.json()).resolves.toMatchObject({
      group: null,
    });
  });

  it("returns 403 for another user's group", async () => {
    const owner = await registerUser();
    const intruder = await registerUser();
    const { group } = await createGroupFor(owner);

    const response = await deleteGroup(
      getRequest(`/api/project-groups/${group.id}`, intruder.accessCookie),
      groupParams(group.id),
    );

    expect(response.status).toBe(403);
  });
});

describe("POST /api/project-groups/{group_id}/projects/{project_id}", () => {
  it("adds a project and exposes the group on project responses", async () => {
    const user = await registerUser();
    const { group } = await createGroupFor(user);
    const { project } = await createProjectFor(user);

    const response = await addProject(
      jsonRequest(`/api/project-groups/${group.id}/projects/${project.id}`, {
        cookie: user.accessCookie,
      }),
      membershipParams(group.id, project.id),
    );

    expect(response.status).toBe(201);
    await expect(response.json()).resolves.toMatchObject({
      group_id: group.id,
      project_id: project.id,
    });

    const projectDetail = await getProject(
      getRequest(`/api/projects/${project.id}`, user.accessCookie),
      projectParams(project.id),
    );
    await expect(projectDetail.json()).resolves.toMatchObject({
      group: { id: group.id, title: "Study Buddy" },
    });

    const projectsList = await listProjects(
      getRequest("/api/projects", user.accessCookie),
    );
    const listBody = await projectsList.json();
    expect(listBody.projects[0].group).toEqual({
      id: group.id,
      title: "Study Buddy",
    });
  });

  it("rejects adding a project that is already in this or another group with 409", async () => {
    const user = await registerUser();
    const first = await createGroupFor(user, "First");
    const second = await createGroupFor(user, "Second");
    const { project } = await createProjectFor(user);

    const added = await addProject(
      jsonRequest(
        `/api/project-groups/${first.group.id}/projects/${project.id}`,
        { cookie: user.accessCookie },
      ),
      membershipParams(first.group.id, project.id),
    );
    expect(added.status).toBe(201);

    const duplicate = await addProject(
      jsonRequest(
        `/api/project-groups/${first.group.id}/projects/${project.id}`,
        { cookie: user.accessCookie },
      ),
      membershipParams(first.group.id, project.id),
    );
    expect(duplicate.status).toBe(409);

    const otherGroup = await addProject(
      jsonRequest(
        `/api/project-groups/${second.group.id}/projects/${project.id}`,
        { cookie: user.accessCookie },
      ),
      membershipParams(second.group.id, project.id),
    );
    expect(otherGroup.status).toBe(409);
  });

  it("returns 403 when the group or project belongs to another user", async () => {
    const owner = await registerUser();
    const intruder = await registerUser();
    const { group } = await createGroupFor(owner);
    const { project } = await createProjectFor(owner);

    const foreignGroup = await addProject(
      jsonRequest(`/api/project-groups/${group.id}/projects/${project.id}`, {
        cookie: intruder.accessCookie,
      }),
      membershipParams(group.id, project.id),
    );
    expect(foreignGroup.status).toBe(403);

    const intruderGroup = await createGroupFor(intruder, "Intruder group");
    const foreignProject = await addProject(
      jsonRequest(
        `/api/project-groups/${intruderGroup.group.id}/projects/${project.id}`,
        { cookie: intruder.accessCookie },
      ),
      membershipParams(intruderGroup.group.id, project.id),
    );
    expect(foreignProject.status).toBe(403);
  });

  it("returns 404 for an unknown group or project", async () => {
    const user = await registerUser();
    const { group } = await createGroupFor(user);
    const { project } = await createProjectFor(user);
    const unknown = crypto.randomUUID();

    const missingGroup = await addProject(
      jsonRequest(`/api/project-groups/${unknown}/projects/${project.id}`, {
        cookie: user.accessCookie,
      }),
      membershipParams(unknown, project.id),
    );
    expect(missingGroup.status).toBe(404);

    const missingProject = await addProject(
      jsonRequest(`/api/project-groups/${group.id}/projects/${unknown}`, {
        cookie: user.accessCookie,
      }),
      membershipParams(group.id, unknown),
    );
    expect(missingProject.status).toBe(404);
  });
});

describe("DELETE /api/project-groups/{group_id}/projects/{project_id}", () => {
  it("removes the membership and leaves the project intact", async () => {
    const user = await registerUser();
    const { group } = await createGroupFor(user);
    const { project } = await createProjectFor(user);
    await addProject(
      jsonRequest(`/api/project-groups/${group.id}/projects/${project.id}`, {
        cookie: user.accessCookie,
      }),
      membershipParams(group.id, project.id),
    );

    const response = await removeProject(
      getRequest(`/api/project-groups/${group.id}/projects/${project.id}`, user.accessCookie),
      membershipParams(group.id, project.id),
    );
    expect(response.status).toBe(204);

    const detail = await getGroup(
      getRequest(`/api/project-groups/${group.id}`, user.accessCookie),
      groupParams(group.id),
    );
    await expect(detail.json()).resolves.toMatchObject({
      projects: [],
      total_commit_count: 0,
    });

    const projectResponse = await getProject(
      getRequest(`/api/projects/${project.id}`, user.accessCookie),
      projectParams(project.id),
    );
    expect(projectResponse.status).toBe(200);
  });

  it("returns 404 when the project is not in the group", async () => {
    const user = await registerUser();
    const first = await createGroupFor(user, "First");
    const second = await createGroupFor(user, "Second");
    const { project } = await createProjectFor(user);
    await addProject(
      jsonRequest(
        `/api/project-groups/${first.group.id}/projects/${project.id}`,
        { cookie: user.accessCookie },
      ),
      membershipParams(first.group.id, project.id),
    );

    const response = await removeProject(
      getRequest(
        `/api/project-groups/${second.group.id}/projects/${project.id}`,
        user.accessCookie,
      ),
      membershipParams(second.group.id, project.id),
    );

    expect(response.status).toBe(404);
  });

  it("removes the membership when the project is deleted", async () => {
    const user = await registerUser();
    const { group } = await createGroupFor(user);
    const { project } = await createProjectFor(user);
    await addProject(
      jsonRequest(`/api/project-groups/${group.id}/projects/${project.id}`, {
        cookie: user.accessCookie,
      }),
      membershipParams(group.id, project.id),
    );

    const response = await deleteProject(
      getRequest(`/api/projects/${project.id}`, user.accessCookie),
      projectParams(project.id),
    );
    expect(response.status).toBe(204);

    const detail = await getGroup(
      getRequest(`/api/project-groups/${group.id}`, user.accessCookie),
      groupParams(group.id),
    );
    await expect(detail.json()).resolves.toMatchObject({
      projects: [],
      total_commit_count: 0,
    });
  });
});
