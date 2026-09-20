import { prisma } from "@/lib/prisma";
import type { Stats } from "@/types/stats.types";

export async function getStats(userId: string): Promise<Stats> {
  const projects = await prisma.projects.findMany({
    where: { user_id: userId },
    select: { id: true, title: true, created_at: true },
  });

  if (projects.length === 0) {
    return {
      total_projects: 0,
      total_commits: 0,
      most_worked_project: null,
    };
  }

  const commitCounts = await prisma.commits.groupBy({
    by: ["project_id"],
    where: { project_id: { in: projects.map((project) => project.id) } },
    _count: { _all: true },
  });

  const countByProject = new Map(
    commitCounts.map((row) => [row.project_id, row._count._all]),
  );

  let totalCommits = 0;
  let mostWorked: (typeof projects)[number] | null = null;
  let mostWorkedCount = 0;

  for (const project of projects) {
    const commitCount = countByProject.get(project.id) ?? 0;
    totalCommits += commitCount;

    if (commitCount === 0) {
      continue;
    }

    const isMoreWorked =
      commitCount > mostWorkedCount ||
      (commitCount === mostWorkedCount &&
        mostWorked !== null &&
        (project.created_at > mostWorked.created_at ||
          (project.created_at.getTime() === mostWorked.created_at.getTime() &&
            project.id > mostWorked.id)));

    if (mostWorked === null || isMoreWorked) {
      mostWorked = project;
      mostWorkedCount = commitCount;
    }
  }

  return {
    total_projects: projects.length,
    total_commits: totalCommits,
    most_worked_project: mostWorked
      ? {
          id: mostWorked.id,
          title: mostWorked.title,
          commit_count: mostWorkedCount,
        }
      : null,
  };
}
