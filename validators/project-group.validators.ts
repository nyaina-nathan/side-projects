import { z } from "zod";
import { AppError } from "@/lib/errors";
import type {
  CreateProjectGroupInput,
  ListProjectGroupsInput,
  UpdateProjectGroupInput,
} from "@/types/project-group.types";
import { validate } from "@/validators/validation";

const CREATE_GROUP_FIELDS = ["title", "description"] as const;
const UPDATE_GROUP_FIELDS = ["title", "description"] as const;

const createProjectGroupSchema = z.strictObject({
  title: z.string().trim().min(1),
  description: z.string().optional(),
});

const updateProjectGroupSchema = z
  .strictObject({
    title: z.string().trim().min(1).optional(),
    description: z.string().optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: "At least one of title or description must be provided",
  });

const listProjectGroupsSchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).catch(20).default(20),
  offset: z.coerce.number().int().min(0).catch(0).default(0),
  title: z.string().optional().catch(undefined),
});

const uuidSchema = z.uuid();

export function validateCreateProjectGroup(
  body: unknown,
): CreateProjectGroupInput {
  return validate(
    createProjectGroupSchema,
    body,
    CREATE_GROUP_FIELDS,
    "project-groups",
  );
}

export function validateUpdateProjectGroup(
  body: unknown,
): UpdateProjectGroupInput {
  return validate(
    updateProjectGroupSchema,
    body,
    UPDATE_GROUP_FIELDS,
    "project-groups",
  );
}

export function validateListProjectGroups(
  searchParams: URLSearchParams,
): ListProjectGroupsInput {
  return listProjectGroupsSchema.parse(Object.fromEntries(searchParams));
}

export function validateGroupId(value: unknown): string {
  const result = uuidSchema.safeParse(value);

  if (!result.success) {
    throw new AppError(
      "Not Found",
      404,
      "Project group not found",
      "project-groups",
    );
  }

  return result.data;
}
