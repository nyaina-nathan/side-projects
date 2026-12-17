import type { Project } from "@/types/project.types";
import type { Todo, TodoCounts } from "@/types/todo.types";

export type ProjectGroupSummary = {
  id: string;
  title: string;
};

export type ProjectGroupBase = {
  id: string;
  title: string;
  description: string | null;
  created_at: string;
  updated_at: string;
};

export type ProjectGroup = ProjectGroupBase & {
  project_count: number;
  total_commit_count: number;
};

export type ProjectGroupProject = Project & {
  commit_count: number;
};

export type ProjectGroupDetail = ProjectGroupBase & {
  projects: ProjectGroupProject[];
  total_commit_count: number;
};

export type ProjectGroupPageProject = ProjectGroupProject & {
  todos: Todo[];
  todo_counts: TodoCounts;
};

export type ProjectGroupPageData = Omit<ProjectGroupDetail, "projects"> & {
  projects: ProjectGroupPageProject[];
};

export type ProjectGroupList = {
  groups: ProjectGroup[];
  total: number;
};

export type ProjectGroupMembership = {
  group_id: string;
  project_id: string;
  added_at: string;
};

export type CreateProjectGroupInput = {
  title: string;
  description?: string;
};

export type ListProjectGroupsInput = {
  limit: number;
  offset: number;
  title?: string;
};

export type UpdateProjectGroupInput = {
  title?: string;
  description?: string;
};
