import { NextResponse } from "next/server";
import { parsePositiveIntId, toErrorResponse } from "@/lib/api/http";
import { requireUser } from "@/lib/auth/rbac";
import { getTaskForAttachmentDownload } from "@/lib/services/tasks";
import { createAttachmentDownloadUrl } from "@/lib/storage/s3";

type RouteContext = { params: Promise<{ taskId: string }> };

export async function GET(request: Request, { params }: RouteContext) {
  try {
    const [user, { taskId }] = await Promise.all([requireUser(), params]);
    const id = parsePositiveIntId(taskId, "task ID");
    const found = await getTaskForAttachmentDownload(id, user);

    const signedUrl = await createAttachmentDownloadUrl(found.attachments!);
    const { searchParams } = new URL(request.url);
    if (searchParams.get("mode") === "json") {
      return NextResponse.json({ data: { url: signedUrl } });
    }

    return NextResponse.redirect(signedUrl);
  } catch (error) {
    return toErrorResponse(error);
  }
}
