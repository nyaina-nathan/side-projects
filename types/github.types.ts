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
