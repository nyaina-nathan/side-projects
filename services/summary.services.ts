import { conflict } from "@/lib/errors";
import { fetchCommitDiff, fetchReadme, fetchRepoFile } from "@/lib/github";
import { generateSummary } from "@/lib/openrouter";
import { prisma } from "@/lib/prisma";
import { findOwnedProject } from "@/services/project.services";
import type {
  ListSummariesInput,
  PrepareSummaryResult,
  RegenerateResult,
  Summary,
  SummaryList,
  SummaryMessage,
  SummaryPromptContext,
} from "@/types/summary.types";

const DAY_MS = 24 * 60 * 60 * 1000;
const MAX_COMMITS = 100;
const MAX_DIFF_BYTES = 100 * 1024;
const MANIFEST_FILES = [
  "package.json",
  "pyproject.toml",
  "Cargo.toml",
  "go.mod",
] as const;

type SummaryRecord = {
  id: string;
  content: string;
  created_at: Date;
};

export function toSummary(record: SummaryRecord): Summary {
  return {
    id: record.id,
    content: record.content,
    created_at: record.created_at.toISOString(),
  };
}

export async function listSummaries(
  userId: string,
  projectId: string,
  input: ListSummariesInput,
): Promise<SummaryList> {
  await findOwnedProject(userId, projectId);

  const [summaries, total] = await prisma.$transaction([
    prisma.summary.findMany({
      where: { project_id: projectId },
      orderBy: { created_at: "desc" },
      skip: input.offset,
      take: input.limit,
    }),
    prisma.summary.count({ where: { project_id: projectId } }),
  ]);

  return { summaries: summaries.map(toSummary), total };
}

export async function getLatestSummary(
  userId: string,
  projectId: string,
): Promise<Summary | null> {
  await findOwnedProject(userId, projectId);

  const summary = await prisma.summary.findFirst({
    where: { project_id: projectId },
    orderBy: { created_at: "desc" },
  });

  return summary ? toSummary(summary) : null;
}

export function groupIntoStreaks<T extends { authored_at: Date }>(
  commits: T[],
  gapMs = DAY_MS,
): T[][] {
  const streaks: T[][] = [];
  let current: T[] = [];

  for (const commit of commits) {
    if (current.length === 0) {
      current = [commit];
      continue;
    }

    const previous = current[current.length - 1];
    const gap = previous.authored_at.getTime() - commit.authored_at.getTime();

    if (gap > gapMs) {
      streaks.push(current);
      current = [commit];
    } else {
      current.push(commit);
    }
  }

  if (current.length > 0) {
    streaks.push(current);
  }

  return streaks;
}

export async function fetchAndGateDiffs(
  installationId: number,
  owner: string,
  repo: string,
  commits: { sha: string; message: string }[],
  maxBytes = MAX_DIFF_BYTES,
): Promise<string> {
  const sections: string[] = [];
  let total = 0;

  for (const commit of commits) {
    let diff: string;

    try {
      diff = await fetchCommitDiff(installationId, owner, repo, commit.sha);
    } catch {
      continue;
    }

    if (!diff) {
      continue;
    }

    const section = `### ${commit.sha.slice(0, 7)} ${commit.message}\n${diff}`;
    const size = Buffer.byteLength(section, "utf8");

    if (total + size > maxBytes) {
      break;
    }

    sections.push(section);
    total += size;
  }

  return sections.join("\n\n");
}

export async function fetchManifest(
  installationId: number,
  owner: string,
  repo: string,
): Promise<string | null> {
  for (const path of MANIFEST_FILES) {
    const content = await fetchRepoFile(installationId, owner, repo, path).catch(
      () => null,
    );

    if (content) {
      return content;
    }
  }

  return null;
}

function truncate(value: string | null, maxLength: number): string | null {
  if (value === null) {
    return null;
  }

  return value.length > maxLength ? `${value.slice(0, maxLength)}\n…` : value;
}

function authorLabel(commit: {
  author_name: string | null;
  author_username: string | null;
}): string {
  return commit.author_name ?? commit.author_username ?? "Unknown";
}

