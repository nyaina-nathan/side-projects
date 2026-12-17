import { Prisma } from "@/prisma/generated/client";
import { conflict, forbidden, notFound } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import type {
  CreateProjectInput,
  GithubConnectionStatusValue,
  ListProjectsInput,
  Project,
  ProjectBase,
  ProjectDetail,
  ProjectPageData,
  ProjectList,
  UpdateProjectInput,
} from "@/types/project.types";
import type { Commit } from "@/types/github.types";
import type { StickyNote } from "@/types/sticky-note.types";
import {
  TODO_STATUSES,
  type Todo,
  type TodoCounts,
  type TodoStatus,
} from "@/types/todo.types";

type ProjectRecord = {
  id: string;
  title: string;
  description: string | null;
  created_at: Date;
  updated_at: Date;
};

function titleConflict(): Error {
  return conflict("A project with this title already exists", "projects");
}

function toProjectBase(project: ProjectRecord): ProjectBase {
  return {
    id: project.id,
    title: project.title,
    description: project.description,
    created_at: project.created_at.toISOString(),
    updated_at: project.updated_at.toISOString(),
  };
}

export async function findOwnedProject(userId: string, projectId: string) {
  const project = await prisma.projects.findUnique({ where: { id: projectId } });

  if (!project) {
    throw notFound("Project not found", "projects");
  }

  if (project.user_id !== userId) {
    throw forbidden();
  }

  return project;
}

export async function createProject(
  userId: string,
  input: CreateProjectInput,
): Promise<ProjectBase> {
  const existing = await prisma.projects.findFirst({
    where: {
      user_id: userId,
      title: { equals: input.title, mode: "insensitive" },
    },
    select: { id: true },
  });

  if (existing) {
    throw titleConflict();
  }

  const project = await prisma.projects.create({
    data: {
      user_id: userId,
      title: input.title,
      description: input.description ?? null,
    },
  });

  return toProjectBase(project);
}

export async function listProjects(
  userId: string,
  input: ListProjectsInput,
): Promise<ProjectList> {
  const where: Prisma.projectsWhereInput = { user_id: userId };

  if (input.title) {
    where.title = { contains: input.title, mode: "insensitive" };
  }

  const [projects, total] = await prisma.$transaction([
    prisma.projects.findMany({
      where,
      skip: input.offset,
      take: input.limit,
      orderBy: { created_at: "desc" },
      include: {
        github_connections: { select: { id: true } },
        project_group_projects: {
          select: {
            project_groups: { select: { id: true, title: true } },
          },
        },
      },
    }),
    prisma.projects.count({ where }),
  ]);

  return {
    projects: projects.map(
      (project): Project => ({
        ...toProjectBase(project),
        has_github_connection: project.github_connections !== null,
        group: project.project_group_projects?.project_groups ?? null,
      }),
    ),
    total,
  };
}

export async function getProject(
  userId: string,
  projectId: string,
): Promise<ProjectDetail> {
  const project = await prisma.projects.findUnique({
    where: { id: projectId },
    include: {
      github_connections: true,
      summary: { orderBy: { created_at: "desc" }, take: 1 },
      project_group_projects: {
        select: {
          project_groups: { select: { id: true, title: true } },
        },
      },
    },
  });

  if (!project) {
    throw notFound("Project not found", "projects");
  }

  if (project.user_id !== userId) {
    throw forbidden();
  }

  const connection = project.github_connections;
  const latestSummary = project.summary[0];

  return {
    ...toProjectBase(project),
    group: project.project_group_projects?.project_groups ?? null,
    github_connection: connection
      ? {
          connected: true,
          repo_owner: connection.repo_owner,
          repo_name: connection.repo_name,
          status: connection.status as GithubConnectionStatusValue,
          last_synced_at: connection.last_synced_at
            ? connection.last_synced_at.toISOString()
            : null,
        }
      : null,
    latest_summary: latestSummary
      ? {
          id: latestSummary.id,
          content: latestSummary.content,
          created_at: latestSummary.created_at.toISOString(),
        }
      : null,
  };
}

