import type { Project } from "@/types/project.types";

export type HomeProject = Project & {
  commit_count: number;
};
