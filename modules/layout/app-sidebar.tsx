"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  KanbanIcon,
  SignOutIcon,
  UsersIcon,
} from "@phosphor-icons/react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarSeparator,
} from "@/components/ui/sidebar";
import { logoutAction } from "@/lib/auth/action";

type SidebarUser = {
  name: string;
  email: string;
  image: string | null;
  isAdmin: boolean;
};

function getInitials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

export function AppSidebar({ user }: { user: SidebarUser }) {
  const pathname = usePathname();

  return (
    <Sidebar>
      <SidebarHeader className="px-3 py-4">
        <Link
          href="/dashboard"
          className="flex items-center gap-2 font-heading text-sm font-semibold tracking-wider uppercase"
        >
          <span className="flex size-7 items-center justify-center bg-primary text-xs font-bold text-primary-foreground">
            SP
          </span>
          <span>Seal Project</span>
        </Link>
      </SidebarHeader>

      <SidebarSeparator />

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Workspace</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton
                  render={<Link href="/dashboard" />}
                  isActive={pathname.startsWith("/dashboard")}
                >
                  <KanbanIcon />
                  <span>Projects</span>
                </SidebarMenuButton>
              </SidebarMenuItem>

              {user.isAdmin ? (
                <SidebarMenuItem>
                  <SidebarMenuButton
                    render={<Link href="/settings" />}
                    isActive={pathname.startsWith("/settings")}
                  >
                    <UsersIcon />
                    <span>User Management</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ) : null}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarSeparator />

      <SidebarFooter className="gap-3 p-3">
        <div className="flex items-center gap-2.5">
          <Avatar className="size-8">
            {user.image ? (
              <AvatarImage src={user.image} alt={user.name} />
            ) : null}
            <AvatarFallback>{getInitials(user.name)}</AvatarFallback>
          </Avatar>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <p className="truncate text-xs font-semibold">{user.name}</p>
              <Badge
                variant={user.isAdmin ? "default" : "secondary"}
                className="px-1.5 py-0 text-[10px]"
              >
                {user.isAdmin ? "Admin" : "Member"}
              </Badge>
            </div>
            <p className="truncate text-xs text-muted-foreground">
              {user.email}
            </p>
          </div>
        </div>

        <form action={logoutAction}>
          <Button
            type="submit"
            variant="outline"
            size="sm"
            className="w-full justify-start"
          >
            <SignOutIcon />
            <span>Sign out</span>
          </Button>
        </form>
      </SidebarFooter>
    </Sidebar>
  );
}
