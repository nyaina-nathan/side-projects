import type { ProjectGroupSummary } from "@/types/project-group.types";
import type { Commit } from "@/types/github.types";
import type { StickyNote } from "@/types/sticky-note.types";
import type { Summary } from "@/types/summary.types";
import type { Todo, TodoCounts } from "@/types/todo.types";

export type ProjectBase = {
  id: string;
  title: string;
  description: string | null;
  created_at: string;
  updated_at: string;
};

export type Project = ProjectBase & {
  has_github_connection: boolean;
  group: ProjectGroupSummary | null;
};

export type ProjectList = {
  projects: Project[];
  total: number;
};

export type CreateProjectInput = {
  title: string;
  description?: string;
};

export type ListProjectsInput = {
  limit: number;
  offset: number;
  title?: string;
};

export type UpdateProjectInput = {
  title?: string;
  description?: string;
};

export type GithubConnectionStatusValue = "active" | "revoked" | "error";

export type GithubConnectionSummary = {
  connected: true;
  repo_owner: string;
  repo_name: string;
  status: GithubConnectionStatusValue;
  last_synced_at: string | null;
};

export type ProjectDetail = ProjectBase & {
  group: ProjectGroupSummary | null;
  github_connection: GithubConnectionSummary | null;
  latest_summary: Summary | null;
};

export type ProjectPageData = ProjectDetail & {
  commits: Commit[];
  sticky_notes: StickyNote[];
  todos: Todo[];
  todo_counts: TodoCounts;
};

export type { Summary };
