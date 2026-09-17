export type ProjectDraft = {
  title: string;
  description: string;
};

const DRAFT_KEY = "side-projects.create-project-draft";

export function getProjectDraft(): ProjectDraft | null {
  if (typeof window === "undefined") {
    return null;
  }

  const raw = window.localStorage.getItem(DRAFT_KEY);

  if (!raw) {
    return null;
  }

  try {
    const parsed = JSON.parse(raw) as Partial<ProjectDraft>;

    if (typeof parsed.title !== "string") {
      return null;
    }

    return {
      title: parsed.title,
      description:
        typeof parsed.description === "string" ? parsed.description : "",
    };
  } catch {
    return null;
  }
}

export function setProjectDraft(draft: ProjectDraft): void {
  if (typeof window === "undefined") {
    return;
  }

  window.localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
}

export function clearProjectDraft(): void {
  if (typeof window === "undefined") {
    return;
  }

  window.localStorage.removeItem(DRAFT_KEY);
}
