"use client";

import { useActionState } from "react";
import { TrashIcon, UserPlusIcon } from "@phosphor-icons/react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { manageProjectMemberAction } from "@/lib/actions/workspace";
import type { ProjectPerson } from "@/lib/services/projects";

export function MembersDialog({
  open,
  onOpenChange,
  projectSlug,
  people,
  canManage,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  projectSlug: string;
  people: ProjectPerson[];
  canManage: boolean;
}) {
  const [state, formAction, isPending] = useActionState(
    manageProjectMemberAction,
    { members: people, error: null },
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Project Team</DialogTitle>
          <DialogDescription>
            {canManage
              ? "Add collaborators by their registered account email or remove existing members."
              : "People with access to this project."}
          </DialogDescription>
        </DialogHeader>

        {canManage ? (
          <form action={formAction} className="flex flex-col gap-3">
            <input type="hidden" name="projectSlug" value={projectSlug} />
            <input type="hidden" name="intent" value="add" />
            <Field data-invalid={!!state.error}>
              <FieldLabel htmlFor="member-email">Add Member by Email</FieldLabel>
              <div className="flex gap-2">
                <Input
                  id="member-email"
                  name="email"
                  type="email"
                  placeholder="user@sealproject.dev"
                  required
                />
                <Button type="submit" size="sm" disabled={isPending}>
                  <UserPlusIcon />
                  <span>Add</span>
                </Button>
              </div>
              {state.error ? <FieldError>{state.error}</FieldError> : null}
            </Field>
          </form>
        ) : null}

        {canManage ? <Separator /> : null}

        <div className="flex max-h-64 flex-col gap-2 overflow-y-auto">
          {state.members.map((person) => (
            <div
              key={person.id}
              className="flex items-center justify-between gap-2 border border-border p-2.5"
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <Avatar className="size-7">
                  {person.image ? (
                    <AvatarImage src={person.image} alt={person.name} />
                  ) : null}
                  <AvatarFallback>
                    {person.name.slice(0, 2).toUpperCase()}
                  </AvatarFallback>
                </Avatar>
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{person.name}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {person.email}
                  </p>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                <Badge variant={person.isOwner ? "default" : "secondary"}>
                  {person.isOwner ? "Owner" : "Member"}
                </Badge>
                {canManage && !person.isOwner ? (
                  <form action={formAction}>
                    <input type="hidden" name="projectSlug" value={projectSlug} />
                    <input type="hidden" name="intent" value="remove" />
                    <input type="hidden" name="userId" value={person.id} />
                    <Button
                      type="submit"
                      size="icon-xs"
                      variant="ghost"
                      className="text-destructive hover:text-destructive"
                      aria-label={`Remove ${person.name}`}
                      disabled={isPending}
                    >
                      <TrashIcon />
                    </Button>
                  </form>
                ) : null}
              </div>
            </div>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
