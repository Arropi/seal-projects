import { desc, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import {
  HttpError,
  requireProjectAccess,
  type CurrentUser,
} from "@/lib/auth/rbac";
import { db } from "@/lib/drizzle/config";
import {
  neonAuthUsers,
  projectMembers,
  task,
  taskAssignees,
  taskLog,
} from "@/lib/drizzle/schema";
import { getProjectDetailBySlug, type TaskItem } from "@/lib/services/projects";

export const TASK_PRIORITIES = ["Low", "Medium", "High"] as const;
export const TASK_STATUSES = ["To Do", "In Progress", "Done"] as const;

export const taskPrioritySchema = z.enum(TASK_PRIORITIES);
export const taskStatusSchema = z.enum(TASK_STATUSES);

const dueDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Due date must be YYYY-MM-DD")
  .nullable()
  .optional();

export const createTaskSchema = z.object({
  title: z
    .string()
    .trim()
    .min(2, "Task title must be at least 2 characters")
    .max(200, "Task title must be at most 200 characters"),
  description: z.string().trim().max(2000).nullable().optional(),
  priority: taskPrioritySchema.default("Medium"),
  status: taskStatusSchema.default("To Do"),
  dueDate: dueDateSchema,
  attachments: z.string().trim().max(500).nullable().optional(),
  assigneeIds: z.array(z.uuid("Invalid assignee user ID")).default([]),
});

export const updateTaskSchema = z.object({
  title: z
    .string()
    .trim()
    .min(2, "Task title must be at least 2 characters")
    .max(200, "Task title must be at most 200 characters")
    .optional(),
  description: z.string().trim().max(2000).nullable().optional(),
  priority: taskPrioritySchema.optional(),
  status: taskStatusSchema.optional(),
  dueDate: dueDateSchema,
  attachments: z.string().trim().max(500).nullable().optional(),
  assigneeIds: z.array(z.uuid("Invalid assignee user ID")).optional(),
});

async function assertValidProjectAssignees(
  projectId: number,
  ownerId: string,
  assigneeIds: string[],
) {
  if (assigneeIds.length === 0) return;

  const uniqueIds = [...new Set(assigneeIds)];
  const members = await db
    .select({ userId: projectMembers.userId })
    .from(projectMembers)
    .where(eq(projectMembers.projectId, projectId));

  const allowed = new Set<string>([ownerId, ...members.map((m) => m.userId)]);
  for (const id of uniqueIds) {
    if (!allowed.has(id)) {
      throw new HttpError(
        400,
        "Every assignee must be the project owner or a project member",
      );
    }
  }
}

export async function listProjectTasks(
  slug: string,
  user: CurrentUser,
  filters: { q?: string; status?: string; assignee?: string } = {},
): Promise<TaskItem[]> {
  const detail = await getProjectDetailBySlug(slug, user);
  const query = filters.q?.trim().toLowerCase() ?? "";

  return detail.tasks.filter((item) => {
    if (query) {
      const hay = `${item.title} ${item.description ?? ""}`.toLowerCase();
      if (!hay.includes(query)) return false;
    }
    if (filters.status && filters.status !== "all" && item.status !== filters.status) {
      return false;
    }
    if (filters.assignee && filters.assignee !== "all") {
      if (filters.assignee === "unassigned") {
        if (item.assignees.length > 0) return false;
      } else if (!item.assignees.some((a) => a.id === filters.assignee)) {
        return false;
      }
    }
    return true;
  });
}

export async function getTaskDetail(taskId: number, user: CurrentUser) {
  const [found] = await db
    .select()
    .from(task)
    .where(eq(task.id, taskId))
    .limit(1);

  if (!found) throw new HttpError(404, "Task not found");

  const { project } = await requireProjectAccess({ id: found.projectId }, user);

  const [assignees, logs] = await Promise.all([
    db
      .select({
        id: neonAuthUsers.id,
        name: neonAuthUsers.name,
        email: neonAuthUsers.email,
        image: neonAuthUsers.image,
      })
      .from(taskAssignees)
      .innerJoin(neonAuthUsers, eq(taskAssignees.userId, neonAuthUsers.id))
      .where(eq(taskAssignees.taskId, found.id)),
    db
      .select({
        id: taskLog.id,
        status: taskLog.status,
        createdAt: taskLog.createdAt,
        changedByName: neonAuthUsers.name,
      })
      .from(taskLog)
      .leftJoin(neonAuthUsers, eq(taskLog.changedBy, neonAuthUsers.id))
      .where(eq(taskLog.taskId, found.id))
      .orderBy(desc(taskLog.createdAt)),
  ]);

  return {
    projectSlug: project.slug,
    task: {
      id: found.id,
      projectId: found.projectId,
      title: found.title,
      description: found.description,
      priority: found.priority,
      status: found.status,
      dueDate: found.dueDate,
      attachments: found.attachments,
      createdAt: found.createdAt.toISOString(),
      updatedAt: found.updatedAt.toISOString(),
      assignees,
      logs: logs.map((l) => ({
        id: l.id,
        status: l.status,
        changedByName: l.changedByName,
        createdAt: l.createdAt.toISOString(),
      })),
    } satisfies TaskItem,
  };
}

export async function createTask(
  slug: string,
  input: unknown,
  user: CurrentUser,
) {
  const { project } = await requireProjectAccess({ slug }, user);

  const parsed = createTaskSchema.safeParse(input);
  if (!parsed.success) {
    throw new HttpError(
      400,
      "Validation failed",
      z.flattenError(parsed.error).fieldErrors,
    );
  }

  const uniqueAssignees = [...new Set(parsed.data.assigneeIds)];
  await assertValidProjectAssignees(project.id, project.createdBy, uniqueAssignees);

  const [created] = await db
    .insert(task)
    .values({
      projectId: project.id,
      title: parsed.data.title,
      description: parsed.data.description || null,
      priority: parsed.data.priority,
      status: parsed.data.status,
      dueDate: parsed.data.dueDate || null,
      attachments: parsed.data.attachments || null,
    })
    .returning();

  await Promise.all([
    uniqueAssignees.length > 0
      ? db
          .insert(taskAssignees)
          .values(uniqueAssignees.map((userId) => ({ taskId: created.id, userId })))
          .onConflictDoNothing()
      : Promise.resolve(),
    db.insert(taskLog).values({
      taskId: created.id,
      status: created.status,
      changedBy: user.id,
    }),
  ]);

  return { task: created, projectSlug: project.slug };
}

export async function updateTask(
  taskId: number,
  input: unknown,
  user: CurrentUser,
) {
  const [existing] = await db
    .select()
    .from(task)
    .where(eq(task.id, taskId))
    .limit(1);

  if (!existing) throw new HttpError(404, "Task not found");

  const { project } = await requireProjectAccess({ id: existing.projectId }, user);

  const parsed = updateTaskSchema.safeParse(input);
  if (!parsed.success) {
    throw new HttpError(
      400,
      "Validation failed",
      z.flattenError(parsed.error).fieldErrors,
    );
  }

  const data = parsed.data;
  if (data.assigneeIds) {
    await assertValidProjectAssignees(
      project.id,
      project.createdBy,
      data.assigneeIds,
    );
  }

  const updatePayload: Partial<typeof task.$inferInsert> = {};
  if (data.title !== undefined) updatePayload.title = data.title;
  if (data.description !== undefined)
    updatePayload.description = data.description || null;
  if (data.priority !== undefined) updatePayload.priority = data.priority;
  if (data.status !== undefined) updatePayload.status = data.status;
  if (data.dueDate !== undefined) updatePayload.dueDate = data.dueDate || null;
  if (data.attachments !== undefined)
    updatePayload.attachments = data.attachments || null;

  const [updated] =
    Object.keys(updatePayload).length > 0
      ? await db
          .update(task)
          .set(updatePayload)
          .where(eq(task.id, taskId))
          .returning()
      : [existing];

  const sideEffects: Promise<unknown>[] = [];

  if (data.assigneeIds !== undefined) {
    const uniqueAssignees = [...new Set(data.assigneeIds)];
    sideEffects.push(
      (async () => {
        await db.delete(taskAssignees).where(eq(taskAssignees.taskId, taskId));
        if (uniqueAssignees.length > 0) {
          await db
            .insert(taskAssignees)
            .values(uniqueAssignees.map((userId) => ({ taskId, userId })))
            .onConflictDoNothing();
        }
      })(),
    );
  }

  if (data.status !== undefined && data.status !== existing.status) {
    sideEffects.push(
      db.insert(taskLog).values({
        taskId,
        status: data.status,
        changedBy: user.id,
      }),
    );
  }

  await Promise.all(sideEffects);
  return { task: updated, projectSlug: project.slug };
}

export async function deleteTask(taskId: number, user: CurrentUser) {
  const [existing] = await db
    .select({ id: task.id, projectId: task.projectId })
    .from(task)
    .where(eq(task.id, taskId))
    .limit(1);

  if (!existing) throw new HttpError(404, "Task not found");

  const { project } = await requireProjectAccess({ id: existing.projectId }, user);
  await db.delete(task).where(eq(task.id, taskId));

  return { id: taskId, projectSlug: project.slug };
}

export async function getTaskForAttachmentDownload(
  taskId: number,
  user: CurrentUser,
) {
  const [found] = await db
    .select({
      id: task.id,
      projectId: task.projectId,
      attachments: task.attachments,
    })
    .from(task)
    .where(eq(task.id, taskId))
    .limit(1);

  if (!found) throw new HttpError(404, "Task not found");

  await requireProjectAccess({ id: found.projectId }, user);

  if (!found.attachments) {
    throw new HttpError(404, "This task has no attachment");
  }

  return found;
}

export async function getTasksByIds(taskIds: number[]) {
  if (taskIds.length === 0) return [];
  return db.select().from(task).where(inArray(task.id, taskIds));
}
