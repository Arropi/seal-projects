"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  saveProjectFormAction,
  type ProjectFormState,
} from "@/lib/actions/workspace";
import type { ProjectSummary } from "@/lib/services/projects";

export function ProjectFormDialog({
  open,
  onOpenChange,
  project,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  project: ProjectSummary | null;
}) {
  const [state, formAction, isPending] = useActionState(
    async (prevState: ProjectFormState, formData: FormData) => {
      const result = await saveProjectFormAction(prevState, formData);
      if (result.ok) {
        onOpenChange(false);
      }
      return result;
    },
    { ok: false, error: null },
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{project ? "Edit Project" : "New Project"}</DialogTitle>
          <DialogDescription>
            {project ? "Update the project name." : "Give your project a clear name."}
          </DialogDescription>
        </DialogHeader>

        <form action={formAction} className="flex flex-col gap-4">
          {project ? (
            <input type="hidden" name="slug" value={project.slug} />
          ) : null}

          <Field data-invalid={!!state.error}>
            <FieldLabel htmlFor="project-name">Project Name</FieldLabel>
            <Input
              id="project-name"
              name="name"
              defaultValue={project?.name ?? ""}
              placeholder="e.g. Website Revamp"
              required
              minLength={2}
              maxLength={100}
              autoFocus
            />
            {state.error ? <FieldError>{state.error}</FieldError> : null}
          </Field>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={isPending}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending
                ? "Saving..."
                : project
                  ? "Save Changes"
                  : "Create Project"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
