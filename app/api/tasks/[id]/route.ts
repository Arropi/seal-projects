import { NextResponse } from "next/server";
import {
  parseJsonBody,
  parsePositiveIntId,
  toErrorResponse,
} from "@/lib/api/http";
import { requireUser } from "@/lib/auth/rbac";
import { deleteTask, getTaskDetail, updateTask } from "@/lib/services/tasks";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: RouteContext) {
  try {
    const [user, { id }] = await Promise.all([requireUser(), params]);
    const taskId = parsePositiveIntId(id, "task ID");
    const { task } = await getTaskDetail(taskId, user);
    return NextResponse.json({ data: task });
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function PATCH(request: Request, { params }: RouteContext) {
  try {
    const [user, { id }, body] = await Promise.all([
      requireUser(),
      params,
      parseJsonBody(request),
    ]);
    const taskId = parsePositiveIntId(id, "task ID");
    const { task } = await updateTask(taskId, body, user);
    return NextResponse.json({ data: task });
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function DELETE(_request: Request, { params }: RouteContext) {
  try {
    const [user, { id }] = await Promise.all([requireUser(), params]);
    const taskId = parsePositiveIntId(id, "task ID");
    const data = await deleteTask(taskId, user);
    return NextResponse.json({ data });
  } catch (error) {
    return toErrorResponse(error);
  }
}
