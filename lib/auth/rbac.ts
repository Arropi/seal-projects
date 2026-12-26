import { cache } from "react";
import { and, eq } from "drizzle-orm";
import { auth } from "@/lib/auth/server";
import { db } from "@/lib/drizzle/config";
import { projectMembers, projects } from "@/lib/drizzle/schema";

export type CurrentUser = {
  id: string;
  name: string;
  email: string;
  image: string | null;
  role: "admin" | "user";
  isAdmin: boolean;
};

export class HttpError extends Error {
  status: number;
  fieldErrors?: Record<string, string[] | undefined>;

  constructor(
    status: number,
    message: string,
    fieldErrors?: Record<string, string[] | undefined>,
  ) {
    super(message);
    this.status = status;
    this.fieldErrors = fieldErrors;
  }
}

// shortcut: reads role from Neon Auth signed session_data cookie (no DB hit), so role changes wait up to sessionDataTtl to reflect; query neon_auth.user directly if instant revocation is required.
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const { data } = await auth.getSession();
  const sessionUser = data?.user as
    | {
        id: string;
        name: string;
        email: string;
        image?: string | null;
        role?: string | null;
      }
    | undefined;

  if (!sessionUser?.id) return null;

  const isAdmin = sessionUser.role === "admin";
  return {
    id: sessionUser.id,
    name: sessionUser.name,
    email: sessionUser.email,
    image: sessionUser.image ?? null,
    role: isAdmin ? "admin" : "user",
    isAdmin,
  };
});

export async function requireUser(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) throw new HttpError(401, "Unauthorized");
  return user;
}

export async function requireAdmin(): Promise<CurrentUser> {
  const user = await requireUser();
  if (!user.isAdmin) throw new HttpError(403, "Forbidden: Admin access required");
  return user;
}

export async function requireProjectAccess(
  identifier: { slug: string } | { id: number },
  user: CurrentUser,
  options: { requireOwner?: boolean } = {},
) {
  const whereClause =
    "slug" in identifier
      ? eq(projects.slug, identifier.slug)
      : eq(projects.id, identifier.id);

  const [project] = await db
    .select()
    .from(projects)
    .where(whereClause)
    .limit(1);

  if (!project) throw new HttpError(404, "Project not found");

  const isOwner = project.createdBy === user.id;
  let isMember = false;

  if (!user.isAdmin && !isOwner) {
    const [membership] = await db
      .select({ id: projectMembers.id })
      .from(projectMembers)
      .where(
        and(
          eq(projectMembers.projectId, project.id),
          eq(projectMembers.userId, user.id),
        ),
      )
      .limit(1);
    isMember = Boolean(membership);
  }

  const canAccess = user.isAdmin || isOwner || isMember;
  if (!canAccess) {
    throw new HttpError(
      403,
      "Forbidden: You do not have access to this project",
    );
  }

  const canManageProject = user.isAdmin || isOwner;
  if (options.requireOwner && !canManageProject) {
    throw new HttpError(
      403,
      "Forbidden: Only project owner or admin can perform this action",
    );
  }

  return {
    project,
    isOwner,
    isMember,
    canManageProject,
  };
}
