"use client";

import { memo } from "react";
import {
  ArrowRightIcon,
  CalendarBlankIcon,
  CheckCircleIcon,
  PaperclipIcon,
  PencilSimpleIcon,
} from "@phosphor-icons/react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { priorityVariant } from "@/helper/constants";
import type { ProjectPerson, TaskItem } from "@/lib/services/projects";
import { useWorkspaceModal } from "@/modules/layout/workspace-modal-context";

export type BoardContextMeta = {
  projectSlug: string;
  people: ProjectPerson[];
  storageConfigured: boolean;
};

export const TaskCard = memo(function TaskCard({
  task,
  boardMeta,
  disabled,
  onStatusChange,
}: {
  task: TaskItem;
  boardMeta: BoardContextMeta;
  disabled: boolean;
  onStatusChange: (taskId: number, nextStatus: TaskItem["status"]) => void;
}) {
  const setActive = useWorkspaceModal();

  return (
    <Card
      size="sm"
      className="gap-3 border border-border py-3 [content-visibility:auto] [contain-intrinsic-size:auto_150px]"
    >
      <CardHeader className="gap-1 px-3">
        <div className="flex items-start justify-between gap-2">
          <CardTitle className="text-sm leading-snug tracking-normal normal-case">
            {task.title}
          </CardTitle>
          <Button
            size="icon-xs"
            variant="ghost"
            aria-label={`Edit ${task.title}`}
            onClick={() =>
              setActive({
                type: "task-form",
                projectSlug: boardMeta.projectSlug,
                people: boardMeta.people,
                task,
                defaultStatus: task.status,
                storageConfigured: boardMeta.storageConfigured,
              })
            }
          >
            <PencilSimpleIcon />
          </Button>
        </div>
        {task.description ? (
          <p className="line-clamp-2 text-xs text-muted-foreground">
            {task.description}
          </p>
        ) : null}
      </CardHeader>

      <CardContent className="flex flex-wrap items-center gap-1.5 px-3">
        <Badge variant={priorityVariant(task.priority)}>{task.priority}</Badge>
        {task.dueDate ? (
          <Badge variant="outline" className="font-normal">
            <CalendarBlankIcon className="size-3" />
            <span>{task.dueDate}</span>
          </Badge>
        ) : null}
        {task.attachments ? (
          <Badge variant="outline" className="font-normal">
            <PaperclipIcon className="size-3" />
            <span>File</span>
          </Badge>
        ) : null}
      </CardContent>

      <CardFooter className="items-center justify-between gap-2 border-t border-border px-3 pt-2.5">
        <div className="flex items-center -space-x-1">
          {task.assignees.length > 0 ? (
            task.assignees.map((assignee) => (
              <Avatar
                key={assignee.id}
                className="size-6 border border-background"
                title={assignee.name}
              >
                {assignee.image ? (
                  <AvatarImage src={assignee.image} alt={assignee.name} />
                ) : null}
                <AvatarFallback className="text-[10px]">
                  {assignee.name.slice(0, 2).toUpperCase()}
                </AvatarFallback>
              </Avatar>
            ))
          ) : (
            <span className="text-[11px] text-muted-foreground">
              Unassigned
            </span>
          )}
        </div>

        {task.status === "To Do" ? (
          <Button
            size="xs"
            variant="outline"
            disabled={disabled}
            onClick={() => onStatusChange(task.id, "In Progress")}
          >
            <span>Move to In Progress</span>
            <ArrowRightIcon />
          </Button>
        ) : task.status === "In Progress" ? (
          <Button
            size="xs"
            disabled={disabled}
            onClick={() => onStatusChange(task.id, "Done")}
          >
            <CheckCircleIcon />
            <span>Move to Complete</span>
          </Button>
        ) : (
          <Badge variant="success">
            <CheckCircleIcon className="size-3" />
            <span>Completed</span>
          </Badge>
        )}
      </CardFooter>
    </Card>
  );
});
