import { NextResponse } from "next/server";
import { z } from "zod";
import { parseJsonBody, toErrorResponse } from "@/lib/api/http";
import { HttpError, requireProjectAccess, requireUser } from "@/lib/auth/rbac";
import { createAttachmentUploadUrl } from "@/lib/storage/s3";

const presignRequestSchema = z.object({
  projectSlug: z.string().min(1),
  fileName: z.string().min(1),
  contentType: z.string().min(1),
  size: z.number().int().positive(),
});

export async function POST(request: Request) {
  try {
    const [user, body] = await Promise.all([
      requireUser(),
      parseJsonBody(request),
    ]);

    const parsed = presignRequestSchema.safeParse(body);
    if (!parsed.success) {
      throw new HttpError(
        400,
        "Validation failed",
        z.flattenError(parsed.error).fieldErrors,
      );
    }

    const { project } = await requireProjectAccess(
      { slug: parsed.data.projectSlug },
      user,
    );

    const data = await createAttachmentUploadUrl({
      projectId: project.id,
      fileName: parsed.data.fileName,
      contentType: parsed.data.contentType,
      size: parsed.data.size,
    });

    return NextResponse.json({ data });
  } catch (error) {
    return toErrorResponse(error);
  }
}
