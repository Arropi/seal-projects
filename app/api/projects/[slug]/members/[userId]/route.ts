import { NextResponse } from "next/server";
import { toErrorResponse } from "@/lib/api/http";
import { requireUser } from "@/lib/auth/rbac";
import { removeProjectMember } from "@/lib/services/projects";

type RouteContext = { params: Promise<{ slug: string; userId: string }> };

export async function DELETE(_request: Request, { params }: RouteContext) {
  try {
    const [user, { slug, userId }] = await Promise.all([requireUser(), params]);
    const data = await removeProjectMember(slug, userId, user);
    return NextResponse.json({ data });
  } catch (error) {
    return toErrorResponse(error);
  }
}
