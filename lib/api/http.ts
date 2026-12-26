import { NextResponse } from "next/server";
import { unstable_rethrow } from "next/navigation";
import { HttpError } from "@/lib/auth/rbac";

export async function parseJsonBody(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    throw new HttpError(400, "Invalid JSON body");
  }
}

export function toErrorResponse(error: unknown) {
  unstable_rethrow(error);

  if (error instanceof HttpError) {
    return NextResponse.json(
      {
        error: error.message,
        ...(error.fieldErrors ? { fieldErrors: error.fieldErrors } : {}),
      },
      { status: error.status },
    );
  }

  console.error("[api] Unexpected error:", error);
  return NextResponse.json({ error: "Internal server error" }, { status: 500 });
}

export function parsePositiveIntId(raw: string, label = "ID"): number {
  const id = Number(raw);
  if (!Number.isInteger(id) || id <= 0) {
    throw new HttpError(400, `Invalid ${label}`);
  }
  return id;
}
