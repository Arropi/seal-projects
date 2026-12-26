"use server";

import { revalidatePath } from "next/cache";
import { HttpError, requireAdmin, requireUser } from "@/lib/auth/rbac";
import {
  addProjectMemberByEmail,
  createProject,
  deleteProject,
  removeProjectMember,
  updateProject,
  type ProjectPerson,
} from "@/lib/services/projects";
import { createTask, deleteTask, updateTask } from "@/lib/services/tasks";
import { deleteUser, updateUserRole } from "@/lib/services/users";

export type ActionResult<T = undefined> =
  | { ok: true; data?: T }
  | {
      ok: false;
      error: string;
      fieldErrors?: Record<string, string[] | undefined>;
    };

function toActionError(error: unknown): Extract<ActionResult, { ok: false }> {
  if (error instanceof HttpError) {
    return { ok: false, error: error.message, fieldErrors: error.fieldErrors };
  }
  console.error("[action] Unexpected error:", error);
  return { ok: false, error: "Something went wrong. Please try again." };
}

export async function createProjectAction(input: {
  name: string;
}): Promise<ActionResult<{ slug: string }>> {
  try {
    const user = await requireUser();
    const created = await createProject(input, user);
    revalidatePath("/dashboard");
    return { ok: true, data: { slug: created.slug } };
  } catch (error) {
    return toActionError(error);
  }
}

export async function updateProjectAction(
  slug: string,
  input: { name: string },
): Promise<ActionResult<{ slug: string }>> {
  try {
    const user = await requireUser();
    const updated = await updateProject(slug, input, user);
    revalidatePath("/dashboard");
    revalidatePath(`/dashboard/${slug}`);
    if (updated.slug !== slug) revalidatePath(`/dashboard/${updated.slug}`);
    return { ok: true, data: { slug: updated.slug } };
  } catch (error) {
    return toActionError(error);
  }
}

export async function deleteProjectAction(
  slug: string,
): Promise<ActionResult> {
  try {
    const user = await requireUser();
    await deleteProject(slug, user);
    revalidatePath("/dashboard");
    return { ok: true };
  } catch (error) {
    return toActionError(error);
  }
}

export type MembersActionState = {
  members: ProjectPerson[];
  error: string | null;
};

export async function manageProjectMemberAction(
  prevState: MembersActionState,
  formData: FormData,
): Promise<MembersActionState> {
  const slug = String(formData.get("projectSlug") ?? "");
  const intent = formData.get("intent");

  try {
    const user = await requireUser();

    if (intent === "remove") {
      const userId = String(formData.get("userId") ?? "");
      await removeProjectMember(slug, userId, user);
      revalidatePath(`/dashboard/${slug}`);
      revalidatePath("/dashboard");
      return {
        members: prevState.members.filter((m) => m.id !== userId),
        error: null,
      };
    }

    const email = String(formData.get("email") ?? "");
    const added = await addProjectMemberByEmail(slug, { email }, user);
    revalidatePath(`/dashboard/${slug}`);
    revalidatePath("/dashboard");
    return {
      members: [...prevState.members, added],
      error: null,
    };
  } catch (error) {
    const err = toActionError(error);
    return {
      members: prevState.members,
      error: err.fieldErrors?.email?.[0] ?? err.error,
    };
  }
}

export async function createTaskAction(
  slug: string,
  input: {
    title: string;
    description?: string | null;
    priority: "Low" | "Medium" | "High";
    status: "To Do" | "In Progress" | "Done";
    dueDate?: string | null;
    attachments?: string | null;
    assigneeIds: string[];
  },
): Promise<ActionResult> {
  try {
    const user = await requireUser();
    await createTask(slug, input, user);
    revalidatePath(`/dashboard/${slug}`);
    revalidatePath("/dashboard");
    return { ok: true };
  } catch (error) {
    return toActionError(error);
  }
}

export async function updateTaskAction(
  taskId: number,
  input: {
    title?: string;
    description?: string | null;
    priority?: "Low" | "Medium" | "High";
    status?: "To Do" | "In Progress" | "Done";
    dueDate?: string | null;
    attachments?: string | null;
    assigneeIds?: string[];
  },
): Promise<ActionResult> {
  try {
    const user = await requireUser();
    const { projectSlug } = await updateTask(taskId, input, user);
    revalidatePath(`/dashboard/${projectSlug}`);
    revalidatePath("/dashboard");
    return { ok: true };
  } catch (error) {
    return toActionError(error);
  }
}

export async function deleteTaskAction(taskId: number): Promise<ActionResult> {
  try {
    const user = await requireUser();
    const { projectSlug } = await deleteTask(taskId, user);
    revalidatePath(`/dashboard/${projectSlug}`);
    revalidatePath("/dashboard");
    return { ok: true };
  } catch (error) {
    return toActionError(error);
  }
}

export async function updateUserRoleAction(
  targetUserId: string,
  role: "admin" | "user",
): Promise<ActionResult> {
  try {
    const admin = await requireAdmin();
    await updateUserRole(targetUserId, { role }, admin);
    revalidatePath("/settings");
    return { ok: true };
  } catch (error) {
    return toActionError(error);
  }
}

export async function deleteUserAction(
  targetUserId: string,
): Promise<ActionResult> {
  try {
    const admin = await requireAdmin();
    await deleteUser(targetUserId, admin);
    revalidatePath("/settings");
    revalidatePath("/dashboard");
    return { ok: true };
  } catch (error) {
    return toActionError(error);
  }
}
