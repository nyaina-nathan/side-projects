import type { GithubConnectionStatusValue } from "@/types/project.types";

export type GithubConnectionConnected = {
  connected: true;
  repo_owner: string;
  repo_name: string;
  default_branch: string;
  status: GithubConnectionStatusValue;
  last_synced_sha: string | null;
  last_synced_at: string | null;
  connected_at: string;
};

export type GithubConnectionDisconnected = {
  connected: false;
};

export type GithubConnectionStatus =
  | GithubConnectionConnected
  | GithubConnectionDisconnected;

export type InstallUrlResponse = {
  install_url: string;
};

export type GithubCallbackQuery = {
  installation_id: number;
  state: string;
};

export type GithubCallbackErrorCode =
  | "missing_params"
  | "invalid_state"
  | "no_repos"
  | "github_auth_failed"
  | "unknown_error";

export type SyncResult = {
  new_commits: number;
  last_synced_sha: string | null;
  last_synced_at: string | null;
};
