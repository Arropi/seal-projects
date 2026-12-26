import { memo } from "react";
import { Badge } from "@/components/ui/badge";
import type { TaskItem } from "@/lib/services/projects";
import { TaskCard, type BoardContextMeta } from "@/modules/tasks/task-card";

export const TaskColumn = memo(function TaskColumn({
  status,
  label,
  tasks,
  boardMeta,
  hasFilters,
  disabled,
  onStatusChange,
}: {
  status: TaskItem["status"];
  label: string;
  tasks: TaskItem[];
  boardMeta: BoardContextMeta;
  hasFilters: boolean;
  disabled: boolean;
  onStatusChange: (taskId: number, nextStatus: TaskItem["status"]) => void;
}) {
  

  return (
    <section
      aria-label={label}
      className="flex flex-col gap-3 border border-border bg-muted/30 p-3"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h2 className="font-heading text-xs font-semibold tracking-wider uppercase">
            {label}
          </h2>
          <Badge variant="secondary">{tasks.length}</Badge>
        </div>
      </div>

      {tasks.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-2 border border-dashed border-border bg-background/60 px-4 py-8 text-center text-xs text-muted-foreground">
          <p>
            {hasFilters
              ? "No tasks match your filters."
              : `No tasks in ${label}.`}
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {tasks.map((item) => (
            <TaskCard
              key={item.id}
              task={item}
              boardMeta={boardMeta}
              disabled={disabled}
              onStatusChange={onStatusChange}
            />
          ))}
        </div>
      )}
    </section>
  );
});
