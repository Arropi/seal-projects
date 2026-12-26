"use client";

import { useState, useTransition } from "react";
import {
  ClockCounterClockwiseIcon,
  DownloadSimpleIcon,
  PaperclipIcon,
  TrashIcon,
  UploadSimpleIcon,
  XIcon,
} from "@phosphor-icons/react";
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
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import {
  createTaskAction,
  deleteTaskAction,
  updateTaskAction,
} from "@/lib/actions/workspace";
import type { ProjectPerson, TaskItem } from "@/lib/services/projects";

const MAX_FILE_BYTES = 2 * 1024 * 1024;
const ALLOWED_MIMES = new Set([
  "application/pdf",
  "image/png",
  "image/jpeg",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
]);
const ACCEPT_ATTR =
  ".pdf,.png,.jpg,.jpeg,.docx,application/pdf,image/png,image/jpeg,application/vnd.openxmlformats-officedocument.wordprocessingml.document";

type Priority = "Low" | "Medium" | "High";

function extractFileName(key: string) {
  const last = key.split("/").pop() ?? key;
  return last.replace(/^\d+-[0-9a-f]{8}-/, "");
}

function getTodayDateString() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function TaskDialog({
  open,
  onOpenChange,
  projectSlug,
  people,
  task,
  storageConfigured,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  projectSlug: string;
  people: ProjectPerson[];
  task: TaskItem | null;
  storageConfigured: boolean;
}) {
  const today = getTodayDateString();
  const [title, setTitle] = useState(task?.title ?? "");
  const [description, setDescription] = useState(task?.description ?? "");
  const [priority, setPriority] = useState<Priority>(
    task?.priority ?? "Medium",
  );
  const [dueDate, setDueDate] = useState(task?.dueDate ?? today);
  const [assigneeIds, setAssigneeIds] = useState<string[]>(
    task?.assignees.map((a) => a.id) ?? [],
  );
  const [attachmentKey, setAttachmentKey] = useState<string | null>(
    task?.attachments ?? null,
  );
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  function toggleAssignee(userId: string, checked: boolean) {
    setAssigneeIds((prev) =>
      checked
        ? prev.includes(userId)
          ? prev
          : [...prev, userId]
        : prev.filter((id) => id !== userId),
    );
  }

  async function handleFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    setUploadError(null);

    if (!ALLOWED_MIMES.has(file.type)) {
      setUploadError("Only PDF, PNG, JPG, and DOCX files are allowed.");
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      setUploadError("File exceeds maximum size of 2 MB.");
      return;
    }

    setUploading(true);
    try {
      const presignRes = await fetch("/api/attachments/presign", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectSlug,
          fileName: file.name,
          contentType: file.type,
          size: file.size,
        }),
      });

      const presignBody = (await presignRes.json()) as {
        data?: { uploadUrl: string; key: string };
        error?: string;
      };

      if (!presignRes.ok || !presignBody.data) {
        setUploadError(presignBody.error ?? "Failed to prepare upload.");
        return;
      }

      const putRes = await fetch(presignBody.data.uploadUrl, {
        method: "PUT",
        headers: { "Content-Type": file.type },
        body: file,
      });

      if (!putRes.ok) {
        setUploadError(`Upload to storage failed (${putRes.status}).`);
        return;
      }

      setAttachmentKey(presignBody.data.key);
    } catch {
      setUploadError("Network error while uploading attachment.");
    } finally {
      setUploading(false);
    }
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);

    if (assigneeIds.length === 0) {
      setFormError("Please select at least one assignee.");
      return;
    }

    const basePayload = {
      title,
      description: description.trim(),
      priority,
      dueDate,
      attachments: attachmentKey,
      assigneeIds,
    };

    startTransition(async () => {
      const result = task
        ? await updateTaskAction(task.id, basePayload)
        : await createTaskAction(projectSlug, basePayload);

      if (!result.ok) {
        const firstFieldError = result.fieldErrors
          ? Object.values(result.fieldErrors).flat()[0]
          : undefined;
        setFormError(firstFieldError ?? result.error);
        return;
      }

      onOpenChange(false);
    });
  }

  function handleDelete() {
    if (!task) return;
    startTransition(async () => {
      const result = await deleteTaskAction(task.id);
      if (!result.ok) {
        setFormError(result.error);
        setConfirmDeleteOpen(false);
        return;
      }
      setConfirmDeleteOpen(false);
      onOpenChange(false);
    });
  }

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>{task ? "Edit Task" : "Add New Task"}</DialogTitle>
            <DialogDescription>
              {task
                ? "Update task details, assignees, attachment, or review status history."
                : "Fill in the task details below."}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            {formError ? <FieldError>{formError}</FieldError> : null}

            <Field>
              <FieldLabel htmlFor="task-title">Title</FieldLabel>
              <Input
                id="task-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Implement API validation"
                required
                minLength={2}
                maxLength={200}
              />
            </Field>

            <Field>
              <FieldLabel htmlFor="task-description">Description</FieldLabel>
              <Textarea
                id="task-description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe the task requirements or acceptance criteria..."
                required
                maxLength={2000}
              />
            </Field>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field>
                <FieldLabel>Priority</FieldLabel>
                <Select
                  value={priority}
                  onValueChange={(v) => {
                    if (v) setPriority(v as Priority);
                  }}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Low">Low</SelectItem>
                    <SelectItem value="Medium">Medium</SelectItem>
                    <SelectItem value="High">High</SelectItem>
                  </SelectContent>
                </Select>
              </Field>

              <Field>
                <FieldLabel htmlFor="task-due-date">Due Date</FieldLabel>
                <Input
                  id="task-due-date"
                  type="date"
                  min={today}
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  required
                />
              </Field>
            </div>

            <Field>
              <FieldLabel>Assignees</FieldLabel>
              <div className="flex max-h-36 flex-col gap-2 overflow-y-auto border border-border p-2.5">
                {people.map((person) => {
                  const isChecked = assigneeIds.includes(person.id);
                  return (
                    <label
                      key={person.id}
                      className="flex cursor-pointer items-center justify-between gap-2 text-sm"
                    >
                      <span className="flex items-center gap-2">
                        <Checkbox
                          checked={isChecked}
                          onCheckedChange={(checked) =>
                            toggleAssignee(person.id, Boolean(checked))
                          }
                        />
                        <span>{person.name}</span>
                        <span className="text-xs text-muted-foreground">
                          ({person.email})
                        </span>
                      </span>
                      {person.isOwner ? (
                        <Badge variant="outline">Owner</Badge>
                      ) : null}
                    </label>
                  );
                })}
              </div>
            </Field>

            <Field>
              <FieldLabel htmlFor="task-attachment">
                Attachment (PDF, PNG, JPG, DOCX — max 2 MB)
              </FieldLabel>
              {attachmentKey ? (
                <div className="flex items-center justify-between gap-2 border border-border bg-muted/30 px-3 py-2 text-xs">
                  <span className="flex min-w-0 items-center gap-2 truncate">
                    <PaperclipIcon className="size-3.5 shrink-0" />
                    <span className="truncate">
                      {extractFileName(attachmentKey)}
                    </span>
                  </span>
                  <div className="flex shrink-0 items-center gap-1">
                    {task && task.attachments === attachmentKey && storageConfigured ? (
                      <Button
                        type="button"
                        size="icon-xs"
                        variant="ghost"
                        aria-label="Download attachment"
                        render={
                          <a
                            href={`/api/attachments/${task.id}`}
                            target="_blank"
                            rel="noopener noreferrer"
                          />
                        }
                      >
                        <DownloadSimpleIcon />
                      </Button>
                    ) : null}
                    <Button
                      type="button"
                      size="icon-xs"
                      variant="ghost"
                      aria-label="Remove attachment"
                      onClick={() => setAttachmentKey(null)}
                    >
                      <XIcon />
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col gap-1.5">
                  <label className="inline-flex cursor-pointer items-center gap-2 border border-dashed border-border px-3 py-2 text-xs text-muted-foreground hover:bg-muted/40">
                    <UploadSimpleIcon className="size-4" />
                    <span>
                      {uploading
                        ? "Uploading to Neon Storage..."
                        : "Choose file to upload"}
                    </span>
                    <input
                      id="task-attachment"
                      type="file"
                      accept={ACCEPT_ATTR}
                      disabled={uploading || !storageConfigured}
                      onChange={handleFileChange}
                      className="sr-only"
                    />
                  </label>
                  {!storageConfigured ? (
                    <p className="text-xs text-muted-foreground">
                      Neon Object Storage env vars not set yet — you can still
                      save tasks without an attachment.
                    </p>
                  ) : null}
                </div>
              )}
              {uploadError ? <FieldError>{uploadError}</FieldError> : null}
            </Field>

            {task && task.logs.length > 0 ? (
              <>
                <Separator />
                <div className="flex flex-col gap-2">
                  <div className="flex items-center gap-1.5 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                    <ClockCounterClockwiseIcon className="size-3.5" />
                    <span>Status Activity Log</span>
                  </div>
                  <div className="flex max-h-32 flex-col gap-1.5 overflow-y-auto border border-border p-2.5 text-xs">
                    {task.logs.map((entry) => (
                      <div
                        key={entry.id}
                        className="flex items-center justify-between gap-2"
                      >
                        <span className="flex items-center gap-2">
                          <Badge variant="outline">{entry.status}</Badge>
                          <span className="text-muted-foreground">
                            by {entry.changedByName ?? "Unknown"}
                          </span>
                        </span>
                        <span className="shrink-0 text-muted-foreground">
                          {new Date(entry.createdAt).toLocaleString()}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </>
            ) : null}

            <DialogFooter className="items-center sm:justify-between">
              {task ? (
                <Button
                  type="button"
                  variant="destructive"
                  size="sm"
                  onClick={() => setConfirmDeleteOpen(true)}
                  disabled={isPending || uploading}
                >
                  <TrashIcon />
                  <span>Delete</span>
                </Button>
              ) : (
                <span />
              )}
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => onOpenChange(false)}
                  disabled={isPending || uploading}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={isPending || uploading}>
                  {isPending
                    ? "Saving..."
                    : task
                      ? "Save Task"
                      : "Create Task"}
                </Button>
              </div>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={confirmDeleteOpen}
        onOpenChange={setConfirmDeleteOpen}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Task</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete{" "}
              <span className="font-semibold text-foreground">
                {task?.title}
              </span>
              ? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isPending}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={handleDelete}
              disabled={isPending}
            >
              {isPending ? "Deleting..." : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
