import { defineRelations } from 'drizzle-orm';
import {
  bigint,
  boolean,
  date,
  index,
  pgEnum,
  pgSchema,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';

// Enums
export const taskPriorityEnum = pgEnum('task_priority', ['Low', 'Medium', 'High']);
export const taskStatusEnum = pgEnum('task_status', ['To Do', 'In Progress', 'Done']);

// Managed by Neon Auth (schema: neon_auth) — read-only reference for FKs & joins
const neonAuth = pgSchema('neon_auth').existing();

export const neonAuthUsers = neonAuth.table('user', {
  id: uuid('id').primaryKey(),
  name: text('name').notNull(),
  email: text('email').notNull(),
  emailVerified: boolean('emailVerified').notNull(),
  image: text('image'),
  createdAt: timestamp('createdAt', { withTimezone: true }).notNull(),
  updatedAt: timestamp('updatedAt', { withTimezone: true }).notNull(),
  role: text('role'),
  banned: boolean('banned'),
  banReason: text('banReason'),
  banExpires: timestamp('banExpires', { withTimezone: true }),
});

// Application tables (schema: public)
export const projects = pgTable(
  'projects',
  {
    id: bigint('id', { mode: 'number' }).generatedAlwaysAsIdentity().primaryKey(),
    name: text('name').notNull(),
    slug: text('slug').notNull().unique(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
    createdBy: uuid('created_by')
      .notNull()
      .references(() => neonAuthUsers.id, { onDelete: 'cascade' }),
    updatedBy: uuid('updated_by').references(() => neonAuthUsers.id, {
      onDelete: 'set null',
    }),
  },
  (table) => [
    index('projects_created_by_idx').on(table.createdBy),
    index('projects_updated_by_idx').on(table.updatedBy),
  ],
);

export const projectMembers = pgTable(
  'project_members',
  {
    id: bigint('id', { mode: 'number' }).generatedAlwaysAsIdentity().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => neonAuthUsers.id, { onDelete: 'cascade' }),
    projectId: bigint('project_id', { mode: 'number' })
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('project_members_project_user_uidx').on(table.projectId, table.userId),
    index('project_members_user_id_idx').on(table.userId),
  ],
);

export const task = pgTable(
  'task',
  {
    id: bigint('id', { mode: 'number' }).generatedAlwaysAsIdentity().primaryKey(),
    title: text('title').notNull(),
    description: text('description'),
    priority: taskPriorityEnum('priority').default('Medium').notNull(),
    status: taskStatusEnum('status').default('To Do').notNull(),
    dueDate: date('due_date'),
    projectId: bigint('project_id', { mode: 'number' })
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    attachments: text('attachments'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [
    index('task_project_id_idx').on(table.projectId),
    index('task_project_status_idx').on(table.projectId, table.status),
  ],
);

export const taskAssignees = pgTable(
  'task_assignees',
  {
    taskId: bigint('task_id', { mode: 'number' })
      .notNull()
      .references(() => task.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => neonAuthUsers.id, { onDelete: 'cascade' }),
    assignedAt: timestamp('assigned_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.taskId, table.userId] }),
    index('task_assignees_user_id_idx').on(table.userId),
  ],
);

export const taskLog = pgTable(
  'task_log',
  {
    id: bigint('id', { mode: 'number' }).generatedAlwaysAsIdentity().primaryKey(),
    taskId: bigint('task_id', { mode: 'number' })
      .notNull()
      .references(() => task.id, { onDelete: 'cascade' }),
    status: taskStatusEnum('status').notNull(),
    changedBy: uuid('changed_by').references(() => neonAuthUsers.id, {
      onDelete: 'set null',
    }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('task_log_task_id_idx').on(table.taskId),
    index('task_log_changed_by_idx').on(table.changedBy),
  ],
);

export const relations = defineRelations(
  { neonAuthUsers, projects, projectMembers, task, taskAssignees, taskLog },
  (r) => ({
    neonAuthUsers: {
      createdProjects: r.many.projects({
        from: r.neonAuthUsers.id,
        to: r.projects.createdBy,
        alias: 'project_creator',
      }),
      updatedProjects: r.many.projects({
        from: r.neonAuthUsers.id,
        to: r.projects.updatedBy,
        alias: 'project_updater',
      }),
      memberships: r.many.projectMembers({
        from: r.neonAuthUsers.id,
        to: r.projectMembers.userId,
      }),
      assignedTasks: r.many.task({
        from: r.neonAuthUsers.id.through(r.taskAssignees.userId),
        to: r.task.id.through(r.taskAssignees.taskId),
      }),
      taskLogs: r.many.taskLog({
        from: r.neonAuthUsers.id,
        to: r.taskLog.changedBy,
      }),
    },
    projects: {
      creator: r.one.neonAuthUsers({
        from: r.projects.createdBy,
        to: r.neonAuthUsers.id,
        alias: 'project_creator',
        optional: false,
      }),
      updater: r.one.neonAuthUsers({
        from: r.projects.updatedBy,
        to: r.neonAuthUsers.id,
        alias: 'project_updater',
      }),
      members: r.many.projectMembers({
        from: r.projects.id,
        to: r.projectMembers.projectId,
      }),
      tasks: r.many.task({
        from: r.projects.id,
        to: r.task.projectId,
      }),
    },
    projectMembers: {
      user: r.one.neonAuthUsers({
        from: r.projectMembers.userId,
        to: r.neonAuthUsers.id,
        optional: false,
      }),
      project: r.one.projects({
        from: r.projectMembers.projectId,
        to: r.projects.id,
        optional: false,
      }),
    },
    task: {
      project: r.one.projects({
        from: r.task.projectId,
        to: r.projects.id,
        optional: false,
      }),
      assignees: r.many.neonAuthUsers({
        from: r.task.id.through(r.taskAssignees.taskId),
        to: r.neonAuthUsers.id.through(r.taskAssignees.userId),
      }),
      logs: r.many.taskLog({
        from: r.task.id,
        to: r.taskLog.taskId,
      }),
    },
    taskAssignees: {
      task: r.one.task({
        from: r.taskAssignees.taskId,
        to: r.task.id,
        optional: false,
      }),
      user: r.one.neonAuthUsers({
        from: r.taskAssignees.userId,
        to: r.neonAuthUsers.id,
        optional: false,
      }),
    },
    taskLog: {
      task: r.one.task({
        from: r.taskLog.taskId,
        to: r.task.id,
        optional: false,
      }),
      changedByUser: r.one.neonAuthUsers({
        from: r.taskLog.changedBy,
        to: r.neonAuthUsers.id,
      }),
    },
  }),
);
