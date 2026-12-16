export const TODO_STATUSES = ["todo", "in_progress", "done"] as const;

export type TodoStatus = (typeof TODO_STATUSES)[number];

export const TODO_SORTS = ["newest", "deadline"] as const;

export type TodoSort = (typeof TODO_SORTS)[number];

export type Todo = {
  id: string;
  title: string;
  description: string | null;
  status: TodoStatus;
  deadline: string | null;
  created_at: string;
  updated_at: string;
};

export type TodoCounts = {
  all: number;
  todo: number;
  in_progress: number;
  done: number;
};

export type TodoList = {
  todos: Todo[];
  counts: TodoCounts;
};

export type CreateTodoInput = {
  title: string;
  description?: string | null;
  deadline?: string | null;
};

export type UpdateTodoInput = {
  title?: string;
  description?: string | null;
  status?: TodoStatus;
  deadline?: string | null;
};

export type ListTodosInput = {
  status?: TodoStatus;
  q?: string;
  sort: TodoSort;
};
