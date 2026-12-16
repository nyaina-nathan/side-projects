import { type NextRequest, NextResponse } from "next/server";
import { getCurrentUserId } from "@/lib/current-user";
import { withErrorHandling } from "@/lib/handler";
import { createTodo, listTodos } from "@/services/todo.services";
import { validateProjectId } from "@/validators/project.validators";
import {
  validateCreateTodo,
  validateListTodos,
} from "@/validators/todo.validators";

type RouteParams = { params: Promise<{ project_id: string }> };

export const GET = withErrorHandling(
  async (request: NextRequest, { params }: RouteParams) => {
    const userId = await getCurrentUserId(request);
    const projectId = validateProjectId((await params).project_id);
    const input = validateListTodos(request.nextUrl.searchParams);
    const result = await listTodos(userId, projectId, input);

    return NextResponse.json(result);
  },
);

export const POST = withErrorHandling(
  async (request: NextRequest, { params }: RouteParams) => {
    const userId = await getCurrentUserId(request);
    const projectId = validateProjectId((await params).project_id);
    const body = await request.json().catch(() => undefined);
    const input = validateCreateTodo(body);
    const todo = await createTodo(userId, projectId, input);

    return NextResponse.json(todo, { status: 201 });
  },
);
