"use client";

import {
  useCallback,
  useDeferredValue,
  useMemo,
  useState,
  useTransition,
} from "react";
import Link from "next/link";
import { ArrowLeftIcon, PlusIcon, UsersIcon } from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import { FieldError } from "@/components/ui/field";
import { updateTaskAction } from "@/lib/actions/workspace";
import type { ProjectPerson, TaskItem } from "@/lib/services/projects";
import { useWorkspaceModal } from "@/modules/layout/workspace-modal-context";
import { STATUS_COLUMNS, type TaskStatus } from "@/helper/constants";
import { BoardFilters } from "@/modules/tasks/board-filters";
import type { BoardContextMeta } from "@/modules/tasks/task-card";
import { TaskColumn } from "@/modules/tasks/task-column";

export function ProjectBoard({
  project,
  canManageProject,
  people,
  tasks,
  storageConfigured,
}: {
  project: { id: number; name: string; slug: string };
  canManageProject: boolean;
  people: ProjectPerson[];
  tasks: TaskItem[];
  storageConfigured: boolean;
}) {
  const [search, setSearch] = useState("");
  const deferredSearch = useDeferredValue(search);
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [assigneeFilter, setAssigneeFilter] = useState<string>("all");
  const [statusError, setStatusError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const setActive = useWorkspaceModal();

  const boardMeta = useMemo<BoardContextMeta>(
    () => ({
      projectSlug: project.slug,
      people,
      storageConfigured,
    }),
    [project.slug, people, storageConfigured],
  );

  const hasFilters =
    deferredSearch.trim().length > 0 ||
    statusFilter !== "all" ||
    assigneeFilter !== "all";

  // Single-pass filter + group by status instead of filtering once per column.
  const tasksByStatus = useMemo(() => {
    const query = deferredSearch.trim().toLowerCase();
    const grouped: Record<TaskStatus, TaskItem[]> = {
      "To Do": [],
      "In Progress": [],
      Done: [],
    };

    for (const item of tasks) {
      if (query) {
        const hay = `${item.title} ${item.description ?? ""}`.toLowerCase();
        if (!hay.includes(query)) continue;
      }
      if (statusFilter !== "all" && item.status !== statusFilter) {
        continue;
      }
      if (assigneeFilter !== "all") {
        if (assigneeFilter === "unassigned") {
          if (item.assignees.length > 0) continue;
        } else if (!item.assignees.some((a) => a.id === assigneeFilter)) {
          continue;
        }
      }
      grouped[item.status].push(item);
    }

    return grouped;
  }, [tasks, deferredSearch, statusFilter, assigneeFilter]);

  const visibleColumns = useMemo(
    () =>
      statusFilter === "all"
        ? STATUS_COLUMNS
        : STATUS_COLUMNS.filter((c) => c.value === statusFilter),
    [statusFilter],
  );

  const handleResetFilters = useCallback(() => {
    setSearch("");
    setStatusFilter("all");
    setAssigneeFilter("all");
  }, []);

  const handleQuickStatusChange = useCallback(
    (taskId: number, nextStatus: TaskStatus) => {
      setStatusError(null);
      startTransition(async () => {
        const result = await updateTaskAction(taskId, { status: nextStatus });
        if (!result.ok) {
          setStatusError(result.error);
        }
      });
    },
    [],
  );

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-col gap-1">
          <Link
            href="/dashboard"
            className="inline-flex w-fit items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground"
          >
            <ArrowLeftIcon className="size-3.5" />
            <span>Back to Projects</span>
          </Link>
          <h1 className="font-heading text-2xl font-semibold tracking-wider uppercase">
            {project.name}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() =>
              setActive({
                type: "project-members",
                projectSlug: project.slug,
                people,
                canManage: canManageProject,
              })
            }
          >
            <UsersIcon />
            <span>Team ({people.length})</span>
          </Button>
          <Button
            size="sm"
            onClick={() =>
              setActive({
                type: "task-form",
                projectSlug: project.slug,
                people,
                task: null,
                defaultStatus: "To Do",
                storageConfigured,
              })
            }
          >
            <PlusIcon />
            <span>Add Task</span>
          </Button>
        </div>
      </div>

      <BoardFilters
        search={search}
        statusFilter={statusFilter}
        assigneeFilter={assigneeFilter}
        people={people}
        hasFilters={hasFilters}
        onSearchChange={setSearch}
        onStatusChange={setStatusFilter}
        onAssigneeChange={setAssigneeFilter}
        onReset={handleResetFilters}
      />

      {statusError ? <FieldError>{statusError}</FieldError> : null}

      <div
        className={
          visibleColumns.length === 1
            ? "grid grid-cols-1 gap-4"
            : "grid grid-cols-1 gap-4 lg:grid-cols-3"
        }
      >
        {visibleColumns.map((column) => (
          <TaskColumn
            key={column.value}
            status={column.value}
            label={column.label}
            tasks={tasksByStatus[column.value]}
            boardMeta={boardMeta}
            hasFilters={hasFilters}
            disabled={isPending}
            onStatusChange={handleQuickStatusChange}
          />
        ))}
      </div>
    </div>
  );
}
