import { Suspense } from "react";
import {
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import { Skeleton } from "@/components/ui/skeleton";
import { TooltipProvider } from "@/components/ui/tooltip";
import { getCurrentUser } from "@/lib/auth/rbac";
import { AppSidebar } from "@/modules/layout/app-sidebar";
import { WorkspaceModalProvider } from "@/modules/layout/workspace-modal-context";

async function AuthenticatedShell({ children }: { children: React.ReactNode }) {
  // proxy.ts handles unauthenticated redirects; layout only reads the signed session cookie.
  const user = await getCurrentUser();

  return (
    <TooltipProvider>
      <SidebarProvider>
        {user ? (
          <AppSidebar
            user={{
              name: user.name,
              email: user.email,
              image: user.image,
              isAdmin: user.isAdmin,
            }}
          />
        ) : null}
        <SidebarInset>
          <header className="sticky top-0 z-10 flex h-12 items-center gap-2 border-b border-border bg-background/95 px-4 backdrop-blur-xs md:hidden">
            <SidebarTrigger />
            <span className="font-heading text-sm font-semibold tracking-wider uppercase">
              Seal Project
            </span>
          </header>
          <div className="flex flex-1 flex-col p-4 md:p-6">
            <WorkspaceModalProvider>{children}</WorkspaceModalProvider>
          </div>
        </SidebarInset>
      </SidebarProvider>
    </TooltipProvider>
  );
}

export default function AuthenticatedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-svh w-full p-6">
          <Skeleton className="h-96 w-full" />
        </div>
      }
    >
      <AuthenticatedShell>{children}</AuthenticatedShell>
    </Suspense>
  );
}
