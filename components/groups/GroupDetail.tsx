import Link from "next/link";
import { AddProjectToGroup } from "@/components/groups/AddProjectToGroup";
import { GroupActions } from "@/components/groups/GroupActions";
import { GroupMemberCard } from "@/components/groups/GroupMemberCard";
import { Todos } from "@/components/projects/Todos";
import type { ProjectGroupPageData } from "@/types/project-group.types";

export function GroupDetail({
  group,
  availableProjects,
}: {
  group: ProjectGroupPageData;
  availableProjects: { id: string; title: string }[];
}) {
  const projectLabel = group.projects.length === 1 ? "project" : "projects";
  const commitLabel = group.total_commit_count === 1 ? "commit" : "commits";

  return (
    <main className="mx-auto w-full max-w-[900px] text-neutral-900">
      <Link
        href="/home"
        className="mb-10 inline-block text-[13px] text-neutral-400 transition-colors hover:text-neutral-900 hover:underline"
      >
        ← Back to projects
      </Link>

      <header className="mb-12 border-b border-neutral-300 pb-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-[0.22em] text-neutral-400">
              {"// project group"}
            </span>
            <h1 className="mt-2 font-display text-3xl leading-tight text-neutral-900">
              {group.title}
            </h1>
          </div>
        </div>

        {group.description ? (
          <p className="mt-4 max-w-2xl text-sm leading-relaxed text-neutral-500">
            {group.description}
          </p>
        ) : null}

        <p className="mt-4 text-xs font-bold uppercase tracking-[0.14em] text-neutral-500">
          {group.projects.length} {projectLabel} · {group.total_commit_count}{" "}
          {commitLabel}
        </p>

        <GroupActions group={group} redirectTo="/home" />
      </header>

      <section className="mb-12">
        <div className="mb-5 flex items-center justify-between border-b border-neutral-300 pb-2">
          <h2 className="text-sm font-semibold uppercase tracking-[1px] text-neutral-900">
            Projects
          </h2>
        </div>

        {group.projects.length === 0 ? (
          <div className="border border-dashed border-neutral-300 bg-neutral-50 px-6 py-10 text-center text-sm text-neutral-500">
            No projects in this group yet. Add one below.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            {group.projects.map((project) => (
              <GroupMemberCard
                key={project.id}
                groupId={group.id}
                project={project}
              />
            ))}
          </div>
        )}
      </section>

      {group.projects.length > 0 ? (
        <section className="mb-12">
          <div className="mb-5 flex items-center justify-between border-b border-neutral-300 pb-2">
            <h2 className="text-sm font-semibold uppercase tracking-[1px] text-neutral-900">
              Todos
            </h2>
          </div>

          <div className="flex flex-col gap-8">
            {group.projects.map((project) => (
              <div
                key={project.id}
                className="rounded-md border border-neutral-300 bg-white p-4 sm:p-5"
              >
                <div className="mb-4 border-b border-neutral-200 pb-3">
                  <h3 className="text-sm font-bold text-neutral-900">
                    <Link
                      href={`/projects/${project.id}`}
                      className="hover:underline"
                    >
                      {project.title}
                    </Link>
                  </h3>
                </div>

                <Todos
                  projectId={project.id}
                  initialTodos={project.todos}
                  initialCounts={project.todo_counts}
                />
              </div>
            ))}
          </div>
        </section>
      ) : null}

      <section>
        <div className="mb-5 flex items-center justify-between border-b border-neutral-300 pb-2">
          <h2 className="text-sm font-semibold uppercase tracking-[1px] text-neutral-900">
            Add a project
          </h2>
        </div>
        <AddProjectToGroup groupId={group.id} projects={availableProjects} />
      </section>
    </main>
  );
}
