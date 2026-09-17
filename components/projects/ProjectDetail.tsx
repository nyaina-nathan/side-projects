import { formatDate } from "@/lib/format";
import type { ProjectDetail as ProjectDetailType } from "@/types/project.types";

export function ProjectDetail({ project }: { project: ProjectDetailType }) {
  const connection = project.github_connection;

  return (
    <article className="flex flex-col gap-6 border border-neutral-900 bg-white p-6 shadow-[8px_8px_0_0_var(--color-neutral-900)] sm:p-8">
      <div className="flex flex-col gap-3">
        <span className="text-[10px] font-bold uppercase tracking-[0.22em] text-neutral-400">
          {"// project"}
        </span>
        <h1 className="font-display text-3xl leading-none text-neutral-900 sm:text-4xl">
          {project.title}
        </h1>
        <p className="max-w-2xl text-sm leading-relaxed text-neutral-500">
          {project.description ?? "No description yet."}
        </p>
      </div>

      <dl className="grid gap-4 border-t border-neutral-200 pt-6 sm:grid-cols-3">
        <div className="flex flex-col gap-1">
          <dt className="text-[10px] font-bold uppercase tracking-[0.18em] text-neutral-400">
            Created
          </dt>
          <dd className="text-sm text-neutral-700">
            {formatDate(project.created_at)}
          </dd>
        </div>
        <div className="flex flex-col gap-1">
          <dt className="text-[10px] font-bold uppercase tracking-[0.18em] text-neutral-400">
            Repository
          </dt>
          <dd className="text-sm text-neutral-700">
            {connection
              ? `${connection.repo_owner}/${connection.repo_name}`
              : "Not connected"}
          </dd>
        </div>
        <div className="flex flex-col gap-1">
          <dt className="text-[10px] font-bold uppercase tracking-[0.18em] text-neutral-400">
            Status
          </dt>
          <dd className="text-sm text-neutral-700">
            {connection ? connection.status : "—"}
          </dd>
        </div>
      </dl>
    </article>
  );
}