export function buildSummaryPrompt(
  context: SummaryPromptContext,
): SummaryMessage[] {
  const { project, repo, commits, diffs, readme, manifest, note } = context;

  const session =
    commits.length > 0
      ? commits
          .map(
            (commit) =>
              `- ${commit.sha.slice(0, 7)} (${commit.authored_at}) ${authorLabel(commit)}: ${commit.message}`,
          )
          .join("\n")
      : "No commits have been synced for this project yet.";

  const sections = [
    `Project title: ${project.title}`,
    `Project description: ${project.description ?? "None provided"}`,
    `Repository: ${repo.owner}/${repo.name} (default branch: ${repo.branch})`,
    "",
    "Most recent work session (commits from the active streak):",
    session,
    "",
    "Code changes from that session (may be truncated):",
    diffs || "No diff data available.",
    "",
    `README:\n${truncate(readme, 6000) ?? "Not available."}`,
    "",
    `Dependency manifest:\n${truncate(manifest, 2000) ?? "Not available."}`,
    "",
    `Note to future self:\n${note ?? "No note was left."}`,
  ];

  const instructions = [
    "Write a re-entry summary for the developer returning to this project.",
    "Base every statement only on the context above; do not invent work.",
    "Start with 2 to 3 short paragraphs that explain where the project is, what was being worked on in the most recent session, and any loose ends or risks, referencing concrete files or features from the changes.",
    'Then output a line containing exactly "Next Steps" followed by 3 to 5 bullet points, each starting with "- ".',
    "Use plain text only: no markdown headings, no code fences, no bold markers.",
    'Address the developer directly as "you".',
  ].join(" ");

  return [
    {
      role: "system",
      content:
        "You help solo developers get back into their side projects. You are concise, concrete, and grounded strictly in the provided context.",
    },
    {
      role: "user",
      content: `${sections.join("\n")}\n\n${instructions}`,
    },
  ];
}

export async function prepareSummaryContext(
  userId: string,
  projectId: string,
): Promise<PrepareSummaryResult> {
  const project = await findOwnedProject(userId, projectId);

  const connection = await prisma.github_connections.findUnique({
    where: { project_id: projectId },
  });

  if (!connection || connection.status !== "active") {
    throw conflict(
      "No active GitHub connection for this project. Connect GitHub first.",
      "summaries",
    );
  }

  const owner = await prisma.users.findUnique({
    where: { id: connection.id_user },
    select: { github_installation_id: true },
  });

  if (!owner?.github_installation_id) {
    throw conflict(
      "No GitHub installation for this user. Reconnect GitHub first.",
      "summaries",
    );
  }

  const [latestSummary, commits, note] = await Promise.all([
    prisma.summary.findFirst({
      where: { project_id: projectId },
      orderBy: { created_at: "desc" },
    }),
    prisma.commits.findMany({
      where: { project_id: projectId },
      orderBy: [{ authored_at: "desc" }, { sha: "desc" }],
      take: MAX_COMMITS,
    }),
    prisma.sticky_notes.findFirst({
      where: { project_id: projectId },
      orderBy: { updated_at: "desc" },
    }),
  ]);

  const changed =
    !latestSummary ||
    commits.some((commit) => commit.created_at > latestSummary.created_at) ||
    (note !== null && note.updated_at > latestSummary.created_at);

  if (latestSummary && !changed) {
    return { changed: false, summary: toSummary(latestSummary) };
  }

  const activeStreak = groupIntoStreaks(commits)[0] ?? [];
  const installationId = Number(owner.github_installation_id);

  const [diffs, readme, manifest] = await Promise.all([
    fetchAndGateDiffs(
      installationId,
      connection.repo_owner,
      connection.repo_name,
      activeStreak,
    ),
    fetchReadme(
      installationId,
      connection.repo_owner,
      connection.repo_name,
    ).catch(() => null),
    fetchManifest(
      installationId,
      connection.repo_owner,
      connection.repo_name,
    ).catch(() => null),
  ]);

  return {
    changed: true,
    context: {
      project: { title: project.title, description: project.description },
      repo: {
        owner: connection.repo_owner,
        name: connection.repo_name,
        branch: connection.default_branch,
      },
      commits: activeStreak.map((commit) => ({
        sha: commit.sha,
        message: commit.message,
        author_name: commit.author_name,
        author_username: commit.author_username,
        authored_at: commit.authored_at.toISOString(),
      })),
      diffs,
      readme,
      manifest,
      note: note?.content ?? null,
    },
  };
}

export async function generateSummaryFromContext(
  userId: string,
  projectId: string,
  context: SummaryPromptContext,
): Promise<RegenerateResult> {
  await findOwnedProject(userId, projectId);

  const messages = buildSummaryPrompt(context);
  const content = await generateSummary(messages);
  const created = await prisma.summary.create({
    data: { project_id: projectId, content },
  });

  return { regenerated: true, summary: toSummary(created) };
}

export async function regenerateSummary(
  userId: string,
  projectId: string,
): Promise<RegenerateResult> {
  const prepared = await prepareSummaryContext(userId, projectId);

  if (!prepared.changed) {
    return { regenerated: false, summary: prepared.summary };
  }

  return generateSummaryFromContext(userId, projectId, prepared.context);
}
