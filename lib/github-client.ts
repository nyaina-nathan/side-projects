import type { InstallUrlResponse } from "@/types/github.types";

export type InstallUrlResult =
  | { ok: true; install_url: string }
  | { ok: false; message: string; status: number };

export async function createGithubInstallUrl(
  projectId: string,
): Promise<InstallUrlResult> {
  const response = await fetch(
    `/api/projects/${projectId}/github-connection/install-url`,
    {
      method: "POST",
      credentials: "include",
    },
  );

  if (!response.ok) {
    const data = (await response.json().catch(() => undefined)) as
      | { error?: { message?: string } }
      | undefined;

    return {
      ok: false,
      status: response.status,
      message:
        data?.error?.message ?? "Could not start the GitHub connection.",
    };
  }

  const data = (await response.json()) as InstallUrlResponse;

  return { ok: true, install_url: data.install_url };
}
