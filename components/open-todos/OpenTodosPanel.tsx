import Link from "next/link";
import type { OpenTodosSummary } from "@/types/open-todo.types";

export function OpenTodosPanel({ summary }: { summary: OpenTodosSummary }) {
  const { total_open_todos, projects } = summary;
  const todoLabel = total_open_todos === 1 ? "open todo" : "open todos";
  const projectLabel = projects.length === 1 ? "project" : "projects";

  return (
    <main className="mx-auto w-full max-w-[900px] text-neutral-900">
      <Link
        href="/home"
        className="mb-10 inline-block text-[13px] text-neutral-400 transition-colors hover:text-neutral-900 hover:underline"
      >
        ← Back to home
      </Link>

      <header className="mb-12 border-b border-neutral-300 pb-8">
        <span className="text-[10px] font-bold uppercase tracking-[0.22em] text-neutral-400">
          {"// open todos"}
        </span>
        <h1 className="mt-2 font-display text-3xl leading-tight text-neutral-900">
          Open Todos
        </h1>
        <p className="mt-4 text-xs font-bold uppercase tracking-[0.14em] text-neutral-500">
          {total_open_todos} {todoLabel} across {projects.length} {projectLabel}
        </p>
      </header>

      <section>
        <div className="mb-5 flex items-center justify-between border-b border-neutral-300 pb-2">
          <h2 className="text-sm font-semibold uppercase tracking-[1px] text-neutral-900">
            Projects
          </h2>
        </div>

        {projects.length === 0 ? (
          <div className="border border-dashed border-neutral-300 bg-neutral-50 px-6 py-10 text-center">
            <h3 className="font-display text-lg text-neutral-900">
              No open todos
            </h3>
            <p className="mt-1 text-sm text-neutral-500">
              You&apos;re all caught up across your projects.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            {projects.map((project) => {
              const projectTodoLabel =
                project.open_todo_count === 1 ? "open todo" : "open todos";

              return (
                <Link
                  key={project.id}
                  href={`/projects/${project.id}`}
                  className="group flex flex-col justify-between gap-6 border border-neutral-900 bg-white p-6 shadow-[4px_4px_0_0_var(--color-neutral-900)] transition hover:-translate-y-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900"
                >
                  <h3 className="text-lg font-bold tracking-tight text-neutral-900 group-hover:underline">
                    {project.title}
                  </h3>

                  <div className="flex items-end justify-between gap-3 border-t border-neutral-200 pt-4">
                    <span className="text-xs font-bold uppercase tracking-[0.14em] text-neutral-500">
                      {project.open_todo_count} {projectTodoLabel}
                    </span>
                    <span
                      aria-hidden="true"
                      className="text-sm text-neutral-400 transition group-hover:translate-x-1 group-hover:text-neutral-900"
                    >
                      →
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </section>
    </main>
  );
}
