import { z } from "zod";
import { validate } from "@/validators/validation";
import type { CreateProjectInput, ListProjectsInput } from "@/types/project.types";

const CREATE_PROJECT_FIELDS = ["title", "description"] as const;

const createProjectSchema = z.strictObject({
  title: z.string().trim().min(1),
  description: z.string().optional(),
});

const listProjectsSchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).catch(20).default(20),
  offset: z.coerce.number().int().min(0).catch(0).default(0),
  title: z.string().optional().catch(undefined),
});

export function validateCreateProject(body: unknown): CreateProjectInput {
  return validate(createProjectSchema, body, CREATE_PROJECT_FIELDS);
}

export function validateListProjects(
  searchParams: URLSearchParams,
): ListProjectsInput {
  return listProjectsSchema.parse(Object.fromEntries(searchParams));
}
