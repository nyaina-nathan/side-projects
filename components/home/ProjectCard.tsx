import Link from "next/link";
import { GithubBadge } from "@/components/home/GithubBadge";
import { ProjectCardActions } from "@/components/projects/ProjectCardActions";
import { formatDate } from "@/lib/format";
import type { HomeProject } from "@/types/home.types";

export function ProjectCard({ project }: { project: HomeProject }) {
  const commitLabel = project.commit_count === 1 ? "commit" : "commits";

  return (
    <article className="relative flex flex-col border border-neutral-900 bg-white p-6 shadow-[4px_4px_0_0_var(--color-neutral-900)] transition hover:-translate-y-1">
      {project.has_github_connection ? <GithubBadge /> : null}

      <h3 className="pr-8 text-lg font-bold tracking-tight text-neutral-900">
        <Link href={`/projects/${project.id}`} className="hover:underline">
          {project.title}
        </Link>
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

      <ProjectCardActions project={project} />
    </article>
  );
}
