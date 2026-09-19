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

export type GithubRepo = {
  id: number;
  name: string;
  full_name: string;
  owner: string;
  private: boolean;
  default_branch: string;
  html_url: string;
  description: string | null;
  updated_at: string | null;
};

export type GithubRepoList = {
  repos: GithubRepo[];
};

export type ConnectGithubRepoInput = {
  repo_full_name: string;
};

export type GithubCallbackQuery = {
  installation_id: number;
  state: string;
  setup_action?: string;
};

export type SyncResult = {
  new_commits: number;
  last_synced_sha: string | null;
  last_synced_at: string | null;
};

export type Commit = {
  id: string;
  sha: string;
  message: string;
  author_name: string | null;
  author_username: string | null;
  authored_at: string;
  url: string;
  created_at: string;
};

export type CommitList = {
  commits: Commit[];
  meta: {
    page: number;
    perpage: number;
    total: number;
    totalPage: number;
  };
};

export type ListCommitsInput = {
  page: number;
  perPage: number;
};
