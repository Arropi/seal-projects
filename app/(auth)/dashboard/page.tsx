import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/rbac";
import { listProjectsForUser } from "@/lib/services/projects";
import { ProjectsView } from "@/modules/projects/projects-view";
import DashboardLoading from "./loading";

async function DashboardContent() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const projects = await listProjectsForUser(user);

  return <ProjectsView projects={projects} isAdmin={user.isAdmin} />;
}

export default function DashboardPage() {
  return (
    <Suspense fallback={<DashboardLoading />}>
      <DashboardContent />
    </Suspense>
  );
}
