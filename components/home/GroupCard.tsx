import Link from "next/link";
import { GroupActions } from "@/components/groups/GroupActions";
import { formatDate } from "@/lib/format";
import type { ProjectGroup } from "@/types/project-group.types";

export function GroupCard({ group }: { group: ProjectGroup }) {
  const projectLabel = group.project_count === 1 ? "project" : "projects";
  const commitLabel = group.total_commit_count === 1 ? "commit" : "commits";

  return (
    <article className="relative flex flex-col border border-neutral-900 bg-white p-6 shadow-[4px_4px_0_0_var(--color-neutral-900)] transition hover:-translate-y-1">
      <h3 className="pr-8 text-lg font-bold tracking-tight text-neutral-900">
        <Link href={`/groups/${group.id}`} className="hover:underline">
          {group.title}
        </Link>
      </h3>

      <p className="mt-2 flex-1 text-sm leading-relaxed text-neutral-500">
        {group.description ?? "No description yet."}
      </p>

      <div className="mt-4 flex items-center justify-between gap-3 border-t border-neutral-200 pt-3 text-xs text-neutral-400">
        <span>Created: {formatDate(group.created_at)}</span>
        <span>
          {group.project_count} {projectLabel} · {group.total_commit_count}{" "}
          {commitLabel}
        </span>
      </div>

      <GroupActions group={group} />
    </article>
  );
}
