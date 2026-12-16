import { Prisma } from "@/prisma/generated/client";
import { forbidden, notFound } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { findOwnedProject } from "@/services/project.services";
import {
  TODO_STATUSES,
  type CreateTodoInput,
  type ListTodosInput,
  type Todo,
  type TodoCounts,
  type TodoList,
  type TodoStatus,
  type UpdateTodoInput,
} from "@/types/todo.types";

type TodoRecord = {
  id: string;
  title: string;
  description: string | null;
  status: string;
  deadline: Date | null;
  created_at: Date;
  updated_at: Date;
};

function toTodo(todo: TodoRecord): Todo {
  return {
    id: todo.id,
    title: todo.title,
    description: todo.description,
    status: todo.status as TodoStatus,
    deadline: todo.deadline ? todo.deadline.toISOString().slice(0, 10) : null,
    created_at: todo.created_at.toISOString(),
    updated_at: todo.updated_at.toISOString(),
  };
}

function toDeadlineDate(value: string | null | undefined): Date | null {
  return value ? new Date(`${value}T00:00:00.000Z`) : null;
}

async function findOwnedTodo(userId: string, todoId: string) {
  const todo = await prisma.todos.findUnique({
    where: { id: todoId },
    include: { projects: { select: { user_id: true } } },
  });

  if (!todo) {
    throw notFound("Todo not found", "todos");
  }

  if (todo.projects.user_id !== userId) {
    throw forbidden();
  }

  return todo;
}

export async function listTodos(
  userId: string,
  projectId: string,
  input: ListTodosInput,
): Promise<TodoList> {
  await findOwnedProject(userId, projectId);

  const searchWhere: Prisma.todosWhereInput = input.q
    ? {
        OR: [
          { title: { contains: input.q, mode: "insensitive" } },
          { description: { contains: input.q, mode: "insensitive" } },
        ],
      }
    : {};

  const where: Prisma.todosWhereInput = {
    project_id: projectId,
    ...searchWhere,
  };

  if (input.status) {
    where.status = input.status;
  }

  const orderBy: Prisma.todosOrderByWithRelationInput[] =
    input.sort === "deadline"
      ? [{ deadline: { sort: "asc", nulls: "last" } }, { created_at: "desc" }]
      : [{ created_at: "desc" }];

  const [todos, grouped] = await Promise.all([
    prisma.todos.findMany({ where, orderBy }),
    prisma.todos.groupBy({
      by: ["status"],
      where: { project_id: projectId, ...searchWhere },
      _count: { _all: true },
    }),
  ]);

  const counts: TodoCounts = { all: 0, todo: 0, in_progress: 0, done: 0 };

  for (const row of grouped) {
    if ((TODO_STATUSES as readonly string[]).includes(row.status)) {
      counts[row.status as TodoStatus] = row._count._all;
      counts.all += row._count._all;
    }
  }

  return { todos: todos.map(toTodo), counts };
}

export async function createTodo(
  userId: string,
  projectId: string,
  input: CreateTodoInput,
): Promise<Todo> {
  await findOwnedProject(userId, projectId);

  const todo = await prisma.todos.create({
    data: {
      project_id: projectId,
      title: input.title,
      description: input.description ?? null,
      deadline: toDeadlineDate(input.deadline),
    },
  });

  return toTodo(todo);
}

export async function updateTodo(
  userId: string,
  todoId: string,
  input: UpdateTodoInput,
): Promise<Todo> {
  await findOwnedTodo(userId, todoId);

  const data: Prisma.todosUpdateInput = {};

  if (input.title !== undefined) {
    data.title = input.title;
  }
  if (input.description !== undefined) {
    data.description = input.description;
  }
  if (input.status !== undefined) {
    data.status = input.status;
  }
  if (input.deadline !== undefined) {
    data.deadline = toDeadlineDate(input.deadline);
  }

  const todo = await prisma.todos.update({
    where: { id: todoId },
    data,
  });

  return toTodo(todo);
}

export async function deleteTodo(
  userId: string,
  todoId: string,
): Promise<void> {
  await findOwnedTodo(userId, todoId);
  await prisma.todos.delete({ where: { id: todoId } });
}
