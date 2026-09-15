import { generateSignedState, buildGithubInstallUrl } from "@/lib/github";
import { prisma } from "@/lib/prisma";
import { findOwnedProject } from "@/services/project.services";
import type {
  GithubConnectionStatus,
  InstallUrlResponse,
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

  await prisma.github_connections.deleteMany({
    where: { project_id: projectId },
  });
}

export async function createGithubInstallUrl(
  userId: string,
  projectId: string,
): Promise<InstallUrlResponse> {
  await findOwnedProject(userId, projectId);

  const state = await generateSignedState({ projectId, userId });

  return { install_url: buildGithubInstallUrl(state) };
}
