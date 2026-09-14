import { Prisma } from "@/prisma/generated/client";
import { AppError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import type {
  CreateProjectInput,
  ListProjectsInput,
  Project,
  ProjectBase,
  ProjectList,
} from "@/types/project.types";

type ProjectRecord = {
  id: string;
  title: string;
  description: string | null;
  created_at: Date;
  updated_at: Date;
};

function toProjectBase(project: ProjectRecord): ProjectBase {
  return {
    id: project.id,
    title: project.title,
    description: project.description,
    created_at: project.created_at.toISOString(),
    updated_at: project.updated_at.toISOString(),
  };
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
    throw new AppError(
      "Conflict",
      409,
      "A project with this title already exists",
      "projects",
    );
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
