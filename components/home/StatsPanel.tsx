import type { Stats } from "@/types/stats.types";

function StatCard({
  label,
  value,
  hint,
  highlight = false,
}: {
  label: string;
  value: string | number;
  hint?: string;
  highlight?: boolean;
}) {
  return (
    <div
      className={`flex flex-col items-center justify-center gap-2 border-2 px-4 py-6 text-center ${
        highlight
          ? "border-amber-400 bg-amber-50"
          : "border-neutral-200 bg-neutral-50"
      }`}
    >
      <span
        className={`text-[10px] font-bold uppercase tracking-[0.22em] ${
          highlight ? "text-amber-600" : "text-neutral-400"
        }`}
      >
        {label}
      </span>
      <span className="font-display text-4xl leading-none text-neutral-900">
        {value}
      </span>
      {hint ? (
        <span className="max-w-full truncate text-xs font-bold uppercase tracking-[0.12em] text-neutral-500">
          {hint}
        </span>
      ) : null}
    </div>
  );
}

export function StatsPanel({ stats }: { stats: Stats }) {
  const { total_projects, total_commits, most_worked_project } = stats;

  return (
    <section className="border border-neutral-900 bg-white p-6 sm:p-7">
      <h2 className="sr-only">Statistics</h2>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label="// projects" value={total_projects} />
        <StatCard label="// commits" value={total_commits} />
        <StatCard
          label="// most worked"
          value={most_worked_project ? most_worked_project.commit_count : "—"}
          hint={most_worked_project ? most_worked_project.title : "No commits yet"}
          highlight
        />
      </div>
    </section>
  );
}