export async function getProjectPage(
  userId: string,
  projectId: string,
): Promise<ProjectPageData> {
  const project = await findOwnedProject(userId, projectId);

  const [connection, summaries, commits, stickyNotes, todos, groupMembership] =
    await Promise.all([
      prisma.github_connections.findUnique({ where: { project_id: projectId } }),
      prisma.summary.findMany({
        where: { project_id: projectId },
        orderBy: { created_at: "desc" },
        take: 1,
      }),
      prisma.commits.findMany({
        where: { project_id: projectId },
        orderBy: [{ authored_at: "desc" }, { sha: "desc" }],
      }),
      prisma.sticky_notes.findMany({
        where: { project_id: projectId },
        orderBy: { created_at: "desc" },
      }),
      prisma.todos.findMany({
        where: { project_id: projectId },
        orderBy: { created_at: "desc" },
      }),
      prisma.project_group_projects.findUnique({
        where: { project_id: projectId },
        select: {
          project_groups: { select: { id: true, title: true } },
        },
      }),
    ]);

  const latestSummary = summaries[0];
  const todoCounts: TodoCounts = { all: 0, todo: 0, in_progress: 0, done: 0 };

  for (const todo of todos) {
    if ((TODO_STATUSES as readonly string[]).includes(todo.status)) {
      todoCounts[todo.status as TodoStatus] += 1;
      todoCounts.all += 1;
    }
  }

  return {
    ...toProjectBase(project),
    group: groupMembership?.project_groups ?? null,
    github_connection: connection
      ? {
          connected: true,
          repo_owner: connection.repo_owner,
          repo_name: connection.repo_name,
          status: connection.status as GithubConnectionStatusValue,
          last_synced_at: connection.last_synced_at
            ? connection.last_synced_at.toISOString()
            : null,
        }
      : null,
    latest_summary: latestSummary
      ? {
          id: latestSummary.id,
          content: latestSummary.content,
          created_at: latestSummary.created_at.toISOString(),
        }
      : null,
    commits: commits.map(
      (commit): Commit => ({
        id: commit.id,
        sha: commit.sha,
        message: commit.message,
        author_name: commit.author_name,
        author_username: commit.author_username,
        authored_at: commit.authored_at.toISOString(),
        url: commit.url,
        created_at: commit.created_at.toISOString(),
      }),
    ),
    sticky_notes: stickyNotes.map(
      (note): StickyNote => ({
        id: note.id,
        content: note.content,
        created_at: note.created_at.toISOString(),
        updated_at: note.updated_at.toISOString(),
      }),
    ),
    todos: todos.map(
      (todo): Todo => ({
        id: todo.id,
        title: todo.title,
        description: todo.description,
        status: todo.status as TodoStatus,
        deadline: todo.deadline
          ? todo.deadline.toISOString().slice(0, 10)
          : null,
        created_at: todo.created_at.toISOString(),
        updated_at: todo.updated_at.toISOString(),
      }),
    ),
    todo_counts: todoCounts,
  };
}

export async function updateProject(
  userId: string,
  projectId: string,
  input: UpdateProjectInput,
): Promise<ProjectBase> {
  await findOwnedProject(userId, projectId);

  const data: Prisma.projectsUpdateInput = {};

  if (input.title !== undefined) {
    const duplicate = await prisma.projects.findFirst({
      where: {
        user_id: userId,
        title: { equals: input.title, mode: "insensitive" },
        id: { not: projectId },
      },
      select: { id: true },
    });

    if (duplicate) {
      throw titleConflict();
    }

    data.title = input.title;
  }

  if (input.description !== undefined) {
    data.description = input.description === "" ? null : input.description;
  }

  try {
    const project = await prisma.projects.update({
      where: { id: projectId },
      data,
    });

    return toProjectBase(project);
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      throw titleConflict();
    }
    throw error;
  }
}

export async function deleteProject(
  userId: string,
  projectId: string,
): Promise<void> {
  await findOwnedProject(userId, projectId);
  await prisma.projects.delete({ where: { id: projectId } });
}
