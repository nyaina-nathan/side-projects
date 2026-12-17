import { GroupCard } from "@/components/home/GroupCard";
import { CreateGroupButton } from "@/components/groups/CreateGroupButton";
import type { ProjectGroup } from "@/types/project-group.types";

export function GroupsSection({ groups }: { groups: ProjectGroup[] }) {
  return (
    <section className="flex flex-col gap-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-col gap-2">
          <span className="text-[10px] font-bold uppercase tracking-[0.22em] text-neutral-400">
            {"// groups"}
          </span>
          <h2 className="font-display text-2xl leading-none text-neutral-900">
            Your Groups
          </h2>
        </div>
        <CreateGroupButton />
      </div>

      {groups.length === 0 ? (
        <div className="flex flex-col items-center gap-2 border border-dashed border-neutral-300 bg-neutral-50 px-6 py-10 text-center">
          <h3 className="font-display text-lg text-neutral-900">
            No groups yet
          </h3>
          <p className="max-w-md text-sm leading-relaxed text-neutral-500">
            Group related projects, like a backend and frontend repo, to keep
            them together.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {groups.map((group) => (
            <GroupCard key={group.id} group={group} />
          ))}
        </div>
      )}
    </section>
  );
}
