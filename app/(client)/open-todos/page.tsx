import { OpenTodosPanel } from "@/components/open-todos/OpenTodosPanel";
import { requireCurrentUserProfile } from "@/lib/current-user";
import { getOpenTodosSummary } from "@/services/open-todo.services";

export const metadata = {
  title: "Open todos · Side projects",
  description: "Open todos across your projects.",
};

export default async function OpenTodosPage() {
  const profile = await requireCurrentUserProfile();
  const summary = await getOpenTodosSummary(profile.id);

  return (
    <div className="-m-4 min-h-svh bg-[#fafafa] px-5 py-10 sm:-m-8 sm:px-10 sm:py-10">
      <OpenTodosPanel summary={summary} />
    </div>
  );
}
