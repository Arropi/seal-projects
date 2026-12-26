import crypto from "node:crypto";
import { and, desc, eq, inArray, or } from "drizzle-orm";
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
  projects,
  task,
  taskAssignees,
  taskLog,
} from "@/lib/drizzle/schema";

export const createProjectSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Project name must be at least 2 characters")
    .max(100, "Project name must be at most 100 characters"),
});

export const updateProjectSchema = createProjectSchema;

export const addMemberSchema = z.object({
  email: z.email("Please enter a valid email address"),
});

export type ProjectSummary = {
  id: number;
  name: string;
  slug: string;
  createdBy: string;
  ownerName: string;
  ownerEmail: string;
  createdAt: string;
  updatedAt: string;
  memberCount: number;
  taskCount: number;
  doneTaskCount: number;
  canManage: boolean;
  isOwner: boolean;
};

export type ProjectPerson = {
  id: string;
  name: string;
  email: string;
  image: string | null;
  isOwner: boolean;
};

export type TaskLogItem = {
  id: number;
  status: "To Do" | "In Progress" | "Done";
  changedByName: string | null;
  createdAt: string;
};

export type TaskItem = {
  id: number;
  projectId: number;
  title: string;
  description: string | null;
  priority: "Low" | "Medium" | "High";
  status: "To Do" | "In Progress" | "Done";
  dueDate: string | null;
  attachments: string | null;
  createdAt: string;
  updatedAt: string;
  assignees: {
    id: string;
    name: string;
    email: string;
    image: string | null;
  }[];
  logs: TaskLogItem[];
};

export function slugifyProjectName(name: string): string {
  const base = name
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);

  return base || `project-${crypto.randomBytes(3).toString("hex")}`;
}

async function generateUniqueSlug(name: string, excludeProjectId?: number) {
  const base = slugifyProjectName(name);

  for (let attempt = 0; attempt < 5; attempt++) {
    const candidate =
      attempt === 0
        ? base
        : `${base}-${crypto.randomBytes(2).toString("hex")}`;

    const [existing] = await db
      .select({ id: projects.id })
      .from(projects)
      .where(eq(projects.slug, candidate))
      .limit(1);

    if (!existing || existing.id === excludeProjectId) {
      return candidate;
    }
  }

  return `${base}-${crypto.randomUUID().slice(0, 6)}`;
}

export async function listProjectsForUser(
  user: CurrentUser,
): Promise<ProjectSummary[]> {
  let visibleProjects: {
    id: number;
    name: string;
    slug: string;
    createdBy: string;
    createdAt: Date;
    updatedAt: Date;
    ownerName: string;
    ownerEmail: string;
  }[];

  if (user.isAdmin) {
    visibleProjects = await db
      .select({
        id: projects.id,
        name: projects.name,
        slug: projects.slug,
        createdBy: projects.createdBy,
        createdAt: projects.createdAt,
        updatedAt: projects.updatedAt,
        ownerName: neonAuthUsers.name,
        ownerEmail: neonAuthUsers.email,
      })
      .from(projects)
      .innerJoin(neonAuthUsers, eq(projects.createdBy, neonAuthUsers.id))
      .orderBy(desc(projects.updatedAt));
  } else {
    const memberRows = await db
      .select({ projectId: projectMembers.projectId })
      .from(projectMembers)
      .where(eq(projectMembers.userId, user.id));

    const memberProjectIds = memberRows.map((m) => m.projectId);
    const whereClause =
      memberProjectIds.length > 0
        ? or(
            eq(projects.createdBy, user.id),
            inArray(projects.id, memberProjectIds),
          )
        : eq(projects.createdBy, user.id);

    visibleProjects = await db
      .select({
        id: projects.id,
        name: projects.name,
        slug: projects.slug,
        createdBy: projects.createdBy,
        createdAt: projects.createdAt,
        updatedAt: projects.updatedAt,
        ownerName: neonAuthUsers.name,
        ownerEmail: neonAuthUsers.email,
      })
      .from(projects)
      .innerJoin(neonAuthUsers, eq(projects.createdBy, neonAuthUsers.id))
      .where(whereClause)
      .orderBy(desc(projects.updatedAt));
  }

  if (visibleProjects.length === 0) return [];

  const projectIds = visibleProjects.map((p) => p.id);

  const [memberRows, taskRows] = await Promise.all([
    db
      .select({ projectId: projectMembers.projectId })
      .from(projectMembers)
      .where(inArray(projectMembers.projectId, projectIds)),
    db
      .select({ projectId: task.projectId, status: task.status })
      .from(task)
      .where(inArray(task.projectId, projectIds)),
  ]);

  const memberCounts = new Map<number, number>();
  for (const row of memberRows) {
    memberCounts.set(row.projectId, (memberCounts.get(row.projectId) ?? 0) + 1);
  }

  const taskStats = new Map<number, { total: number; done: number }>();
  for (const row of taskRows) {
    const current = taskStats.get(row.projectId) ?? { total: 0, done: 0 };
    current.total += 1;
    if (row.status === "Done") current.done += 1;
    taskStats.set(row.projectId, current);
  }

  return visibleProjects.map((p) => {
    const stats = taskStats.get(p.id) ?? { total: 0, done: 0 };
    const isOwner = p.createdBy === user.id;
    return {
      id: p.id,
      name: p.name,
      slug: p.slug,
      createdBy: p.createdBy,
      ownerName: p.ownerName,
      ownerEmail: p.ownerEmail,
      createdAt: p.createdAt.toISOString(),
      updatedAt: p.updatedAt.toISOString(),
      // +1 counts the project owner alongside invited members
      memberCount: (memberCounts.get(p.id) ?? 0) + 1,
      taskCount: stats.total,
      doneTaskCount: stats.done,
      isOwner,
      canManage: user.isAdmin || isOwner,
    };
  });
}

