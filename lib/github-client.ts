import type {
  ConnectGithubRepoInput,
  GithubConnectionStatus,
  GithubRepo,
  GithubRepoList,
  InstallUrlResponse,
  SyncResult,
} from "@/types/github.types";

export type GithubReposResult =
  | { ok: true; repos: GithubRepo[] }
  | { ok: false; status: number; message: string };

export type InstallUrlResult =
  | { ok: true; install_url: string }
  | { ok: false; status: number; message: string };

export type ConnectRepoResult =
  | { ok: true; connection: GithubConnectionStatus }
  | { ok: false; status: number; message: string };

export type GithubConnectionResult =
  | { ok: true; connection: GithubConnectionStatus }
  | { ok: false; status: number; message: string };

export type DisconnectRepoResult =
  | { ok: true }
  | { ok: false; status: number; message: string };

export type SyncGithubResult =
  | { ok: true; result: SyncResult }
  | { ok: false; status: number; message: string };

async function readErrorMessage(response: Response): Promise<string> {
  const data = (await response.json().catch(() => undefined)) as
    | { error?: { message?: string } }
    | undefined;

  return data?.error?.message ?? "Something went wrong. Please try again.";
}

export async function listGithubRepos(): Promise<GithubReposResult> {
  try {
    const response = await fetch("/api/github/repos", {
      credentials: "include",
    });

    if (!response.ok) {
      return {
        ok: false,
        status: response.status,
        message: await readErrorMessage(response),
      };
    }

    const data = (await response.json()) as GithubRepoList;

    return { ok: true, repos: data.repos };
  } catch {
    return {
      ok: false,
      status: 0,
      message: "Network error. Please try again.",
    };
  }
}

export async function createGithubInstallUrl(): Promise<InstallUrlResult> {
  try {
    const response = await fetch("/api/github/installation-url", {
      method: "POST",
      credentials: "include",
    });

    if (!response.ok) {
      return {
        ok: false,
        status: response.status,
        message: await readErrorMessage(response),
      };
    }

    const data = (await response.json()) as InstallUrlResponse;

    return { ok: true, install_url: data.install_url };
  } catch {
    return {
      ok: false,
      status: 0,
      message: "Network error. Please try again.",
    };
  }
}

export async function connectGithubRepo(
  projectId: string,
  repoFullName: string,
): Promise<ConnectRepoResult> {
  const body: ConnectGithubRepoInput = { repo_full_name: repoFullName };

  try {
    const response = await fetch(
      `/api/projects/${projectId}/github-connection`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(body),
      },
    );

    if (!response.ok) {
      return {
        ok: false,
        status: response.status,
        message: await readErrorMessage(response),
      };
    }

    return {
      ok: true,
      connection: (await response.json()) as GithubConnectionStatus,
    };
  } catch {
    return {
      ok: false,
      status: 0,
      message: "Network error. Please try again.",
    };
  }
}

export async function getGithubConnection(
  projectId: string,
): Promise<GithubConnectionResult> {
  try {
    const response = await fetch(
      `/api/projects/${projectId}/github-connection`,
      { credentials: "include" },
    );

    if (!response.ok) {
      return {
        ok: false,
        status: response.status,
        message: await readErrorMessage(response),
      };
    }

    return {
      ok: true,
      connection: (await response.json()) as GithubConnectionStatus,
    };
  } catch {
    return {
      ok: false,
      status: 0,
      message: "Network error. Please try again.",
    };
  }
}

export async function disconnectGithubRepo(
  projectId: string,
): Promise<DisconnectRepoResult> {
  try {
    const response = await fetch(
      `/api/projects/${projectId}/github-connection`,
      { method: "DELETE", credentials: "include" },
    );

    if (!response.ok) {
      return {
        ok: false,
        status: response.status,
        message: await readErrorMessage(response),
      };
    }

    return { ok: true };
  } catch {
    return {
      ok: false,
      status: 0,
      message: "Network error. Please try again.",
    };
  }
}

export async function syncGithubConnection(
  projectId: string,
): Promise<SyncGithubResult> {
  try {
    const response = await fetch(
      `/api/projects/${projectId}/github-connection/sync`,
      { method: "POST", credentials: "include" },
    );

    if (!response.ok) {
      return {
        ok: false,
        status: response.status,
        message: await readErrorMessage(response),
      };
    }

    return { ok: true, result: (await response.json()) as SyncResult };
  } catch {
    return {
      ok: false,
      status: 0,
      message: "Network error. Please try again.",
    };
  }
}
