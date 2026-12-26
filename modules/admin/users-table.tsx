"use client";

import { useDeferredValue, useState, useTransition } from "react";
import { MagnifyingGlassIcon, TrashIcon, UsersIcon } from "@phosphor-icons/react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { FieldError } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { deleteUserAction, updateUserRoleAction } from "@/lib/actions/workspace";
import type { AdminUserItem } from "@/lib/services/users";

const ROLE_ITEMS: Record<string, string> = {
  user: "Member",
  admin: "Admin",
};

export function UsersTable({
  users,
  currentUserId,
}: {
  users: AdminUserItem[];
  currentUserId: string;
}) {
  const [search, setSearch] = useState("");
  const deferredSearch = useDeferredValue(search);
  const [error, setError] = useState<string | null>(null);
  const [deletingUser, setDeletingUser] = useState<AdminUserItem | null>(null);
  const [isPending, startTransition] = useTransition();

  const query = deferredSearch.trim().toLowerCase();
  const filteredUsers = query
    ? users.filter(
        (u) =>
          u.name.toLowerCase().includes(query) ||
          u.email.toLowerCase().includes(query) ||
          u.role.toLowerCase().includes(query),
      )
    : users;

  function handleRoleChange(userId: string, role: "admin" | "user") {
    setError(null);
    startTransition(async () => {
      const result = await updateUserRoleAction(userId, role);
      if (!result.ok) {
        setError(result.error);
      }
    });
  }

  function handleConfirmDelete() {
    if (!deletingUser) return;
    setError(null);
    startTransition(async () => {
      const result = await deleteUserAction(deletingUser.id);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setDeletingUser(null);
    });
  }

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
      <div>
        <h1 className="font-heading text-2xl font-semibold tracking-wider uppercase">
          User Management
        </h1>
        <p className="text-sm text-muted-foreground">
          Manage registered user roles and accounts across the workspace.
        </p>
      </div>

      <div className="relative max-w-sm">
        <MagnifyingGlassIcon className="pointer-events-none absolute top-1/2 left-0 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search users by name, email, or role..."
          aria-label="Search users"
          className="pl-6"
        />
      </div>

      {error ? <FieldError>{error}</FieldError> : null}

      {filteredUsers.length === 0 ? (
        <Card size="sm" className="border border-dashed border-border">
          <CardContent className="flex flex-col items-center justify-center gap-3 py-12 text-center">
            <UsersIcon className="size-10 text-muted-foreground" />
            <p className="font-heading text-sm font-semibold tracking-wider uppercase">
              No users found
            </p>
            <p className="text-sm text-muted-foreground">
              Try a different search keyword.
            </p>
          </CardContent>
        </Card>
      ) : (
        <Card size="sm" className="border border-border py-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>User</TableHead>
                <TableHead>Role</TableHead>
                <TableHead>Projects</TableHead>
                <TableHead>Joined</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredUsers.map((user) => {
                const isSelf = user.id === currentUserId;
                return (
                  <TableRow key={user.id}>
                    <TableCell>
                      <div className="flex items-center gap-2.5">
                        <Avatar className="size-8">
                          {user.image ? (
                            <AvatarImage src={user.image} alt={user.name} />
                          ) : null}
                          <AvatarFallback>
                            {user.name.slice(0, 2).toUpperCase()}
                          </AvatarFallback>
                        </Avatar>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="font-medium">{user.name}</span>
                            {isSelf ? (
                              <Badge variant="outline">You</Badge>
                            ) : null}
                          </div>
                          <p className="text-xs text-muted-foreground">
                            {user.email}
                          </p>
                        </div>
                      </div>
                    </TableCell>

                    <TableCell>
                      <div className="w-32">
                        <Select
                          items={ROLE_ITEMS}
                          value={user.role}
                          disabled={isSelf || isPending}
                          onValueChange={(next) => {
                            if (next && next !== user.role) {
                              handleRoleChange(
                                user.id,
                                next as "admin" | "user",
                              );
                            }
                          }}
                        >
                          <SelectTrigger
                            className="h-8 text-xs"
                            aria-label={`Change role for ${user.name}`}
                          >
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="user">Member</SelectItem>
                            <SelectItem value="admin">Admin</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </TableCell>

                    <TableCell className="text-xs text-muted-foreground">
                      {user.ownedProjectCount} owned · {user.memberProjectCount}{" "}
                      member
                    </TableCell>

                    <TableCell className="text-xs text-muted-foreground">
                      {new Date(user.createdAt).toLocaleDateString()}
                    </TableCell>

                    <TableCell className="text-right">
                      <Button
                        size="icon-xs"
                        variant="ghost"
                        disabled={isSelf || isPending}
                        className="text-destructive hover:text-destructive"
                        aria-label={`Delete ${user.name}`}
                        onClick={() => {
                          setError(null);
                          setDeletingUser(user);
                        }}
                      >
                        <TrashIcon />
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </Card>
      )}

      <AlertDialog
        open={!!deletingUser}
        onOpenChange={(open) => {
          if (!open) setDeletingUser(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete User Account</AlertDialogTitle>
            <AlertDialogDescription>
              Delete{" "}
              <span className="font-semibold text-foreground">
                {deletingUser?.name} ({deletingUser?.email})
              </span>
              ? Any projects owned by this user ({deletingUser?.ownedProjectCount ?? 0})
              and all tasks inside them will also be permanently deleted.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isPending}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={handleConfirmDelete}
              disabled={isPending}
            >
              {isPending ? "Deleting..." : "Delete User"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
