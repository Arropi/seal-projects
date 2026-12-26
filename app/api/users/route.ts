import { NextResponse } from "next/server";
import { toErrorResponse } from "@/lib/api/http";
import { requireAdmin } from "@/lib/auth/rbac";
import { listAllUsers } from "@/lib/services/users";

export async function GET() {
  try {
    const admin = await requireAdmin();
    const data = await listAllUsers(admin);
    return NextResponse.json({ data });
  } catch (error) {
    return toErrorResponse(error);
  }
}
