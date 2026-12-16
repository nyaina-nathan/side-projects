"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import {
  createTodo as createTodoRequest,
  deleteTodo as deleteTodoRequest,
  listTodos as listTodosRequest,
  updateTodo as updateTodoRequest,
} from "@/lib/todo-client";
import {
  TODO_STATUSES,
  type Todo,
  type TodoCounts,
  type TodoSort,
  type TodoStatus,
} from "@/types/todo.types";

type StatusFilter = "all" | TodoStatus;

const STATUS_LABELS: Record<TodoStatus, string> = {
  todo: "Todo",
  in_progress: "In Progress",
  done: "Done",
};

const FILTERS: StatusFilter[] = ["all", ...TODO_STATUSES];

const FILTER_LABELS: Record<StatusFilter, string> = {
  all: "All",
  ...STATUS_LABELS,
};

function formatDeadline(value: string): string {
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

function getLocalToday(): string {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");

  return `${now.getFullYear()}-${month}-${day}`;
}

function subscribeToNothing(): () => void {
  return () => {};
}

export function Todos({
  projectId,
  initialTodos,
  initialCounts,
}: {
  projectId: string;
  initialTodos: Todo[];
  initialCounts: TodoCounts;
}) {
  const [todos, setTodos] = useState(initialTodos);
  const [counts, setCounts] = useState(initialCounts);
  const [filter, setFilter] = useState<StatusFilter>("all");
  const [query, setQuery] = useState("");
  const [appliedQuery, setAppliedQuery] = useState("");
  const [sort, setSort] = useState<TodoSort>("newest");
  const [listLoading, setListLoading] = useState(false);
  const [listError, setListError] = useState<string | null>(null);
  const today = useSyncExternalStore(
    subscribeToNothing,
    getLocalToday,
    () => null,
  );
  const requestIdRef = useRef(0);
  const skipInitialFetchRef = useRef(true);

  const [creating, setCreating] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newDescription, setNewDescription] = useState("");
  const [newDeadline, setNewDeadline] = useState("");
  const [createPending, setCreatePending] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editDeadline, setEditDeadline] = useState("");
  const [pendingTodoId, setPendingTodoId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<{
    todoId: string;
    message: string;
  } | null>(null);
  const [deleteCandidate, setDeleteCandidate] = useState<Todo | null>(null);

  const fetchTodos = useCallback(
    async (filters: {
      status?: TodoStatus;
      q?: string;
      sort: TodoSort;
    }) => {
      const requestId = ++requestIdRef.current;
      setListLoading(true);
      setListError(null);

      const result = await listTodosRequest(projectId, filters);

      if (requestId !== requestIdRef.current) {
        return;
      }

      setListLoading(false);

      if (!result.ok) {
        setListError(result.message);
        return;
      }

      setTodos(result.data.todos);
      setCounts(result.data.counts);
    },
    [projectId],
  );

  async function refreshTodos() {
    await fetchTodos({
      status: filter === "all" ? undefined : filter,
      q: appliedQuery || undefined,
      sort,
    });
  }

  useEffect(() => {
    const timer = setTimeout(() => setAppliedQuery(query.trim()), 300);

    return () => clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    if (skipInitialFetchRef.current) {
      skipInitialFetchRef.current = false;
      return;
    }

    void fetchTodos({
      status: filter === "all" ? undefined : filter,
      q: appliedQuery || undefined,
      sort,
    });
  }, [filter, appliedQuery, sort, fetchTodos]);

  async function handleCreate(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const title = newTitle.trim();

    if (!title || createPending) {
      return;
    }

    setCreatePending(true);
    setCreateError(null);

    const description = newDescription.trim();
    const result = await createTodoRequest(projectId, {
      title,
      ...(description ? { description } : {}),
      ...(newDeadline ? { deadline: newDeadline } : {}),
    });

    if (!result.ok) {
      setCreatePending(false);
      setCreateError(result.message);
      return;
    }

    setNewTitle("");
    setNewDescription("");
    setNewDeadline("");
    setCreating(false);
    setCreatePending(false);
    await refreshTodos();
  }

  function startEditing(todo: Todo) {
    setEditingId(todo.id);
    setEditTitle(todo.title);
    setEditDescription(todo.description ?? "");
    setEditDeadline(todo.deadline ?? "");
    setActionError(null);
  }

  function cancelEditing() {
    if (pendingTodoId) {
      return;
    }

    setEditingId(null);
    setActionError(null);
  }

  async function handleUpdate(
    event: React.FormEvent<HTMLFormElement>,
    todoId: string,
  ) {
    event.preventDefault();

    const title = editTitle.trim();

    if (!title || pendingTodoId) {
      return;
    }

    setPendingTodoId(todoId);
    setActionError(null);

    const description = editDescription.trim();
    const result = await updateTodoRequest(todoId, {
      title,
      description: description || null,
      deadline: editDeadline || null,
    });

    if (!result.ok) {
      setPendingTodoId(null);
      setActionError({ todoId, message: result.message });
      return;
    }

    setEditingId(null);
    setPendingTodoId(null);
    await refreshTodos();
  }

  async function handleStatusChange(todoId: string, status: TodoStatus) {
    if (pendingTodoId) {
      return;
    }

    setPendingTodoId(todoId);
    setActionError(null);

    const result = await updateTodoRequest(todoId, { status });

    if (!result.ok) {
      setPendingTodoId(null);
      setActionError({ todoId, message: result.message });
      return;
    }

    setPendingTodoId(null);
    await refreshTodos();
  }

  async function handleDelete(todoId: string) {
    if (pendingTodoId) {
      return;
    }

    setPendingTodoId(todoId);
    setActionError(null);

    const result = await deleteTodoRequest(todoId);

    if (!result.ok) {
      setPendingTodoId(null);
      setActionError({ todoId, message: result.message });
      return;
    }

    setDeleteCandidate(null);
    if (editingId === todoId) {
      setEditingId(null);
    }
    setPendingTodoId(null);
    await refreshTodos();
  }

  function clearFilters() {
    setFilter("all");
    setQuery("");
    setAppliedQuery("");
  }

  const hasActiveFilters = filter !== "all" || appliedQuery !== "";
  const filterCounts: Record<StatusFilter, number> = {
    all: counts.all,
    todo: counts.todo,
    in_progress: counts.in_progress,
    done: counts.done,
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3">
        <div
          role="group"
          aria-label="Filter todos by status"
          className="flex flex-wrap gap-1"
        >
          {FILTERS.map((item) => {
            const active = filter === item;

            return (
              <button
                key={item}
                type="button"
                aria-pressed={active}
                onClick={() => setFilter(item)}
                className={`rounded-sm px-2.5 py-1.5 text-xs transition-colors ${
                  active
                    ? "bg-[#333] font-semibold text-white"
                    : "text-[#666] hover:bg-[#eee] hover:text-[#333]"
                }`}
              >
                {FILTER_LABELS[item]}
                <span className={active ? "ml-1.5 text-[#ddd]" : "ml-1.5 text-[#999]"}>
                  {filterCounts[item]}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <label className="min-w-0 flex-1">
            <span className="sr-only">Search todos</span>
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              maxLength={200}
              placeholder="Search todos..."
              className="w-full rounded-md border border-[#ddd] bg-white px-3 py-2 text-sm text-[#333] outline-none placeholder:text-[#999] focus:border-[#333]"
            />
          </label>
          <label className="flex items-center gap-2 text-xs text-[#666]">
            <span className="shrink-0">Sort</span>
            <select
              value={sort}
              onChange={(event) => setSort(event.target.value as TodoSort)}
              className="rounded-md border border-[#ddd] bg-white px-2.5 py-2 text-xs text-[#333] outline-none focus:border-[#333]"
            >
              <option value="newest">Newest</option>
              <option value="deadline">Deadline</option>
            </select>
          </label>
        </div>
      </div>

      {creating ? (
        <form
          onSubmit={handleCreate}
          className="rounded-md border border-[#ddd] bg-white p-4"
        >
          <p className="mb-3 text-xs font-semibold uppercase tracking-[0.5px] text-[#666]">
            New Todo
          </p>
          <div className="flex flex-col gap-3">
            <label>
              <span className="sr-only">Todo title</span>
              <input
                type="text"
                value={newTitle}
                onChange={(event) => setNewTitle(event.target.value)}
                disabled={createPending}
                maxLength={200}
                autoFocus
                placeholder="What needs to be done?"
                className="w-full rounded-md border border-[#ddd] bg-white px-3 py-2 text-sm text-[#333] outline-none placeholder:text-[#999] focus:border-[#333] disabled:opacity-60"
              />
            </label>
            <label>
              <span className="sr-only">Todo description</span>
              <textarea
                value={newDescription}
                onChange={(event) => setNewDescription(event.target.value)}
                disabled={createPending}
                rows={3}
                maxLength={2000}
                placeholder="Description (optional)"
                className="w-full resize-y rounded-md border border-[#ddd] bg-white px-3 py-2 text-sm leading-relaxed text-[#333] outline-none placeholder:text-[#999] focus:border-[#333] disabled:opacity-60"
              />
            </label>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <label className="flex flex-col gap-1 text-xs text-[#666]">
                <span>Deadline (optional)</span>
                <input
                  type="date"
                  value={newDeadline}
                  onChange={(event) => setNewDeadline(event.target.value)}
                  disabled={createPending}
                  className="rounded-md border border-[#ddd] bg-white px-3 py-1.5 text-sm text-[#333] outline-none focus:border-[#333] disabled:opacity-60"
                />
              </label>
              <div className="flex gap-2">
                <button
                  type="submit"
                  disabled={createPending || !newTitle.trim()}
                  className="rounded-sm border border-[#333] bg-white px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.08em] text-[#333] transition-colors hover:bg-[#f9f9f9] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {createPending ? "Saving..." : "Save todo"}
                </button>
                <button
                  type="button"
                  disabled={createPending}
                  onClick={() => {
                    setCreating(false);
                    setNewTitle("");
                    setNewDescription("");
                    setNewDeadline("");
                    setCreateError(null);
                  }}
                  className="px-3 py-1.5 text-xs text-[#666] underline disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Cancel
                </button>
              </div>
            </div>
            {createError ? (
              <p role="alert" className="text-xs text-red-700">
                {createError}
              </p>
            ) : null}
          </div>
        </form>
      ) : (
        <button
          type="button"
          onClick={() => {
            setCreating(true);
            setCreateError(null);
          }}
          className="self-start text-xs text-[#666] underline hover:text-[#333]"
        >
          + Add todo
        </button>
      )}

      {listError ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700"
        >
          <span>{listError}</span>
          <button
            type="button"
            onClick={() => void refreshTodos()}
            className="font-semibold underline"
          >
            Retry
          </button>
        </div>
      ) : null}

      <div
        aria-busy={listLoading}
        className={`flex flex-col gap-3 transition-opacity ${listLoading ? "opacity-60" : ""}`}
      >
        {todos.length === 0 ? (
          hasActiveFilters ? (
            <div className="rounded-md border border-dashed border-[#ddd] bg-[#f9f9f9] px-6 py-8 text-center text-sm text-[#999]">
              <p>No todos match your filters.</p>
              <button
                type="button"
                onClick={clearFilters}
                className="mt-2 text-xs text-[#666] underline hover:text-[#333]"
              >
                Clear filters and search
              </button>
            </div>
          ) : (
            <div className="rounded-md border border-dashed border-[#ddd] bg-[#f9f9f9] px-6 py-8 text-center text-sm text-[#999]">
              No todos yet. Add one to keep track of what&apos;s next.
            </div>
          )
        ) : (
          todos.map((todo) => {
            const isEditing = editingId === todo.id;
            const pending = pendingTodoId === todo.id;
            const overdue =
              todo.status !== "done" &&
              today !== null &&
              todo.deadline !== null &&
              todo.deadline < today;
            const dueToday =
              todo.status !== "done" &&
              today !== null &&
              todo.deadline === today;

            return (
              <article
                key={todo.id}
                className={`flex items-start gap-3 rounded-md border border-[#ddd] bg-white p-4 transition-opacity sm:gap-4 ${
                  pending ? "opacity-60" : ""
                }`}
              >
                <select
                  aria-label={`Status for ${todo.title}`}
                  value={todo.status}
                  onChange={(event) =>
                    void handleStatusChange(
                      todo.id,
                      event.target.value as TodoStatus,
                    )
                  }
                  disabled={pendingTodoId !== null || isEditing}
                  className="shrink-0 rounded-sm border border-[#ddd] bg-white px-1.5 py-1 text-xs text-[#333] outline-none focus:border-[#333] disabled:cursor-not-allowed"
                >
                  {TODO_STATUSES.map((status) => (
                    <option key={status} value={status}>
                      {STATUS_LABELS[status]}
                    </option>
                  ))}
                </select>

                {isEditing ? (
                  <form
                    onSubmit={(event) => void handleUpdate(event, todo.id)}
                    className="min-w-0 flex-1"
                  >
                    <div className="flex flex-col gap-3">
                      <label>
                        <span className="sr-only">Todo title</span>
                        <input
                          type="text"
                          value={editTitle}
                          onChange={(event) => setEditTitle(event.target.value)}
                          disabled={pending}
                          maxLength={200}
                          autoFocus
                          className="w-full rounded-md border border-[#ddd] bg-white px-3 py-2 text-sm text-[#333] outline-none focus:border-[#333] disabled:opacity-60"
                        />
                      </label>
                      <label>
                        <span className="sr-only">Todo description</span>
                        <textarea
                          value={editDescription}
                          onChange={(event) =>
                            setEditDescription(event.target.value)
                          }
                          disabled={pending}
                          rows={3}
                          maxLength={2000}
                          placeholder="Description (optional)"
                          className="w-full resize-y rounded-md border border-[#ddd] bg-white px-3 py-2 text-sm leading-relaxed text-[#333] outline-none placeholder:text-[#999] focus:border-[#333] disabled:opacity-60"
                        />
                      </label>
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                        <label className="flex flex-col gap-1 text-xs text-[#666]">
                          <span>Deadline (optional)</span>
                          <input
                            type="date"
                            value={editDeadline}
                            onChange={(event) =>
                              setEditDeadline(event.target.value)
                            }
                            disabled={pending}
                            className="rounded-md border border-[#ddd] bg-white px-3 py-1.5 text-sm text-[#333] outline-none focus:border-[#333] disabled:opacity-60"
                          />
                        </label>
                        <div className="flex gap-2">
                          <button
                            type="submit"
                            disabled={pending || !editTitle.trim()}
                            className="rounded-sm border border-[#333] bg-white px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.08em] text-[#333] transition-colors hover:bg-[#f9f9f9] disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            {pending ? "Saving..." : "Save"}
                          </button>
                          <button
                            type="button"
                            onClick={cancelEditing}
                            disabled={pending}
                            className="px-3 py-1.5 text-xs text-[#666] underline disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                      {actionError?.todoId === todo.id ? (
                        <p role="alert" className="text-xs text-red-700">
                          {actionError.message}
                        </p>
                      ) : null}
                    </div>
                  </form>
                ) : (
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
                      <div className="min-w-0">
                        <h3
                          className={`break-words text-sm font-semibold ${
                            todo.status === "done"
                              ? "text-[#999] line-through"
                              : "text-[#333]"
                          }`}
                        >
                          {todo.title}
                        </h3>
                        {todo.description ? (
                          <p className="mt-1 whitespace-pre-line break-words text-sm leading-relaxed text-[#666]">
                            {todo.description}
                          </p>
                        ) : null}
                      </div>
                      <div className="flex shrink-0 gap-3 text-xs">
                        <button
                          type="button"
                          onClick={() => startEditing(todo)}
                          disabled={pendingTodoId !== null}
                          className="text-[#666] underline disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setDeleteCandidate(todo);
                            setActionError(null);
                          }}
                          disabled={pendingTodoId !== null}
                          className="text-red-700 underline disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          Delete
                        </button>
                      </div>
                    </div>

                    {todo.deadline ? (
                      <p
                        className={`mt-2 text-xs ${
                          overdue
                            ? "font-semibold text-red-700"
                            : dueToday
                              ? "font-semibold text-[#333]"
                              : "text-[#999]"
                        }`}
                      >
                        {overdue
                          ? `Overdue · ${formatDeadline(todo.deadline)}`
                          : dueToday
                            ? "Due today"
                            : `Due ${formatDeadline(todo.deadline)}`}
                      </p>
                    ) : null}

                    {actionError?.todoId === todo.id ? (
                      <p role="alert" className="mt-2 text-xs text-red-700">
                        {actionError.message}
                      </p>
                    ) : null}
                  </div>
                )}
              </article>
            );
          })
        )}
      </div>

      {deleteCandidate ? (
        <div
          role="presentation"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#333]/40 px-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !pendingTodoId) {
              setDeleteCandidate(null);
            }
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-todo-title"
            className="w-full max-w-md border border-[#333] bg-white p-6 text-[#333] shadow-[6px_6px_0_0_#333]"
          >
            <h2 id="delete-todo-title" className="text-base font-semibold">
              Delete this todo?
            </h2>
            <p className="mt-3 break-words text-sm leading-relaxed text-[#666]">
              “{deleteCandidate.title}”
            </p>
            <p className="mt-3 text-xs text-[#999]">
              This action cannot be undone.
            </p>
            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteCandidate(null)}
                disabled={pendingTodoId !== null}
                className="border border-[#ddd] bg-white px-3 py-1.5 text-xs text-[#666] transition-colors hover:bg-[#f9f9f9] disabled:cursor-not-allowed disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleDelete(deleteCandidate.id)}
                disabled={pendingTodoId !== null}
                className="border border-red-700 bg-red-700 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-red-800 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {pendingTodoId === deleteCandidate.id ? "Deleting..." : "Delete"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
