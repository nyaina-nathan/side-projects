import { RequestError } from "@octokit/request-error";
import { AppError, badRequest, forbidden } from "@/lib/errors";
import {
  fetchCommits,
  buildGithubInstallUrl,
  generateSignedState,
  listInstallationRepos,
  verifySignedState,
} from "@/lib/github";
import { prisma } from "@/lib/prisma";
import { findOwnedProject } from "@/services/project.services";
import type {
  Commit,
  CommitList,
  ConnectGithubRepoInput,
  GithubCallbackQuery,
  GithubConnectionStatus,
  GithubRepo,
  GithubRepoList,
  InstallUrlResponse,
  ListCommitsInput,
  SyncResult,
} from "@/types/github.types";
import type { GithubConnectionStatusValue } from "@/types/project.types";

type GithubConnectionRecord = {
  repo_owner: string;
  repo_name: string;
  default_branch: string;
  status: string;
  last_synced_sha: string | null;
  last_synced_at: Date | null;
  connected_at: Date;
};

type SyncableConnection = {
  id: string;
  repo_owner: string;
  repo_name: string;
  status: string;
  last_synced_sha: string | null;
  last_synced_at: Date | null;
};

function toGithubConnectionStatus(
  connection: GithubConnectionRecord,
): GithubConnectionStatus {
  return {
    connected: true,
    repo_owner: connection.repo_owner,
    repo_name: connection.repo_name,
    default_branch: connection.default_branch,
    status: connection.status as GithubConnectionStatusValue,
    last_synced_sha: connection.last_synced_sha,
    last_synced_at: connection.last_synced_at
      ? connection.last_synced_at.toISOString()
      : null,
    connected_at: connection.connected_at.toISOString(),
  };
}

type CommitRecord = {
  id: string;
  sha: string;
  message: string;
  author_name: string | null;
  author_username: string | null;
  authored_at: Date;
  url: string;
  created_at: Date;
};

function toCommit(commit: CommitRecord): Commit {
  return {
    id: commit.id,
    sha: commit.sha,
    message: commit.message,
    author_name: commit.author_name,
    author_username: commit.author_username,
    authored_at: commit.authored_at.toISOString(),
    url: commit.url,
    created_at: commit.created_at.toISOString(),
  };
}

type GithubRepoRecord = {
  id: number | bigint;
  name: string;
  full_name: string;
  owner: { login: string };
  private: boolean;
  default_branch: string;
  html_url: string;
  description: string | null;
  updated_at: string | null;
};

function toGithubRepo(repo: GithubRepoRecord): GithubRepo {
  return {
    id: Number(repo.id),
    name: repo.name,
    full_name: repo.full_name,
    owner: repo.owner.login,
    private: repo.private,
    default_branch: repo.default_branch,
    html_url: repo.html_url,
    description: repo.description,
    updated_at: repo.updated_at,
  };
}

export async function getGithubConnection(
  userId: string,
  projectId: string,
): Promise<GithubConnectionStatus> {
  await findOwnedProject(userId, projectId);

  const connection = await prisma.github_connections.findUnique({
    where: { project_id: projectId },
  });

  if (!connection) {
    return { connected: false };
  }

  return toGithubConnectionStatus(connection);
}

export async function deleteGithubConnection(
  userId: string,
  projectId: string,
): Promise<void> {
  await findOwnedProject(userId, projectId);

  await prisma.$transaction([
    prisma.commits.deleteMany({ where: { project_id: projectId } }),
    prisma.github_connections.deleteMany({
      where: { project_id: projectId },
    }),
  ]);
}

export async function createGithubInstallUrl(
  userId: string,
): Promise<InstallUrlResponse> {
  const state = await generateSignedState({ userId });

  return { install_url: buildGithubInstallUrl(state) };
}

export async function completeGithubInstallation(
  tokenUserId: string,
  input: GithubCallbackQuery,
): Promise<void> {
  if (input.setup_action === "cancel") {
    return;
  }

  const { userId } = await verifySignedState(input.state).catch(() => {
    throw forbidden("Invalid or expired state token");
  });

  if (userId !== tokenUserId) {
    throw forbidden("State token does not match the authenticated user");
  }

  try {
    await listInstallationRepos(input.installation_id);
  } catch {
    throw new AppError(
      "Bad Gateway",
      502,
      "Failed to authenticate with GitHub",
      "github",
    );
  }

  await prisma.users.update({
    where: { id: userId },
    data: {
      github_installation_id: String(input.installation_id),
      github_connected_at: new Date(),
    },
  });
}

