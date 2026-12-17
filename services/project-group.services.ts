import { Prisma } from "@/prisma/generated/client";
import { conflict, forbidden, notFound } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import type {
  CreateProjectGroupInput,
  ListProjectGroupsInput,
  ProjectGroup,
  ProjectGroupBase,
  ProjectGroupDetail,
  ProjectGroupList,
  ProjectGroupMembership,
  ProjectGroupProject,
  UpdateProjectGroupInput,
} from "@/types/project-group.types";
import { findOwnedProject } from "@/services/project.services";

type ProjectGroupRecord = {
  id: string;
  title: string;
  description: string | null;
  created_at: Date;
  updated_at: Date;
};

function titleConflict(): Error {
  return conflict(
    "A project group with this title already exists",
    "project-groups",
  );
}

function toProjectGroupBase(group: ProjectGroupRecord): ProjectGroupBase {
  return {
    id: group.id,
    title: group.title,
    description: group.description,
    created_at: group.created_at.toISOString(),
    updated_at: group.updated_at.toISOString(),
  };
}

async function getCommitCounts(
  projectIds: string[],
): Promise<Map<string, number>> {
  if (projectIds.length === 0) {
    return new Map();
  }

  const rows = await prisma.commits.groupBy({
    by: ["project_id"],
    where: { project_id: { in: projectIds } },
    _count: { _all: true },
  });

  return new Map(rows.map((row) => [row.project_id, row._count._all]));
}

export async function findOwnedProjectGroup(
  userId: string,
  groupId: string,
) {
  const group = await prisma.project_groups.findUnique({
    where: { id: groupId },
  });

  if (!group) {
    throw notFound("Project group not found", "project-groups");
  }

  if (group.user_id !== userId) {
    throw forbidden();
  }

  return group;
}

export async function createProjectGroup(
  userId: string,
  input: CreateProjectGroupInput,
): Promise<ProjectGroupBase> {
  const existing = await prisma.project_groups.findFirst({
    where: {
      user_id: userId,
      title: { equals: input.title, mode: "insensitive" },
    },
    select: { id: true },
  });

  if (existing) {
    throw titleConflict();
  }

  const group = await prisma.project_groups.create({
    data: {
      user_id: userId,
      title: input.title,
      description: input.description ?? null,
    },
  });

  return toProjectGroupBase(group);
}

export async function listProjectGroups(
  userId: string,
  input: ListProjectGroupsInput,
): Promise<ProjectGroupList> {
  const where: Prisma.project_groupsWhereInput = { user_id: userId };

  if (input.title) {
    where.title = { contains: input.title, mode: "insensitive" };
  }

  const [groups, total] = await prisma.$transaction([
    prisma.project_groups.findMany({
      where,
      skip: input.offset,
      take: input.limit,
      orderBy: { created_at: "desc" },
      include: {
        project_group_projects: { select: { project_id: true } },
      },
    }),
    prisma.project_groups.count({ where }),
  ]);

  const projectIds = groups.flatMap((group) =>
    group.project_group_projects.map((membership) => membership.project_id),
  );
  const commitCounts = await getCommitCounts(projectIds);

  return {
    groups: groups.map((group): ProjectGroup => {
      const totalCommits = group.project_group_projects.reduce(
        (sum, membership) => sum + (commitCounts.get(membership.project_id) ?? 0),
        0,
      );

      return {
        ...toProjectGroupBase(group),
        project_count: group.project_group_projects.length,
        total_commit_count: totalCommits,
      };
    }),
    total,
  };
}

export async function getProjectGroup(
  userId: string,
  groupId: string,
): Promise<ProjectGroupDetail> {
  const group = await prisma.project_groups.findUnique({
    where: { id: groupId },
    include: {
      project_group_projects: {
        orderBy: { added_at: "asc" },
        include: {
          projects: {
            include: {
              github_connections: { select: { id: true } },
            },
          },
        },
      },
    },
  });

  if (!group) {
    throw notFound("Project group not found", "project-groups");
  }

  if (group.user_id !== userId) {
    throw forbidden();
  }

  const memberships = group.project_group_projects;
  const commitCounts = await getCommitCounts(
    memberships.map((membership) => membership.project_id),
  );

  let totalCommits = 0;
  const projects = memberships.map((membership): ProjectGroupProject => {
    const project = membership.projects;
    const commitCount = commitCounts.get(project.id) ?? 0;
    totalCommits += commitCount;

    return {
      id: project.id,
      title: project.title,
      description: project.description,
      created_at: project.created_at.toISOString(),
      updated_at: project.updated_at.toISOString(),
      has_github_connection: project.github_connections !== null,
      group: { id: group.id, title: group.title },
      commit_count: commitCount,
    };
  });

  return {
    ...toProjectGroupBase(group),
    projects,
    total_commit_count: totalCommits,
  };
}

export async function updateProjectGroup(
  userId: string,
  groupId: string,
  input: UpdateProjectGroupInput,
): Promise<ProjectGroupBase> {
  await findOwnedProjectGroup(userId, groupId);

  const data: Prisma.project_groupsUpdateInput = {};

  if (input.title !== undefined) {
    const duplicate = await prisma.project_groups.findFirst({
      where: {
        user_id: userId,
        title: { equals: input.title, mode: "insensitive" },
        id: { not: groupId },
      },
      select: { id: true },
    });

    if (duplicate) {
      throw titleConflict();
    }

    data.title = input.title;
  }

  if (input.description !== undefined) {
    data.description = input.description === "" ? null : input.description;
  }

  try {
    const group = await prisma.project_groups.update({
      where: { id: groupId },
      data,
    });

    return toProjectGroupBase(group);
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      throw titleConflict();
    }
    throw error;
  }
}

export async function deleteProjectGroup(
  userId: string,
  groupId: string,
): Promise<void> {
  await findOwnedProjectGroup(userId, groupId);
  await prisma.project_groups.delete({ where: { id: groupId } });
}

export async function addProjectToGroup(
  userId: string,
  groupId: string,
  projectId: string,
): Promise<ProjectGroupMembership> {
  await findOwnedProjectGroup(userId, groupId);
  await findOwnedProject(userId, projectId);

  const existing = await prisma.project_group_projects.findUnique({
    where: { project_id: projectId },
  });

  if (existing) {
    if (existing.group_id === groupId) {
      throw conflict(
        "Project is already in this project group",
        "project-groups",
      );
    }

    throw conflict(
      "Project already belongs to another project group",
      "project-groups",
    );
  }

  try {
    const membership = await prisma.project_group_projects.create({
      data: { group_id: groupId, project_id: projectId },
    });

    return {
      group_id: membership.group_id,
      project_id: membership.project_id,
      added_at: membership.added_at.toISOString(),
    };
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      throw conflict(
        "Project already belongs to a project group",
        "project-groups",
      );
    }
    throw error;
  }
}

export async function removeProjectFromGroup(
  userId: string,
  groupId: string,
  projectId: string,
): Promise<void> {
  await findOwnedProjectGroup(userId, groupId);
  await findOwnedProject(userId, projectId);

  const existing = await prisma.project_group_projects.findUnique({
    where: { project_id: projectId },
  });

  if (!existing || existing.group_id !== groupId) {
    throw notFound("Project is not in this group", "project-groups");
  }

  await prisma.project_group_projects.delete({
    where: {
      group_id_project_id: { group_id: groupId, project_id: projectId },
    },
  });
}
