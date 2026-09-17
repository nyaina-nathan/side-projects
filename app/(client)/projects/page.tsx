import Link from "next/link";
import { GithubStatusBanner } from "@/components/projects/GithubStatusBanner";

export const metadata = {
  title: "Projects · Side projects",
  description: "Your side projects.",
};

type ProjectsPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export default async function ProjectsPage({
  searchParams,
}: ProjectsPageProps) {
  const query = await searchParams;

  return (
    <div className="flex flex-col gap-6 py-2">
      <GithubStatusBanner
        status={first(query.github) === "error" ? "error" : undefined}
        errorCode={first(query.error)}
      />

      <div className="flex flex-col items-start gap-3 border border-neutral-900 bg-white p-6 shadow-[8px_8px_0_0_var(--color-neutral-900)] sm:p-8">
        <span className="text-[10px] font-bold uppercase tracking-[0.22em] text-neutral-400">
          {"// projects"}
        </span>
        <h1 className="font-display text-3xl leading-none text-neutral-900">
          Projects
        </h1>
        <p className="max-w-md text-sm leading-relaxed text-neutral-500">
          Head back home to see all of your projects.
        </p>
        <Link
          href="/home"
          className="text-[10px] font-bold uppercase tracking-[0.22em] text-neutral-500 underline decoration-1 underline-offset-4 transition hover:text-neutral-900"
        >
          ← Back to home
        </Link>
      </div>
    </div>
  );
}