export async function getProjectDetailBySlug(slug: string, user: CurrentUser) {
  const { project, canManageProject, isOwner } = await requireProjectAccess(
    { slug },
    user,
  );

  const [ownerRows, memberRows, taskRows] = await Promise.all([
    db
      .select({
        id: neonAuthUsers.id,
        name: neonAuthUsers.name,
        email: neonAuthUsers.email,
        image: neonAuthUsers.image,
      })
      .from(neonAuthUsers)
      .where(eq(neonAuthUsers.id, project.createdBy))
      .limit(1),
    db
      .select({
        id: neonAuthUsers.id,
        name: neonAuthUsers.name,
        email: neonAuthUsers.email,
        image: neonAuthUsers.image,
      })
      .from(projectMembers)
      .innerJoin(neonAuthUsers, eq(projectMembers.userId, neonAuthUsers.id))
      .where(eq(projectMembers.projectId, project.id)),
    db
      .select()
      .from(task)
      .where(eq(task.projectId, project.id))
      .orderBy(desc(task.createdAt)),
  ]);

  const owner = ownerRows[0];
  const people: ProjectPerson[] = [];
  if (owner) {
    people.push({ ...owner, isOwner: true });
  }
  for (const m of memberRows) {
    if (m.id !== owner?.id) {
      people.push({ ...m, isOwner: false });
    }
  }

  const taskIds = taskRows.map((t) => t.id);
  const [assigneeRows, logRows] =
    taskIds.length > 0
      ? await Promise.all([
          db
            .select({
              taskId: taskAssignees.taskId,
              id: neonAuthUsers.id,
              name: neonAuthUsers.name,
              email: neonAuthUsers.email,
              image: neonAuthUsers.image,
            })
            .from(taskAssignees)
            .innerJoin(neonAuthUsers, eq(taskAssignees.userId, neonAuthUsers.id))
            .where(inArray(taskAssignees.taskId, taskIds)),
          db
            .select({
              id: taskLog.id,
              taskId: taskLog.taskId,
              status: taskLog.status,
              createdAt: taskLog.createdAt,
              changedByName: neonAuthUsers.name,
            })
            .from(taskLog)
            .leftJoin(neonAuthUsers, eq(taskLog.changedBy, neonAuthUsers.id))
            .where(inArray(taskLog.taskId, taskIds))
            .orderBy(desc(taskLog.createdAt)),
        ])
      : [[], []];

  const assigneesByTask = new Map<number, TaskItem["assignees"]>();
  for (const row of assigneeRows) {
    const list = assigneesByTask.get(row.taskId) ?? [];
    list.push({
      id: row.id,
      name: row.name,
      email: row.email,
      image: row.image,
    });
    assigneesByTask.set(row.taskId, list);
  }

  const logsByTask = new Map<number, TaskLogItem[]>();
  for (const row of logRows) {
    const list = logsByTask.get(row.taskId) ?? [];
    list.push({
      id: row.id,
      status: row.status,
      changedByName: row.changedByName,
      createdAt: row.createdAt.toISOString(),
    });
    logsByTask.set(row.taskId, list);
  }

  const tasks: TaskItem[] = taskRows.map((t) => ({
    id: t.id,
    projectId: t.projectId,
    title: t.title,
    description: t.description,
    priority: t.priority,
    status: t.status,
    dueDate: t.dueDate,
    attachments: t.attachments,
    createdAt: t.createdAt.toISOString(),
    updatedAt: t.updatedAt.toISOString(),
    assignees: assigneesByTask.get(t.id) ?? [],
    logs: logsByTask.get(t.id) ?? [],
  }));

  return {
    project: {
      id: project.id,
      name: project.name,
      slug: project.slug,
      createdBy: project.createdBy,
      createdAt: project.createdAt.toISOString(),
      updatedAt: project.updatedAt.toISOString(),
    },
    isOwner,
    canManageProject,
    people,
    tasks,
  };
}

