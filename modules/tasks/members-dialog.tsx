"use client";

import { useState, useTransition } from "react";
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
import {
  addProjectMemberAction,
  removeProjectMemberAction,
} from "@/lib/actions/workspace";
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
  const [members, setMembers] = useState<ProjectPerson[]>(people);
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleAddMember(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    startTransition(async () => {
      const result = await addProjectMemberAction(projectSlug, email);
      if (!result.ok) {
        setError(result.fieldErrors?.email?.[0] ?? result.error);
        return;
      }
      if (result.data) {
        setMembers((prev) => [...prev, result.data!]);
      }
      setEmail("");
    });
  }

  function handleRemoveMember(userId: string) {
    setError(null);
    startTransition(async () => {
      const result = await removeProjectMemberAction(projectSlug, userId);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setMembers((prev) => prev.filter((m) => m.id !== userId));
    });
  }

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
          <form onSubmit={handleAddMember} className="flex flex-col gap-3">
            <Field data-invalid={!!error}>
              <FieldLabel htmlFor="member-email">Add Member by Email</FieldLabel>
              <div className="flex gap-2">
                <Input
                  id="member-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="user@sealproject.dev"
                  required
                />
                <Button type="submit" size="sm" disabled={isPending}>
                  <UserPlusIcon />
                  <span>Add</span>
                </Button>
              </div>
              {error ? <FieldError>{error}</FieldError> : null}
            </Field>
          </form>
        ) : null}

        {canManage ? <Separator /> : null}

        <div className="flex max-h-64 flex-col gap-2 overflow-y-auto">
          {members.map((person) => (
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
                  <Button
                    type="button"
                    size="icon-xs"
                    variant="ghost"
                    className="text-destructive hover:text-destructive"
                    aria-label={`Remove ${person.name}`}
                    disabled={isPending}
                    onClick={() => handleRemoveMember(person.id)}
                  >
                    <TrashIcon />
                  </Button>
                ) : null}
              </div>
            </div>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
