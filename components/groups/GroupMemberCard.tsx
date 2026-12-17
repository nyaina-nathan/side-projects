import Link from "next/link";
import { GithubBadge } from "@/components/home/GithubBadge";
import { RemoveProjectButton } from "@/components/groups/RemoveProjectButton";
import { formatDate } from "@/lib/format";
import type { ProjectGroupProject } from "@/types/project-group.types";

export function GroupMemberCard({
  groupId,
  project,
}: {
  groupId: string;
  project: ProjectGroupProject;
}) {
  const commitLabel = project.commit_count === 1 ? "commit" : "commits";

  return (
    <article className="relative flex flex-col border border-neutral-900 bg-white p-5 shadow-[3px_3px_0_0_var(--color-neutral-900)]">
      {project.has_github_connection ? <GithubBadge /> : null}

      <h3 className="pr-8 text-base font-bold tracking-tight text-neutral-900">
        <Link href={`/projects/${project.id}`} className="hover:underline">
          {project.title}
        </Link>
      </h3>

      <p className="mt-2 flex-1 text-sm leading-relaxed text-neutral-500">
        {project.description ?? "No description yet."}
      </p>

      <div className="mt-4 flex items-center justify-between gap-3 border-t border-neutral-200 pt-3 text-xs text-neutral-400">
        <span>Created: {formatDate(project.created_at)}</span>
        <span>
          {project.commit_count} {commitLabel}
        </span>
      </div>

      <div className="mt-4 flex items-center justify-between gap-3">
        <Link
          href={`/projects/${project.id}`}
          className="text-xs font-bold uppercase tracking-[0.14em] text-neutral-600 underline-offset-4 hover:underline"
        >
          View project →
        </Link>
        <RemoveProjectButton groupId={groupId} projectId={project.id} />
      </div>
    </article>
  );
}
