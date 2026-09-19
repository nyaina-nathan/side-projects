import { notFound } from "next/navigation";
import { ProjectDetail } from "@/components/projects/ProjectDetail";
import { AppError } from "@/lib/errors";
import { requireCurrentUserProfile } from "@/lib/current-user";
import { getProjectPage } from "@/services/project.services";

type ProjectPageProps = {
  params: Promise<{ projectId: string }>;
};

export async function generateMetadata({ params }: ProjectPageProps) {
  const { projectId } = await params;
  const profile = await requireCurrentUserProfile();

  try {
    const project = await getProjectPage(profile.id, projectId);
    return {
      title: `${project.title} · Side projects`,
      description: `Recent activity and context for ${project.title}.`,
    };
  } catch (error) {
    if (error instanceof AppError && (error.status === 403 || error.status === 404)) {
      return { title: "Project not found · Side projects" };
    }
    throw error;
  }
}

export default async function ProjectPage({ params }: ProjectPageProps) {
  const { projectId } = await params;
  const profile = await requireCurrentUserProfile();
  let project;

  try {
    project = await getProjectPage(profile.id, projectId);
  } catch (error) {
    if (error instanceof AppError && (error.status === 403 || error.status === 404)) {
      notFound();
    }
    throw error;
  }

  return (
    <div className="-m-4 min-h-svh bg-[#fafafa] px-5 py-10 sm:-m-8 sm:px-10 sm:py-10">
      <ProjectDetail project={project} />
    </div>
  );
}
