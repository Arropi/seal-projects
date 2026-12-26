import 'dotenv/config';
import { and, eq } from 'drizzle-orm';
import { db } from './config';
import {
  neonAuthUsers,
  projectMembers,
  projects,
  task,
  taskAssignees,
  taskLog,
} from './schema';

const SEED_PASSWORD = process.env.SEED_DEFAULT_PASSWORD ?? 'Password123!';
const AUTH_ORIGIN = process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000';

type SeedUserInput = {
  key: 'admin' | 'user1' | 'user2';
  name: string;
  email: string;
  role: 'admin' | 'user';
};

const SEED_USERS: SeedUserInput[] = [
  {
    key: 'admin',
    name: 'Admin Seal',
    email: 'admin@sealproject.dev',
    role: 'admin',
  },
  {
    key: 'user1',
    name: 'User Satu',
    email: 'user1@sealproject.dev',
    role: 'user',
  },
  {
    key: 'user2',
    name: 'User Dua',
    email: 'user2@sealproject.dev',
    role: 'user',
  },
];

async function ensureNeonAuthUser(input: SeedUserInput): Promise<string> {
  const existing = await db
    .select({ id: neonAuthUsers.id })
    .from(neonAuthUsers)
    .where(eq(neonAuthUsers.email, input.email))
    .limit(1);

  let userId: string | undefined = existing[0]?.id;

  if (!userId) {
    const baseUrl = process.env.NEON_AUTH_BASE_URL;
    if (!baseUrl) {
      throw new Error('NEON_AUTH_BASE_URL is not set in environment variables.');
    }

    const signUpUrl = `${baseUrl.replace(/\/$/, '')}/sign-up/email`;
    const response = await fetch(signUpUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: AUTH_ORIGIN,
      },
      body: JSON.stringify({
        name: input.name,
        email: input.email,
        password: SEED_PASSWORD,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text().catch(() => '');
      throw new Error(
        `Failed to create Neon Auth user "${input.email}" (${response.status}): ${errorText}`,
      );
    }

    const payload = (await response.json()) as { user?: { id?: string } };
    userId = payload.user?.id;

    if (!userId) {
      const created = await db
        .select({ id: neonAuthUsers.id })
        .from(neonAuthUsers)
        .where(eq(neonAuthUsers.email, input.email))
        .limit(1);
      userId = created[0]?.id;
    }

    if (!userId) {
      throw new Error(`Created user "${input.email}" but could not resolve its UUID.`);
    }

    console.log(`+ Created Neon Auth user: ${input.email} (${input.role})`);
  } else {
    console.log(`= Reusing existing user: ${input.email} (${input.role})`);
  }

  // Ensure role & emailVerified are synced in neon_auth.user
  await db
    .update(neonAuthUsers)
    .set({
      role: input.role,
      emailVerified: true,
    })
    .where(eq(neonAuthUsers.id, userId));

  return userId;
}

async function ensureProject(input: {
  name: string;
  slug: string;
  createdBy: string;
}): Promise<number> {
  const existing = await db
    .select({ id: projects.id })
    .from(projects)
    .where(eq(projects.slug, input.slug))
    .limit(1);

  if (existing[0]) {
    console.log(`= Reusing existing project: ${input.name} (${input.slug})`);
    return existing[0].id;
  }

  const [created] = await db
    .insert(projects)
    .values({
      name: input.name,
      slug: input.slug,
      createdBy: input.createdBy,
      updatedBy: input.createdBy,
    })
    .returning({ id: projects.id });

  console.log(`+ Created project: ${input.name} (${input.slug})`);
  return created.id;
}

async function ensureProjectMember(input: {
  projectId: number;
  userId: string;
}): Promise<number> {
  const existing = await db
    .select({ id: projectMembers.id })
    .from(projectMembers)
    .where(
      and(
        eq(projectMembers.projectId, input.projectId),
        eq(projectMembers.userId, input.userId),
      ),
    )
    .limit(1);

  if (existing[0]) {
    return existing[0].id;
  }

  const [created] = await db
    .insert(projectMembers)
    .values({
      projectId: input.projectId,
      userId: input.userId,
    })
    .returning({ id: projectMembers.id });

  return created.id;
}

async function ensureTaskWithLog(input: {
  projectId: number;
  title: string;
  description: string;
  priority: 'Low' | 'Medium' | 'High';
  status: 'To Do' | 'In Progress' | 'Done';
  dueDate: string;
  assigneeIds: string[];
  changedBy: string;
}) {
  const existing = await db
    .select({ id: task.id })
    .from(task)
    .where(and(eq(task.projectId, input.projectId), eq(task.title, input.title)))
    .limit(1);

  let taskId: number;

  if (existing[0]) {
    taskId = existing[0].id;
    console.log(`= Reusing existing task: ${input.title}`);
  } else {
    const [createdTask] = await db
      .insert(task)
      .values({
        projectId: input.projectId,
        title: input.title,
        description: input.description,
        priority: input.priority,
        status: input.status,
        dueDate: input.dueDate,
      })
      .returning({ id: task.id });

    taskId = createdTask.id;

    await db.insert(taskLog).values({
      taskId,
      status: input.status,
      changedBy: input.changedBy,
    });

    console.log(`+ Created task: ${input.title} [${input.priority} / ${input.status}]`);
  }

  if (input.assigneeIds.length > 0) {
    await db
      .insert(taskAssignees)
      .values(
        input.assigneeIds.map((userId) => ({
          taskId,
          userId,
        })),
      )
      .onConflictDoNothing();
  }

  return taskId;
}

async function seed() {
  console.log('Starting seeder\n');

  const userIds: Record<SeedUserInput['key'], string> = {
    admin: '',
    user1: '',
    user2: '',
  };

  for (const userInput of SEED_USERS) {
    userIds[userInput.key] = await ensureNeonAuthUser(userInput);
  }

  const adminProjectId = await ensureProject({
    name: 'Seal Core Platform',
    slug: 'seal-core-platform',
    createdBy: userIds.admin,
  });

  const user1ProjectId = await ensureProject({
    name: 'Client Portal Redesign',
    slug: 'client-portal-redesign',
    createdBy: userIds.user1,
  });

  const user2ProjectId = await ensureProject({
    name: 'Mobile App MVP',
    slug: 'mobile-app-mvp',
    createdBy: userIds.user2,
  });

  await ensureProjectMember({
    projectId: adminProjectId,
    userId: userIds.user1,
  });

  await ensureTaskWithLog({
    projectId: adminProjectId,
    title: 'Setup role-based access control',
    description: 'Configure admin and user permission guards across dashboard routes.',
    priority: 'High',
    status: 'In Progress',
    dueDate: '2027-01-10',
    assigneeIds: [userIds.admin, userIds.user1],
    changedBy: userIds.admin,
  });
  await ensureTaskWithLog({
    projectId: adminProjectId,
    title: 'Review API audit logging',
    description: 'Verify activity log persistence for project and task updates.',
    priority: 'Medium',
    status: 'To Do',
    dueDate: '2027-01-15',
    assigneeIds: [userIds.user1],
    changedBy: userIds.admin,
  });

  await ensureTaskWithLog({
    projectId: user1ProjectId,
    title: 'Build dashboard sidebar navigation',
    description: 'Implement responsive sidebar layout for desktop and mobile views.',
    priority: 'High',
    status: 'Done',
    dueDate: '2027-01-05',
    assigneeIds: [userIds.user1],
    changedBy: userIds.user1,
  });
  await ensureTaskWithLog({
    projectId: user1ProjectId,
    title: 'Add task priority filter',
    description: 'Allow filtering board items by Low, Medium, and High priority.',
    priority: 'Low',
    status: 'To Do',
    dueDate: '2027-01-20',
    assigneeIds: [userIds.user1],
    changedBy: userIds.user1,
  });

  await ensureTaskWithLog({
    projectId: user2ProjectId,
    title: 'Design onboarding flow screens',
    description: 'Create wireframes and flow states for first-time mobile sign-in.',
    priority: 'Medium',
    status: 'In Progress',
    dueDate: '2027-01-12',
    assigneeIds: [userIds.user2],
    changedBy: userIds.user2,
  });
  await ensureTaskWithLog({
    projectId: user2ProjectId,
    title: 'Integrate push notification token sync',
    description: 'Store device notification tokens after user authentication.',
    priority: 'High',
    status: 'To Do',
    dueDate: '2027-01-25',
    assigneeIds: [userIds.user2],
    changedBy: userIds.user2,
  });

  console.log('\nSeed completed successfully!');
}

seed()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error('\nSeed failed:', error);
    process.exit(1);
  });
