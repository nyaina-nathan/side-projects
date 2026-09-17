import { prisma } from "@/lib/prisma";
import { listProjects } from "@/services/project.services";
import type { HomeProject } from "@/types/home.types";

const HOME_PROJECT_LIMIT = 100;

export async function listHomeProjects(userId: string): Promise<HomeProject[]> {
  const { projects } = await listProjects(userId, {
    limit: HOME_PROJECT_LIMIT,
    offset: 0,
  });

  if (projects.length === 0) {
    return [];
  }

  const commitCounts = await prisma.commits.groupBy({
    by: ["project_id"],
    where: { project_id: { in: projects.map((project) => project.id) } },
    _count: { _all: true },
  });

  const countByProject = new Map(
    commitCounts.map((row) => [row.project_id, row._count._all]),
  );

  return projects.map((project) => ({
    ...project,
    commit_count: countByProject.get(project.id) ?? 0,
  }));
}
