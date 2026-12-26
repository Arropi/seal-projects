import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/rbac";

async function HomeRedirect(): Promise<null> {
  const user = await getCurrentUser();
  redirect(user ? "/dashboard" : "/login");
}

export default function HomePage() {
  return (
    <Suspense fallback={null}>
      <HomeRedirect />
    </Suspense>
  );
}
