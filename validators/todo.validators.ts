import { z } from "zod";
import { notFound } from "@/lib/errors";
import {
  TODO_SORTS,
  TODO_STATUSES,
  type CreateTodoInput,
  type ListTodosInput,
  type UpdateTodoInput,
} from "@/types/todo.types";
import { validate } from "@/validators/validation";

const TODO_FIELDS = ["title", "description", "status", "deadline"] as const;

function isCalendarDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const date = new Date(`${value}T00:00:00.000Z`);

  return (
    !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
  );
}

const titleSchema = z.string().trim().min(1).max(200);

const descriptionSchema = z
  .union([z.string().trim().max(2000), z.null()])
  .transform((value) => (value === null || value === "" ? null : value));

const deadlineSchema = z
  .union([
    z.string().refine(isCalendarDate, {
      message: "Must be a valid date in YYYY-MM-DD format",
    }),
    z.null(),
  ])
  .optional();

const createTodoSchema = z.strictObject({
  title: titleSchema,
  description: descriptionSchema.optional(),
  deadline: deadlineSchema,
});

const updateTodoSchema = z
  .strictObject({
    title: titleSchema.optional(),
    description: descriptionSchema.optional(),
    status: z.enum(TODO_STATUSES).optional(),
    deadline: deadlineSchema,
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: "At least one field is required",
  });

const listTodosSchema = z.object({
  status: z.enum(TODO_STATUSES).optional(),
  q: z.string().trim().max(200).optional(),
  sort: z.enum(TODO_SORTS).optional().default("newest"),
});

const uuidSchema = z.uuid();

export function validateCreateTodo(body: unknown): CreateTodoInput {
  return validate(createTodoSchema, body, TODO_FIELDS, "todos");
}

export function validateUpdateTodo(body: unknown): UpdateTodoInput {
  return validate(updateTodoSchema, body, TODO_FIELDS, "todos");
}

export function validateListTodos(
  searchParams: URLSearchParams,
): ListTodosInput {
  const raw: Record<string, string | undefined> = {
    status: searchParams.get("status") ?? undefined,
    q: searchParams.get("q") ?? undefined,
    sort: searchParams.get("sort") ?? undefined,
  };

  return validate(listTodosSchema, raw, ["status", "q", "sort"], "todos");
}

export function validateTodoId(value: unknown): string {
  const result = uuidSchema.safeParse(value);

  if (!result.success) {
    throw notFound("Todo not found", "todos");
  }

  return result.data;
}
