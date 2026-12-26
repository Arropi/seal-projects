import { NextResponse } from "next/server";
import { parseJsonBody, toErrorResponse } from "@/lib/api/http";
import { requireUser } from "@/lib/auth/rbac";
import { createTask, listProjectTasks } from "@/lib/services/tasks";

type RouteContext = { params: Promise<{ slug: string }> };

export async function GET(request: Request, { params }: RouteContext) {
  try {
    const [user, { slug }] = await Promise.all([requireUser(), params]);
    const { searchParams } = new URL(request.url);
    const data = await listProjectTasks(slug, user, {
      q: searchParams.get("q") ?? undefined,
      status: searchParams.get("status") ?? undefined,
      assignee: searchParams.get("assignee") ?? undefined,
    });
    return NextResponse.json({ data });
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function POST(request: Request, { params }: RouteContext) {
  try {
    const [user, { slug }, body] = await Promise.all([
      requireUser(),
      params,
      parseJsonBody(request),
    ]);
    const { task } = await createTask(slug, body, user);
    return NextResponse.json({ data: task }, { status: 201 });
  } catch (error) {
    return toErrorResponse(error);
  }
}
