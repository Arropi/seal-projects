"use client";

import { useState, useTransition } from "react";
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
import { FieldError } from "@/components/ui/field";
import { deleteProjectAction } from "@/lib/actions/workspace";
import type { ProjectSummary } from "@/lib/services/projects";

export function DeleteProjectDialog({
  project,
  onOpenChange,
}: {
  project: ProjectSummary | null;
  onOpenChange: (open: boolean) => void;
}) {
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleConfirmDelete() {
    if (!project) return;
    setDeleteError(null);

    startTransition(async () => {
      const result = await deleteProjectAction(project.slug);
      if (!result.ok) {
        setDeleteError(result.error);
        return;
      }
      onOpenChange(false);
    });
  }

  return (
    <AlertDialog open={!!project} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete Project</AlertDialogTitle>
          <AlertDialogDescription>
            Delete{" "}
            <span className="font-semibold text-foreground">
              {project?.name}
            </span>
            ? All tasks, assignees, and status logs inside this project will be
            permanently removed.
          </AlertDialogDescription>
        </AlertDialogHeader>
        {deleteError ? <FieldError>{deleteError}</FieldError> : null}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={isPending}>Cancel</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            onClick={handleConfirmDelete}
            disabled={isPending}
          >
            {isPending ? "Deleting..." : "Delete"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
