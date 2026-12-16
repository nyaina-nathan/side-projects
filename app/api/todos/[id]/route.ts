import { type NextRequest, NextResponse } from "next/server";
import { getCurrentUserId } from "@/lib/current-user";
import { withErrorHandling } from "@/lib/handler";
import { deleteTodo, updateTodo } from "@/services/todo.services";
import {
  validateTodoId,
  validateUpdateTodo,
} from "@/validators/todo.validators";

type RouteParams = { params: Promise<{ id: string }> };

export const PATCH = withErrorHandling(
  async (request: NextRequest, { params }: RouteParams) => {
    const userId = await getCurrentUserId(request);
    const todoId = validateTodoId((await params).id);
    const body = await request.json().catch(() => undefined);
    const input = validateUpdateTodo(body);
    const todo = await updateTodo(userId, todoId, input);

    return NextResponse.json(todo);
  },
);

export const DELETE = withErrorHandling(
  async (request: NextRequest, { params }: RouteParams) => {
    const userId = await getCurrentUserId(request);
    const todoId = validateTodoId((await params).id);
    await deleteTodo(userId, todoId);

    return new NextResponse(null, { status: 204 });
  },
);
