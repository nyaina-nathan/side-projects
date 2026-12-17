import { GroupsSection } from "@/components/home/GroupsSection";
import { ProjectsSection } from "@/components/home/ProjectsSection";
import { StatsPanel } from "@/components/home/StatsPanel";
import { UserHeader } from "@/components/home/UserHeader";
import { requireCurrentUserProfile } from "@/lib/current-user";
import { listHomeProjects } from "@/services/home.services";
import { getOpenTodosSummary } from "@/services/open-todo.services";
import { listProjectGroups } from "@/services/project-group.services";
import { getStats } from "@/services/stats.services";

export const metadata = {
  title: "Home · Side projects",
  description: "Your side projects dashboard.",
};

export default async function HomePage() {
  const profile = await requireCurrentUserProfile();
  const [projects, stats, groups, openTodos] = await Promise.all([
    listHomeProjects(profile.id),
    getStats(profile.id),
    listProjectGroups(profile.id, { limit: 100, offset: 0 }),
    getOpenTodosSummary(profile.id),
  ]);

  return (
    <div className="flex flex-col gap-10 py-2">
      <UserHeader profile={profile} />
      <StatsPanel stats={stats} openTodoCount={openTodos.total_open_todos} />
      <GroupsSection groups={groups.groups} />
      <ProjectsSection projects={projects} />
    </div>
  );
}