export async function createProject(input: unknown, user: CurrentUser) {
  const parsed = createProjectSchema.safeParse(input);
  if (!parsed.success) {
    throw new HttpError(
      400,
      "Validation failed",
      z.flattenError(parsed.error).fieldErrors,
    );
  }

  const slug = await generateUniqueSlug(parsed.data.name);

  const [created] = await db
    .insert(projects)
    .values({
      name: parsed.data.name,
      slug,
      createdBy: user.id,
      updatedBy: user.id,
    })
    .returning();

  return created;
}

export async function updateProject(
  slug: string,
  input: unknown,
  user: CurrentUser,
) {
  const { project } = await requireProjectAccess({ slug }, user, {
    requireOwner: true,
  });

  const parsed = updateProjectSchema.safeParse(input);
  if (!parsed.success) {
    throw new HttpError(
      400,
      "Validation failed",
      z.flattenError(parsed.error).fieldErrors,
    );
  }

  const nextSlug =
    parsed.data.name === project.name
      ? project.slug
      : await generateUniqueSlug(parsed.data.name, project.id);

  const [updated] = await db
    .update(projects)
    .set({
      name: parsed.data.name,
      slug: nextSlug,
      updatedBy: user.id,
    })
    .where(eq(projects.id, project.id))
    .returning();

  return updated;
}

export async function deleteProject(slug: string, user: CurrentUser) {
  const { project } = await requireProjectAccess({ slug }, user, {
    requireOwner: true,
  });

  await db.delete(projects).where(eq(projects.id, project.id));
  return { id: project.id, slug: project.slug };
}

export async function listProjectMembers(slug: string, user: CurrentUser) {
  const detail = await getProjectDetailBySlug(slug, user);
  return detail.people;
}

export async function addProjectMemberByEmail(
  slug: string,
  input: unknown,
  user: CurrentUser,
) {
  const { project } = await requireProjectAccess({ slug }, user, {
    requireOwner: true,
  });

  const parsed = addMemberSchema.safeParse(input);
  if (!parsed.success) {
    throw new HttpError(
      400,
      "Validation failed",
      z.flattenError(parsed.error).fieldErrors,
    );
  }

  const email = parsed.data.email.trim().toLowerCase();
  const [targetUser] = await db
    .select({
      id: neonAuthUsers.id,
      name: neonAuthUsers.name,
      email: neonAuthUsers.email,
      image: neonAuthUsers.image,
    })
    .from(neonAuthUsers)
    .where(eq(neonAuthUsers.email, email))
    .limit(1);

  if (!targetUser) {
    throw new HttpError(404, `No user found with email "${email}"`);
  }

  if (targetUser.id === project.createdBy) {
    throw new HttpError(409, "This user is already the project owner");
  }

  const [existing] = await db
    .select({ id: projectMembers.id })
    .from(projectMembers)
    .where(
      and(
        eq(projectMembers.projectId, project.id),
        eq(projectMembers.userId, targetUser.id),
      ),
    )
    .limit(1);

  if (existing) {
    throw new HttpError(409, "User is already a member of this project");
  }

  await db.insert(projectMembers).values({
    projectId: project.id,
    userId: targetUser.id,
  });

  return { ...targetUser, isOwner: false };
}

export async function removeProjectMember(
  slug: string,
  memberUserId: string,
  user: CurrentUser,
) {
  const { project } = await requireProjectAccess({ slug }, user, {
    requireOwner: true,
  });

  if (memberUserId === project.createdBy) {
    throw new HttpError(400, "Cannot remove the project owner");
  }

  const projectTasks = await db
    .select({ id: task.id })
    .from(task)
    .where(eq(task.projectId, project.id));

  const taskIds = projectTasks.map((t) => t.id);

  await Promise.all([
    db
      .delete(projectMembers)
      .where(
        and(
          eq(projectMembers.projectId, project.id),
          eq(projectMembers.userId, memberUserId),
        ),
      ),
    taskIds.length > 0
      ? db
          .delete(taskAssignees)
          .where(
            and(
              inArray(taskAssignees.taskId, taskIds),
              eq(taskAssignees.userId, memberUserId),
            ),
          )
      : Promise.resolve(),
  ]);

  return { removedUserId: memberUserId };
}
