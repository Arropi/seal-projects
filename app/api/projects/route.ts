import { NextResponse } from "next/server";
import { parseJsonBody, toErrorResponse } from "@/lib/api/http";
import { requireUser } from "@/lib/auth/rbac";
import { createProject, listProjectsForUser } from "@/lib/services/projects";

export async function GET() {
  try {
    const user = await requireUser();
    const data = await listProjectsForUser(user);
    return NextResponse.json({ data });
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireUser();
    const body = await parseJsonBody(request);
    const data = await createProject(body, user);
    return NextResponse.json({ data }, { status: 201 });
  } catch (error) {
    return toErrorResponse(error);
  }
}
