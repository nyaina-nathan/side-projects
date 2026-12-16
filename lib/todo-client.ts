import type {
  CreateTodoInput,
  Todo,
  TodoList,
  TodoSort,
  TodoStatus,
  UpdateTodoInput,
} from "@/types/todo.types";

type TodoClientError = {
  ok: false;
  status: number;
  message: string;
};

export type ListTodosResult =
  | { ok: true; data: TodoList }
  | TodoClientError;

export type CreateTodoResult = { ok: true; todo: Todo } | TodoClientError;

export type UpdateTodoResult = { ok: true; todo: Todo } | TodoClientError;

export type DeleteTodoResult = { ok: true } | TodoClientError;

async function readErrorMessage(response: Response): Promise<string> {
  const data = (await response.json().catch(() => undefined)) as
    | { error?: { message?: string } }
    | undefined;

  return data?.error?.message ?? "Something went wrong. Please try again.";
}

export async function listTodos(
  projectId: string,
  input: { status?: TodoStatus; q?: string; sort?: TodoSort },
): Promise<ListTodosResult> {
  const params = new URLSearchParams();

  if (input.status) {
    params.set("status", input.status);
  }
  if (input.q) {
    params.set("q", input.q);
  }
  if (input.sort) {
    params.set("sort", input.sort);
  }

  const query = params.toString();

  try {
    const response = await fetch(
      `/api/projects/${projectId}/todos${query ? `?${query}` : ""}`,
      { credentials: "include" },
    );

    if (!response.ok) {
      return {
        ok: false,
        status: response.status,
        message: await readErrorMessage(response),
      };
    }

    return { ok: true, data: (await response.json()) as TodoList };
  } catch {
    return {
      ok: false,
      status: 0,
      message: "Network error. Please try again.",
    };
  }
}

export async function createTodo(
  projectId: string,
  input: CreateTodoInput,
): Promise<CreateTodoResult> {
  try {
    const response = await fetch(`/api/projects/${projectId}/todos`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify(input),
    });

    if (!response.ok) {
      return {
        ok: false,
        status: response.status,
        message: await readErrorMessage(response),
      };
    }

    return { ok: true, todo: (await response.json()) as Todo };
  } catch {
    return {
      ok: false,
      status: 0,
      message: "Network error. Please try again.",
    };
  }
}

export async function updateTodo(
  todoId: string,
  input: UpdateTodoInput,
): Promise<UpdateTodoResult> {
  try {
    const response = await fetch(`/api/todos/${todoId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify(input),
    });

    if (!response.ok) {
      return {
        ok: false,
        status: response.status,
        message: await readErrorMessage(response),
      };
    }

    return { ok: true, todo: (await response.json()) as Todo };
  } catch {
    return {
      ok: false,
      status: 0,
      message: "Network error. Please try again.",
    };
  }
}

export async function deleteTodo(todoId: string): Promise<DeleteTodoResult> {
  try {
    const response = await fetch(`/api/todos/${todoId}`, {
      method: "DELETE",
      credentials: "include",
    });

    if (!response.ok) {
      return {
        ok: false,
        status: response.status,
        message: await readErrorMessage(response),
      };
    }

    return { ok: true };
  } catch {
    return {
      ok: false,
      status: 0,
      message: "Network error. Please try again.",
    };
  }
}
