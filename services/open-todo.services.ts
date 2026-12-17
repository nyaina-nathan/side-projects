import { prisma } from "@/lib/prisma";
import type { OpenTodosSummary } from "@/types/open-todo.types";

const OPEN_TODO_STATUSES = ["todo", "in_progress"] as const;

export async function getOpenTodosSummary(
  userId: string,
): Promise<OpenTodosSummary> {
  const projects = await prisma.projects.findMany({
    where: { user_id: userId },
    select: {
      id: true,
      title: true,
      _count: {
        select: {
          todos: {
            where: { status: { in: [...OPEN_TODO_STATUSES] } },
          },
        },
      },
    },
    orderBy: { title: "asc" },
  });

  const openProjects = projects
    .map((project) => ({
      id: project.id,
      title: project.title,
      open_todo_count: project._count.todos,
    }))
    .filter((project) => project.open_todo_count > 0)
    .sort((a, b) => b.open_todo_count - a.open_todo_count);

  return {
    total_open_todos: openProjects.reduce(
      (total, project) => total + project.open_todo_count,
      0,
    ),
    projects: openProjects,
  };
}
