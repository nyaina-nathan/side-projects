import Link from "next/link";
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

function shortHash(sha: string): string {
  return sha.slice(0, 7);
}

function authorLabel(commit: Commit): string {
  return commit.author_name ?? commit.author_username ?? "Unknown author";
}

function summaryParts(content: string | null) {
  if (!content) {
    return { paragraphs: [], nextSteps: [] };
  }

  const lines = content.split("\n");
  const nextStepsIndex = lines.findIndex((line) =>
    /^\s*next steps:?\s*$/i.test(line),
  );

  const proseLines = nextStepsIndex === -1 ? lines : lines.slice(0, nextStepsIndex);
  const nextStepLines = nextStepsIndex === -1 ? [] : lines.slice(nextStepsIndex + 1);

  return {
    paragraphs: proseLines
      .join("\n")
      .split(/\n\s*\n/)
      .map((paragraph) => paragraph.trim())
      .filter(Boolean),
    nextSteps: nextStepLines
      .map((line) => line.replace(/^\s*(?:→|[-*])\s*/, "").trim())
      .filter(Boolean),
  };
}

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="mb-[60px] last:mb-0">
      <h2 className="mb-6 border-b border-[#ddd] pb-3 text-sm font-semibold uppercase tracking-[1px] text-[#333]">
        {title}
      </h2>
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
  const summary = summaryParts(project.latest_summary?.content ?? null);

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
        </div>
      </header>

      <Section title="Last 5 Commits">
        <CommitList commits={project.commits} />
      </Section>

      <Section title="Summary">
        {project.latest_summary ? (
          <div className="rounded-md border border-[#ddd] bg-white p-5 text-[15px] leading-[1.8] text-[#444] sm:p-8">
            {summary.paragraphs.map((paragraph) => (
              <p key={paragraph} className="mb-4 last:mb-0">
                {paragraph}
              </p>
            ))}
            {summary.nextSteps.length > 0 ? (
              <div className="mt-6 border-t border-[#eee] pt-6">
                <h3 className="mb-3 text-[13px] font-semibold uppercase tracking-[0.5px] text-[#333]">
                  Next Steps
                </h3>
                <ul className="list-none">
                  {summary.nextSteps.map((step) => (
                    <li key={step} className="relative mb-2 pl-5 text-sm last:mb-0">
                      <span className="absolute left-0 text-[#999]" aria-hidden="true">
                        →
                      </span>
                      {step}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>
        ) : (
          <div className="border border-dashed border-[#ddd] bg-[#f9f9f9] px-8 py-8 text-center text-sm text-[#999]">
            No summary has been generated yet.
          </div>
        )}
      </Section>

      <Section title="Your Note">
        <div className="rounded-md border-2 border-[#fbbf24] bg-[#fffbeb] p-5">
          <h3 className="mb-3 text-xs font-semibold uppercase tracking-[0.5px] text-[#666]">
            Note to Future Self
          </h3>
          <p className={`text-sm leading-[1.6] italic ${project.sticky_note ? "text-[#333]" : "text-[#999]"}`}>
            {project.sticky_note?.content ?? "No note yet."}
          </p>
          <button
            type="button"
            disabled
            className="mt-3 cursor-not-allowed text-xs text-[#666] underline disabled:opacity-100"
          >
            + Edit note
          </button>
        </div>
      </Section>

      <Section title="Full Commit History">
        {project.commits.length === 0 ? (
          <p className="text-sm text-[#999]">No commit history available.</p>
        ) : (
          <div>
            {project.commits.map((commit, index) => (
              <div
                key={commit.id}
                className={`flex flex-col items-start gap-2 py-3 text-[13px] sm:flex-row sm:items-center sm:gap-0 ${index < project.commits.length - 1 ? "border-b border-[#eee]" : ""}`}
              >
                <span className="shrink-0 font-semibold tracking-[0.5px] text-[#333]">
                  {shortHash(commit.sha)}
                </span>
                <span className="flex-1 text-[#666] sm:mx-4">{commit.message}</span>
                <time className="shrink-0 text-xs text-[#999]" dateTime={commit.authored_at}>
                  {formatDate(commit.authored_at)}
                </time>
                <a
                  href={commit.url}
                  target="_blank"
                  rel="noreferrer"
                  className="shrink-0 rounded border border-[#ddd] bg-white px-3 py-1.5 text-xs transition-colors hover:bg-[#f9f9f9]"
                >
                  See details
                </a>
              </div>
            ))}
          </div>
        )}
      </Section>
    </main>
  );
}
