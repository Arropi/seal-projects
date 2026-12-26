import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { getCurrentUser, HttpError } from "@/lib/auth/rbac";
import { getProjectDetailBySlug } from "@/lib/services/projects";
import { isStorageConfigured } from "@/lib/storage/s3";
import { ProjectBoard } from "@/modules/tasks/project-board";
import ProjectDetailLoading from "./loading";

async function ProjectDetailContent({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const [user, { slug }] = await Promise.all([getCurrentUser(), params]);
  if (!user) redirect("/login");

  let detail;
  try {
    detail = await getProjectDetailBySlug(slug, user);
  } catch (error) {
    if (error instanceof HttpError) {
      if (error.status === 404) notFound();
      if (error.status === 403) redirect("/dashboard");
    }
    throw error;
  }

  return (
    <ProjectBoard
      project={detail.project}
      canManageProject={detail.canManageProject}
      people={detail.people}
      tasks={detail.tasks}
      storageConfigured={isStorageConfigured()}
    />
  );
}

export default function ProjectDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  return (
    <Suspense fallback={<ProjectDetailLoading />}>
      <ProjectDetailContent params={params} />
    </Suspense>
  );
}
