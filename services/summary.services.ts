import { prisma } from "@/lib/prisma";
import { findOwnedProject } from "@/services/project.services";
import type {
  ListSummariesInput,
  Summary,
  SummaryList,
} from "@/types/summary.types";

type SummaryRecord = {
  id: string;
  content: string;
  created_at: Date;
};

export function toSummary(record: SummaryRecord): Summary {
  return {
    id: record.id,
    content: record.content,
    created_at: record.created_at.toISOString(),
  };
}

export async function listSummaries(
  userId: string,
  projectId: string,
  input: ListSummariesInput,
): Promise<SummaryList> {
  await findOwnedProject(userId, projectId);

  const [summaries, total] = await prisma.$transaction([
    prisma.summary.findMany({
      where: { project_id: projectId },
      orderBy: { created_at: "desc" },
      skip: input.offset,
      take: input.limit,
    }),
    prisma.summary.count({ where: { project_id: projectId } }),
  ]);

  return { summaries: summaries.map(toSummary), total };
}

export async function getLatestSummary(
  userId: string,
  projectId: string,
): Promise<Summary | null> {
  await findOwnedProject(userId, projectId);

  const summary = await prisma.summary.findFirst({
    where: { project_id: projectId },
    orderBy: { created_at: "desc" },
  });

  return summary ? toSummary(summary) : null;
}
