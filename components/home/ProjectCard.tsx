import { GithubBadge } from "@/components/home/GithubBadge";
import { formatDate } from "@/lib/format";
import type { HomeProject } from "@/types/home.types";

export function ProjectCard({ project }: { project: HomeProject }) {
  const commitLabel = project.commit_count === 1 ? "commit" : "commits";

  return (
    <article className="relative flex flex-col border border-neutral-900 bg-white p-6 shadow-[4px_4px_0_0_var(--color-neutral-900)] transition hover:-translate-y-1">
      {project.has_github_connection ? <GithubBadge /> : null}

      <h3 className="pr-8 text-lg font-bold tracking-tight text-neutral-900">
        {project.title}
      </h3>

      <p className="mt-2 flex-1 text-sm leading-relaxed text-neutral-500">
        {project.description ?? "No description yet."}
      </p>

      <div className="mt-4 flex items-center justify-between border-t border-neutral-200 pt-3 text-xs text-neutral-400">
        <span>Created: {formatDate(project.created_at)}</span>
        <span>
          {project.commit_count} {commitLabel}
        </span>
      </div>

      <div className="mt-4 flex gap-2">
        <button
          type="button"
          className="flex-1 border border-neutral-300 bg-neutral-50 px-3 py-2 text-xs font-bold uppercase tracking-[0.14em] text-neutral-700 transition hover:bg-neutral-100"
        >
          Edit
        </button>
        <button
          type="button"
          className="flex-1 border border-red-300 bg-red-50 px-3 py-2 text-xs font-bold uppercase tracking-[0.14em] text-red-700 transition hover:bg-red-100"
        >
          Delete
        </button>
      </div>
    </article>
  );
}
