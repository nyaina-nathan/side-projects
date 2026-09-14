export type ProjectBase = {
  id: string;
  title: string;
  description: string | null;
  created_at: string;
  updated_at: string;
};

export type Project = ProjectBase & {
  has_github_connection: boolean;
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
