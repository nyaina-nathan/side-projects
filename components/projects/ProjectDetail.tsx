import Link from "next/link";
import { CommitHistory } from "@/components/projects/CommitHistory";
import { StickyNotes } from "@/components/projects/StickyNotes";
import { SummaryPanel } from "@/components/projects/SummaryPanel";
import { SyncProjectButton } from "@/components/projects/SyncProjectButton";
import { Todos } from "@/components/projects/Todos";
import type { Commit } from "@/types/github.types";
import type { ProjectPageData } from "@/types/project.types";

function formatDate(value: string, withTime = false): string {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "—";
  }

  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    ...(withTime ? { hour: "2-digit", minute: "2-digit", hour12: false } : {}),
    timeZone: "UTC",
  }).format(date);
}

function relativeTime(value: string): string {
  const elapsed = Math.max(0, Date.now() - new Date(value).getTime());
  const minutes = Math.floor(elapsed / 60_000);

  if (minutes < 60) return `${Math.max(1, minutes)}m ago`;

  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;

  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

function authorLabel(commit: Commit): string {
  return commit.author_name ?? commit.author_username ?? "Unknown author";
}

function Section({
  title,
  action,
  children,
}: {
  title: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="mb-[60px] last:mb-0">
      <div className="mb-6 flex items-center justify-between gap-4 border-b border-[#ddd] pb-3">
        <h2 className="text-sm font-semibold uppercase tracking-[1px] text-[#333]">
          {title}
        </h2>
        {action}
      </div>
      {children}
    </section>
  );
}

function CommitList({ commits }: { commits: Commit[] }) {
  if (commits.length === 0) {
    return (
      <div className="border border-dashed border-[#ddd] bg-[#f9f9f9] px-8 py-8 text-center text-sm text-[#999]">
        No commits have been synced yet.
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {commits.slice(0, 5).map((commit) => (
        <article
          key={commit.id}
          className="flex items-start justify-between gap-4 rounded-md border border-[#ddd] bg-white p-4"
        >
          <div className="min-w-0">
            <p className="mb-1.5 text-sm font-semibold text-[#333]">{commit.message}</p>
            <p className="text-xs text-[#999]">
              by {authorLabel(commit)} • {formatDate(commit.authored_at)}
            </p>
          </div>
          <time className="shrink-0 text-xs text-[#999]" dateTime={commit.authored_at}>
            {relativeTime(commit.authored_at)}
          </time>
        </article>
      ))}
    </div>
  );
}

export function ProjectDetail({ project }: { project: ProjectPageData }) {
  return (
    <main className="mx-auto w-full max-w-[800px] text-[#333]">
      <Link
        href="/home"
        className="mb-10 inline-block text-[13px] text-[#999] transition-colors hover:text-[#333] hover:underline"
      >
        ← Back to projects
      </Link>

      <header className="mb-[60px]">
        <h1 className="mb-3 text-[32px] font-semibold leading-tight tracking-[0.5px]">
          {project.title}
        </h1>
        <div className="flex flex-col gap-2 text-[13px] text-[#999] sm:flex-row sm:gap-6">
          <span>Last updated: {formatDate(project.updated_at, true)}</span>
          {project.github_connection ? <span>🐙 GitHub connected</span> : null}
          {project.group ? (
            <Link
              href={`/groups/${project.group.id}`}
              className="underline-offset-4 hover:text-[#333] hover:underline"
            >
              Group: {project.group.title}
            </Link>
          ) : null}
        </div>
        {project.github_connection ? (
          <SyncProjectButton projectId={project.id} />
        ) : null}
      </header>

      <Section title="Last 5 Commits">
        <CommitList commits={project.commits} />
      </Section>

      <SummaryPanel project={project} />

      <Section title="Todos">
        <Todos
          projectId={project.id}
          initialTodos={project.todos}
          initialCounts={project.todo_counts}
        />
      </Section>

      <Section title="Your Note">
        <StickyNotes projectId={project.id} initialNotes={project.sticky_notes} />
      </Section>

      <Section title="Full Commit History">
        <CommitHistory
          projectId={project.id}
          initialCommits={project.commits}
        />
      </Section>
    </main>
  );
}