export async function listGithubRepos(
  userId: string,
): Promise<GithubRepoList> {
  const user = await prisma.users.findUnique({
    where: { id: userId },
    select: { github_installation_id: true },
  });

  if (!user?.github_installation_id) {
    throw badRequest(
      "No GitHub installation for this user. Connect GitHub first.",
      "github",
    );
  }

  try {
    const repos = await listInstallationRepos(
      Number(user.github_installation_id),
    );

    return { repos: repos.map(toGithubRepo) };
  } catch {
    throw new AppError(
      "Bad Gateway",
      502,
      "Failed to authenticate with GitHub",
      "github",
    );
  }
}

async function fetchAndPersistCommits(
  projectId: string,
  connection: SyncableConnection,
  installationId: string,
): Promise<SyncResult> {
  let commits: Awaited<ReturnType<typeof fetchCommits>>["commits"];

  try {
    commits = (
      await fetchCommits(
        Number(installationId),
        connection.repo_owner,
        connection.repo_name,
      )
    ).commits;
  } catch (error) {
    throw await githubSyncError(error, connection.id);
  }

  const now = new Date();
  const latestSha = commits[0]?.sha ?? null;
  const syncMetadata = {
    last_synced_sha: latestSha,
    last_synced_at: now,
    status: "active",
  };

  if (commits.length === 0) {
    await prisma.$transaction([
      prisma.commits.deleteMany({ where: { project_id: projectId } }),
      prisma.github_connections.update({
        where: { project_id: projectId },
        data: syncMetadata,
      }),
    ]);

    return {
      new_commits: 0,
      last_synced_sha: null,
      last_synced_at: now.toISOString(),
    };
  }

  await prisma.$transaction([
    prisma.commits.deleteMany({ where: { project_id: projectId } }),
    prisma.commits.createMany({
      data: commits.map((commit) => ({
        project_id: projectId,
        sha: commit.sha,
        message: commit.message,
        author_name: commit.author?.name || "Unknown",
        author_username: commit.author_username,
        authored_at: commit.author?.date
          ? new Date(commit.author.date)
          : new Date(),
        url: commit.html_url,
      })),
      skipDuplicates: true,
    }),
    prisma.github_connections.update({
      where: { project_id: projectId },
      data: syncMetadata,
    }),
  ]);

  return {
    new_commits: commits.length,
    last_synced_sha: latestSha,
    last_synced_at: now.toISOString(),
  };
}

export async function connectGithubRepo(
  userId: string,
  projectId: string,
  input: ConnectGithubRepoInput,
): Promise<GithubConnectionStatus> {
  await findOwnedProject(userId, projectId);

  const user = await prisma.users.findUnique({
    where: { id: userId },
    select: { github_installation_id: true },
  });

  if (!user?.github_installation_id) {
    throw badRequest(
      "No GitHub installation for this user. Connect GitHub first.",
      "github",
    );
  }

  let repos: Awaited<ReturnType<typeof listInstallationRepos>>;

  try {
    repos = await listInstallationRepos(
      Number(user.github_installation_id),
    );
  } catch {
    throw new AppError(
      "Bad Gateway",
      502,
      "Failed to authenticate with GitHub",
      "github",
    );
  }

  const repo = repos.find((candidate) => candidate.full_name === input.repo_full_name);

  if (!repo) {
    throw badRequest(
      "Repository is not authorized for this installation",
      "github",
    );
  }

  const existing = await prisma.github_connections.findUnique({
    where: { project_id: projectId },
  });

  const repoSwitched =
    existing !== null &&
    (existing.repo_owner !== repo.owner.login ||
      existing.repo_name !== repo.name);

  const isSameRepo =
    existing !== null &&
    existing.repo_owner === repo.owner.login &&
    existing.repo_name === repo.name;

  const connection = await prisma.github_connections.upsert({
    where: { project_id: projectId },
    create: {
      project_id: projectId,
      id_user: userId,
      repo_owner: repo.owner.login,
      repo_name: repo.name,
      default_branch: repo.default_branch,
      status: "active",
    },
    update: {
      id_user: userId,
      repo_owner: repo.owner.login,
      repo_name: repo.name,
      default_branch: repo.default_branch,
      status: "active",
      ...(repoSwitched
        ? { last_synced_sha: null, last_synced_at: null }
        : {}),
      connected_at: new Date(),
    },
  });

  if (isSameRepo && connection.last_synced_sha) {
    return toGithubConnectionStatus(connection);
  }

  const sync = await fetchAndPersistCommits(
    projectId,
    connection,
    user.github_installation_id,
  );

  return toGithubConnectionStatus({
    ...connection,
    last_synced_sha: sync.last_synced_sha,
    last_synced_at: sync.last_synced_at ? new Date(sync.last_synced_at) : null,
    status: "active",
  });
}

