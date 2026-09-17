import Link from "next/link";
import { notFound } from "next/navigation";
import { ClearPendingProject } from "@/components/projects/ClearPendingProject";
import { GithubStatusBanner } from "@/components/projects/GithubStatusBanner";
import { ProjectDetail } from "@/components/projects/ProjectDetail";
import { requireCurrentUserProfile } from "@/lib/current-user";
import { getProject } from "@/services/project.services";
import type { ProjectDetail as ProjectDetailType } from "@/types/project.types";
import { validateProjectId } from "@/validators/project.validators";

export const metadata = {
  title: "Project · Side projects",
  description: "A side project and its GitHub connection.",
};

type ProjectPageProps = {
  params: Promise<{ project_id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

async function loadProject(
  userId: string,
  projectId: string,
): Promise<ProjectDetailType> {
  try {
    return await getProject(userId, validateProjectId(projectId));
  } catch {
    notFound();
  }
}

export default async function ProjectPage({
  params,
  searchParams,
}: ProjectPageProps) {
  const profile = await requireCurrentUserProfile();
  const { project_id } = await params;
  const query = await searchParams;

  const project = await loadProject(profile.id, project_id);
  const github = first(query.github);

  return (
    <div className="flex flex-col gap-6 py-2">
      <ClearPendingProject projectId={project.id} />

      <GithubStatusBanner
        status={
          github === "connected"
            ? "connected"
            : github === "error"
              ? "error"
              : undefined
        }
        errorCode={first(query.error)}
      />

      <ProjectDetail project={project} />

      <Link
        href="/home"
        className="text-[10px] font-bold uppercase tracking-[0.22em] text-neutral-500 underline decoration-1 underline-offset-4 transition hover:text-neutral-900"
      >
        ← Back to home
      </Link>
    </div>
  );
}
