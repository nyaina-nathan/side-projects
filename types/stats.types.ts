export type MostWorkedProject = {
  id: string;
  title: string;
  commit_count: number;
};

export type Stats = {
  total_projects: number;
  total_commits: number;
  most_worked_project: MostWorkedProject | null;
};
