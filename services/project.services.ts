import { Prisma } from "@/prisma/generated/client";
import { AppError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import type {
  CreateProjectInput,
  GithubConnectionStatusValue,
  ListProjectsInput,
  Project,
  ProjectBase,
  ProjectDetail,
  ProjectList,
  UpdateProjectInput,
} from "@/types/project.types";

type ProjectRecord = {
  id: string;
  title: string;
  description: string | null;
  created_at: Date;
  updated_at: Date;
};

function notFound(): AppError {
  return new AppError("Not Found", 404, "Project not found", "projects");
}

function forbidden(): AppError {
  return new AppError(
    "Forbidden",
    403,
    "You are not authorized to access this resource",
    "auth",
  );
}

function titleConflict(): AppError {
  return new AppError(
    "Conflict",
    409,
    "A project with this title already exists",
    "projects",
  );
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

async function findOwnedProject(userId: string, projectId: string) {
  const project = await prisma.projects.findUnique({ where: { id: projectId } });

  if (!project) {
    throw notFound();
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
      include: { github_connections: { select: { id: true } } },
    }),
    prisma.projects.count({ where }),
  ]);

  return {
    projects: projects.map(
      (project): Project => ({
        ...toProjectBase(project),
        has_github_connection: project.github_connections !== null,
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
    },
  });

  if (!project) {
    throw notFound();
  }

  if (project.user_id !== userId) {
    throw forbidden();
  }

  const connection = project.github_connections;
  const latestSummary = project.summary[0];

  return {
    ...toProjectBase(project),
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
