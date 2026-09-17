import { CreateProjectButton } from "@/components/projects/CreateProjectButton";

export function EmptyState() {
  return (
    <div className="flex flex-col items-center gap-4 border border-dashed border-neutral-300 bg-neutral-50 px-6 py-16 text-center">
      <h3 className="font-display text-xl text-neutral-900">No projects yet</h3>
      <p className="max-w-sm text-sm leading-relaxed text-neutral-500">
        Create your first side project to start tracking progress and commits.
      </p>
      <CreateProjectButton />
    </div>
  );
}
