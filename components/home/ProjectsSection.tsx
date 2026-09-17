import { CreateProjectButton } from "@/components/projects/CreateProjectButton";
import { EmptyState } from "@/components/home/EmptyState";
import { ProjectCard } from "@/components/home/ProjectCard";
import type { HomeProject } from "@/types/home.types";

export function ProjectsSection({ projects }: { projects: HomeProject[] }) {
  return (
    <section className="flex flex-col gap-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-col gap-2">
          <span className="text-[10px] font-bold uppercase tracking-[0.22em] text-neutral-400">
            {"// projects"}
          </span>
          <h2 className="font-display text-2xl leading-none text-neutral-900">
            Your Projects
          </h2>
        </div>
        <CreateProjectButton />
      </div>

      {projects.length === 0 ? (
        <EmptyState />
      ) : (
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {projects.map((project) => (
            <ProjectCard key={project.id} project={project} />
          ))}
        </div>
      )}
    </section>
  );
}
