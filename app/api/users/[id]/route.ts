import { NextResponse } from "next/server";
import { parseJsonBody, toErrorResponse } from "@/lib/api/http";
import { requireAdmin } from "@/lib/auth/rbac";
import { deleteUser, updateUserRole } from "@/lib/services/users";

type RouteContext = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: RouteContext) {
  try {
    const [admin, { id }, body] = await Promise.all([
      requireAdmin(),
      params,
      parseJsonBody(request),
    ]);
    const data = await updateUserRole(id, body, admin);
    return NextResponse.json({ data });
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function DELETE(_request: Request, { params }: RouteContext) {
  try {
    const [admin, { id }] = await Promise.all([requireAdmin(), params]);
    const data = await deleteUser(id, admin);
    return NextResponse.json({ data });
  } catch (error) {
    return toErrorResponse(error);
  }
}
