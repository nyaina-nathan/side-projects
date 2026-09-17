import type { GithubRepo } from "@/types/github.types";

export function RepoOption({
  repo,
  name = "repo",
  selected,
  onSelect,
}: {
  repo: GithubRepo;
  name?: string;
  selected: boolean;
  onSelect: (fullName: string) => void;
}) {
  return (
    <label
      className={`flex cursor-pointer items-start gap-3 border p-3 transition ${
        selected
          ? "border-neutral-900 bg-neutral-50"
          : "border-neutral-200 hover:bg-neutral-50"
      }`}
    >
      <input
        type="radio"
        name={name}
        value={repo.full_name}
        checked={selected}
        onChange={() => onSelect(repo.full_name)}
        className="mt-1 size-4 shrink-0 accent-neutral-900"
      />
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="flex items-center gap-2">
          <span className="truncate text-sm font-bold text-neutral-900">
            {repo.full_name}
          </span>
          {repo.private ? (
            <span className="shrink-0 border border-neutral-300 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.14em] text-neutral-500">
              Private
            </span>
          ) : null}
        </span>
        {repo.description ? (
          <span className="text-xs leading-relaxed text-neutral-500">
            {repo.description}
          </span>
        ) : null}
      </span>
    </label>
  );
}
