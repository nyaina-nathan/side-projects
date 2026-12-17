import type {
  CreateProjectGroupInput,
  ProjectGroupBase,
  UpdateProjectGroupInput,
} from "@/types/project-group.types";

export type CreateProjectGroupResult =
  | { ok: true; group: ProjectGroupBase }
  | { ok: false; message: string };

export type UpdateProjectGroupResult =
  | { ok: true; group: ProjectGroupBase }
  | { ok: false; status: number; message: string };

export type DeleteProjectGroupResult =
  | { ok: true }
  | { ok: false; message: string };

export type GroupMembershipResult =
  | { ok: true }
  | { ok: false; message: string };

async function readErrorMessage(response: Response): Promise<string> {
  const data = (await response.json().catch(() => undefined)) as
    | { error?: { message?: string } }
    | undefined;

  return data?.error?.message ?? "Something went wrong. Please try again.";
}

export async function createProjectGroup(
  input: CreateProjectGroupInput,
): Promise<CreateProjectGroupResult> {
  try {
    const response = await fetch("/api/project-groups", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify(input),
    });

    if (!response.ok) {
      return { ok: false, message: await readErrorMessage(response) };
    }

    return { ok: true, group: (await response.json()) as ProjectGroupBase };
  } catch {
    return { ok: false, message: "Network error. Please try again." };
  }
}

export async function updateProjectGroup(
  groupId: string,
  input: UpdateProjectGroupInput,
): Promise<UpdateProjectGroupResult> {
  try {
    const response = await fetch(`/api/project-groups/${groupId}`, {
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

    return { ok: true, group: (await response.json()) as ProjectGroupBase };
  } catch {
    return { ok: false, status: 0, message: "Network error. Please try again." };
  }
}

export async function deleteProjectGroup(
  groupId: string,
): Promise<DeleteProjectGroupResult> {
  try {
    const response = await fetch(`/api/project-groups/${groupId}`, {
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

export async function addProjectToGroup(
  groupId: string,
  projectId: string,
): Promise<GroupMembershipResult> {
  try {
    const response = await fetch(
      `/api/project-groups/${groupId}/projects/${projectId}`,
      { method: "POST", credentials: "include" },
    );

    if (!response.ok) {
      return { ok: false, message: await readErrorMessage(response) };
    }

    return { ok: true };
  } catch {
    return { ok: false, message: "Network error. Please try again." };
  }
}

export async function removeProjectFromGroup(
  groupId: string,
  projectId: string,
): Promise<GroupMembershipResult> {
  try {
    const response = await fetch(
      `/api/project-groups/${groupId}/projects/${projectId}`,
      { method: "DELETE", credentials: "include" },
    );

    if (!response.ok) {
      return { ok: false, message: await readErrorMessage(response) };
    }

    return { ok: true };
  } catch {
    return { ok: false, message: "Network error. Please try again." };
  }
}
