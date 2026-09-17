import type {
  CreateProjectInput,
  ProjectBase,
  UpdateProjectInput,
} from "@/types/project.types";

export type CreateProjectResult =
  | { ok: true; project: ProjectBase }
  | { ok: false; message: string };

export type UpdateProjectResult =
  | { ok: true; project: ProjectBase }
  | { ok: false; status: number; message: string };

export type DeleteProjectResult = { ok: true } | { ok: false; message: string };

async function readErrorMessage(response: Response): Promise<string> {
  const data = (await response.json().catch(() => undefined)) as
    | { error?: { message?: string } }
    | undefined;

  return data?.error?.message ?? "Something went wrong. Please try again.";
}

export async function createProject(
  input: CreateProjectInput,
): Promise<CreateProjectResult> {
  try {
    const response = await fetch("/api/projects", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify(input),
    });

    if (!response.ok) {
      return { ok: false, message: await readErrorMessage(response) };
    }

    return { ok: true, project: (await response.json()) as ProjectBase };
  } catch {
    return { ok: false, message: "Network error. Please try again." };
  }
}

export async function updateProject(
  projectId: string,
  input: UpdateProjectInput,
): Promise<UpdateProjectResult> {
  try {
    const response = await fetch(`/api/projects/${projectId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify(input),
    });

    if (!response.ok) {
      return {
        ok: false,
        status: response.status,
        message: await readErrorMessage(response),
      };
    }

    return { ok: true, project: (await response.json()) as ProjectBase };
  } catch {
    return { ok: false, status: 0, message: "Network error. Please try again." };
  }
}

export async function deleteProject(
  projectId: string,
): Promise<DeleteProjectResult> {
  try {
    const response = await fetch(`/api/projects/${projectId}`, {
      method: "DELETE",
      credentials: "include",
    });

    if (!response.ok) {
      return { ok: false, message: await readErrorMessage(response) };
    }

    return { ok: true };
  } catch {
    return { ok: false, message: "Network error. Please try again." };
  }
}
