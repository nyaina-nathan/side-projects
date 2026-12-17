export type OpenTodoProject = {
  id: string;
  title: string;
  open_todo_count: number;
};

export type OpenTodosSummary = {
  total_open_todos: number;
  projects: OpenTodoProject[];
};
