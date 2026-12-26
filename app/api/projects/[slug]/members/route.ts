import { NextResponse } from "next/server";
import { parseJsonBody, toErrorResponse } from "@/lib/api/http";
import { requireUser } from "@/lib/auth/rbac";
import {
  addProjectMemberByEmail,
  listProjectMembers,
} from "@/lib/services/projects";

type RouteContext = { params: Promise<{ slug: string }> };

export async function GET(_request: Request, { params }: RouteContext) {
  try {
    const [user, { slug }] = await Promise.all([requireUser(), params]);
    const data = await listProjectMembers(slug, user);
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
    const data = await addProjectMemberByEmail(slug, body, user);
    return NextResponse.json({ data }, { status: 201 });
  } catch (error) {
    return toErrorResponse(error);
  }
}
