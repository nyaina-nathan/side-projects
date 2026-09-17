const PENDING_PROJECT_KEY = "side-projects.pending-project-id";

export function getPendingProjectId(): string | null {
  if (typeof window === "undefined") {
    return null;
  }

  return window.localStorage.getItem(PENDING_PROJECT_KEY);
}

export function setPendingProjectId(projectId: string): void {
  if (typeof window === "undefined") {
    return;
  }

  window.localStorage.setItem(PENDING_PROJECT_KEY, projectId);
}

export function clearPendingProjectId(): void {
  if (typeof window === "undefined") {
    return;
  }

  window.localStorage.removeItem(PENDING_PROJECT_KEY);
}