async function githubSyncError(
  error: unknown,
  connectionId: string,
): Promise<AppError> {
  const isAuthError =
    (error instanceof RequestError &&
      (error.status === 401 || error.status === 403)) ||
    (error instanceof Error &&
      (/\b401\b/.test(error.message) || /\b403\b/.test(error.message)));

  if (isAuthError) {
    await prisma.github_connections.update({
      where: { id: connectionId },
      data: { status: "error" },
    });

    return new AppError(
      "Unauthorized",
      401,
      "GitHub authorization failed. The app may have been uninstalled. Please reconnect.",
      "github",
    );
  }

  return new AppError(
    "Internal Server Error",
    500,
    "Failed to fetch commits from GitHub",
    "github",
  );
}

export async function syncGithubConnection(
  userId: string,
  projectId: string,
): Promise<SyncResult> {
  await findOwnedProject(userId, projectId);

  const connection = await prisma.github_connections.findUnique({
    where: { project_id: projectId },
  });

  if (!connection) {
    throw badRequest(
      "No GitHub connection for this project. Connect GitHub first.",
      "github",
    );
  }

  if (connection.status !== "active") {
    throw badRequest(
      `GitHub connection is ${connection.status}. Please reconnect.`,
      "github",
    );
  }

  const owner = await prisma.users.findUnique({
    where: { id: connection.id_user },
    select: { github_installation_id: true },
  });

  if (!owner?.github_installation_id) {
    throw badRequest(
      "No GitHub installation for this user. Reconnect GitHub.",
      "github",
    );
  }

  return fetchAndPersistCommits(
    projectId,
    connection,
    owner.github_installation_id,
  );
}

const CRON_SYNC_CONCURRENCY = 5;

export type CronSyncResult = {
  total: number;
  synced: number;
  failed: number;
};

export async function syncAllGithubConnections(): Promise<CronSyncResult> {
  const connections = await prisma.github_connections.findMany({
    where: { status: "active" },
    select: {
      id: true,
      project_id: true,
      repo_owner: true,
      repo_name: true,
      status: true,
      last_synced_sha: true,
      last_synced_at: true,
      users_github_connections_id_userTousers: {
        select: { github_installation_id: true },
      },
    },
  });

  const result: CronSyncResult = {
    total: connections.length,
    synced: 0,
    failed: 0,
  };
  let nextIndex = 0;

  async function worker(): Promise<void> {
    while (nextIndex < connections.length) {
      const connection = connections[nextIndex++];
      const installationId =
        connection.users_github_connections_id_userTousers.github_installation_id;

      if (!installationId) {
        result.failed += 1;
        console.error(
          `GitHub sync skipped for project ${connection.project_id}: no GitHub installation`,
        );
        continue;
      }

      try {
        await fetchAndPersistCommits(
          connection.project_id,
          connection,
          installationId,
        );
        result.synced += 1;
      } catch (error) {
        result.failed += 1;
        console.error(
          `GitHub sync failed for project ${connection.project_id}:`,
          error,
        );
      }
    }
  }

  await Promise.all(
    Array.from(
      { length: Math.min(CRON_SYNC_CONCURRENCY, connections.length) },
      () => worker(),
    ),
  );

  return result;
}

export async function listGithubCommits(
  userId: string,
  projectId: string,
  input: ListCommitsInput,
): Promise<CommitList> {
  await findOwnedProject(userId, projectId);

  const connection = await prisma.github_connections.findUnique({
    where: { project_id: projectId },
    select: { id: true },
  });

  if (!connection) {
    throw badRequest(
      "No GitHub connection for this project. Connect GitHub first.",
      "github",
    );
  }

  const offset = (input.page - 1) * input.perPage;
  const [commits, total] = await Promise.all([
    prisma.commits.findMany({
      where: { project_id: projectId },
      orderBy: [{ authored_at: "desc" }, { sha: "desc" }],
      skip: offset,
      take: input.perPage,
    }),
    prisma.commits.count({ where: { project_id: projectId } }),
  ]);

  return {
    commits: commits.map(toCommit),
    meta: {
      page: input.page,
      perpage: input.perPage,
      total,
      totalPage: Math.ceil(total / input.perPage),
    },
  };
}
