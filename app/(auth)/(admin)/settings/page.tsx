import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/rbac";
import { listAllUsers } from "@/lib/services/users";
import { UsersTable } from "@/modules/admin/users-table";
import SettingsLoading from "./loading";

async function SettingsContent() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (!user.isAdmin) redirect("/dashboard");

  const users = await listAllUsers(user);

  return <UsersTable users={users} currentUserId={user.id} />;
}

export default function SettingsPage() {
  return (
    <Suspense fallback={<SettingsLoading />}>
      <SettingsContent />
    </Suspense>
  );
}
