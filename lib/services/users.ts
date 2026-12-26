import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import { HttpError, type CurrentUser } from "@/lib/auth/rbac";
import { db } from "@/lib/drizzle/config";
import { neonAuthUsers, projectMembers, projects } from "@/lib/drizzle/schema";

export const updateUserRoleSchema = z.object({
  role: z.enum(["admin", "user"]),
});

export type AdminUserItem = {
  id: string;
  name: string;
  email: string;
  role: "admin" | "user";
  emailVerified: boolean;
  image: string | null;
  createdAt: string;
  ownedProjectCount: number;
  memberProjectCount: number;
};

export async function listAllUsers(admin: CurrentUser): Promise<AdminUserItem[]> {
  if (!admin.isAdmin) {
    throw new HttpError(403, "Forbidden: Admin access required");
  }

  const [users, ownedRows, memberRows] = await Promise.all([
    db
      .select({
        id: neonAuthUsers.id,
        name: neonAuthUsers.name,
        email: neonAuthUsers.email,
        role: neonAuthUsers.role,
        emailVerified: neonAuthUsers.emailVerified,
        image: neonAuthUsers.image,
        createdAt: neonAuthUsers.createdAt,
      })
      .from(neonAuthUsers)
      .orderBy(desc(neonAuthUsers.createdAt)),
    db.select({ createdBy: projects.createdBy }).from(projects),
    db.select({ userId: projectMembers.userId }).from(projectMembers),
  ]);

  const ownedCounts = new Map<string, number>();
  for (const r of ownedRows) {
    ownedCounts.set(r.createdBy, (ownedCounts.get(r.createdBy) ?? 0) + 1);
  }

  const memberCounts = new Map<string, number>();
  for (const r of memberRows) {
    memberCounts.set(r.userId, (memberCounts.get(r.userId) ?? 0) + 1);
  }

  return users.map((u) => ({
    id: u.id,
    name: u.name,
    email: u.email,
    role: u.role === "admin" ? "admin" : "user",
    emailVerified: u.emailVerified,
    image: u.image,
    createdAt: u.createdAt.toISOString(),
    ownedProjectCount: ownedCounts.get(u.id) ?? 0,
    memberProjectCount: memberCounts.get(u.id) ?? 0,
  }));
}

export async function updateUserRole(
  targetUserId: string,
  input: unknown,
  admin: CurrentUser,
) {
  if (!admin.isAdmin) {
    throw new HttpError(403, "Forbidden: Admin access required");
  }
  if (targetUserId === admin.id) {
    throw new HttpError(400, "You cannot change your own role");
  }

  const parsed = updateUserRoleSchema.safeParse(input);
  if (!parsed.success) {
    throw new HttpError(
      400,
      "Validation failed",
      z.flattenError(parsed.error).fieldErrors,
    );
  }

  const [updated] = await db
    .update(neonAuthUsers)
    .set({ role: parsed.data.role })
    .where(eq(neonAuthUsers.id, targetUserId))
    .returning({
      id: neonAuthUsers.id,
      name: neonAuthUsers.name,
      email: neonAuthUsers.email,
      role: neonAuthUsers.role,
    });

  if (!updated) throw new HttpError(404, "User not found");
  return updated;
}

export async function deleteUser(targetUserId: string, admin: CurrentUser) {
  if (!admin.isAdmin) {
    throw new HttpError(403, "Forbidden: Admin access required");
  }
  if (targetUserId === admin.id) {
    throw new HttpError(400, "You cannot delete your own account");
  }

  const [deleted] = await db
    .delete(neonAuthUsers)
    .where(eq(neonAuthUsers.id, targetUserId))
    .returning({ id: neonAuthUsers.id, email: neonAuthUsers.email });

  if (!deleted) throw new HttpError(404, "User not found");
  return deleted;
}
