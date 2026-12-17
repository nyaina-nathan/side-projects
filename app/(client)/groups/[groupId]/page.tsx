import { notFound } from "next/navigation";
import { GroupDetail } from "@/components/groups/GroupDetail";
import { AppError } from "@/lib/errors";
import { requireCurrentUserProfile } from "@/lib/current-user";
import {
  getProjectGroup,
  getProjectGroupPage,
} from "@/services/project-group.services";
import { listProjects } from "@/services/project.services";

type GroupPageProps = {
  params: Promise<{ groupId: string }>;
};

export async function generateMetadata({ params }: GroupPageProps) {
  const { groupId } = await params;
  const profile = await requireCurrentUserProfile();

  try {
    const group = await getProjectGroup(profile.id, groupId);
    return {
      title: `${group.title} · Side projects`,
      description: `Projects and activity in ${group.title}.`,
    };
  } catch (error) {
    if (
      error instanceof AppError &&
      (error.status === 403 || error.status === 404)
    ) {
      return { title: "Project group not found · Side projects" };
    }
    throw error;
  }
}

export default async function GroupPage({ params }: GroupPageProps) {
  const { groupId } = await params;
  const profile = await requireCurrentUserProfile();
  let group;

  try {
    group = await getProjectGroupPage(profile.id, groupId);
  } catch (error) {
    if (
      error instanceof AppError &&
      (error.status === 403 || error.status === 404)
    ) {
      notFound();
    }
    throw error;
  }

  const { projects } = await listProjects(profile.id, {
    limit: 100,
    offset: 0,
  });
  const availableProjects = projects
    .filter((project) => project.group === null)
    .map((project) => ({ id: project.id, title: project.title }));

  return (
    <div className="-m-4 min-h-svh bg-[#fafafa] px-5 py-10 sm:-m-8 sm:px-10 sm:py-10">
      <GroupDetail group={group} availableProjects={availableProjects} />
    </div>
  );
}
