import { z } from "zod";
import { AppError } from "@/lib/errors";
import type {
  CreateProjectInput,
  ListProjectsInput,
  UpdateProjectInput,
} from "@/types/project.types";
import { validate } from "@/validators/validation";

const CREATE_PROJECT_FIELDS = ["title", "description"] as const;
const UPDATE_PROJECT_FIELDS = ["title", "description"] as const;

const createProjectSchema = z.strictObject({
  title: z.string().trim().min(1),
  description: z.string().optional(),
});

const updateProjectSchema = z
  .strictObject({
    title: z.string().trim().min(1).optional(),
    description: z.string().optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: "At least one of title or description must be provided",
  });

const listProjectsSchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).catch(20).default(20),
  offset: z.coerce.number().int().min(0).catch(0).default(0),
  title: z.string().optional().catch(undefined),
});

const uuidSchema = z.uuid();

export function validateCreateProject(body: unknown): CreateProjectInput {
  return validate(createProjectSchema, body, CREATE_PROJECT_FIELDS, "projects");
}

export function validateUpdateProject(body: unknown): UpdateProjectInput {
  return validate(updateProjectSchema, body, UPDATE_PROJECT_FIELDS, "projects");
}

export function validateListProjects(
  searchParams: URLSearchParams,
): ListProjectsInput {
  return listProjectsSchema.parse(Object.fromEntries(searchParams));
}

export function validateProjectId(value: unknown): string {
  const result = uuidSchema.safeParse(value);

  if (!result.success) {
    throw new AppError("Not Found", 404, "Project not found", "projects");
  }

  return result.data;
}
