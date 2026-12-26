"use client";

import { memo, useMemo } from "react";
import { MagnifyingGlassIcon } from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { ProjectPerson } from "@/lib/services/projects";

const STATUS_ITEMS: Record<string, string> = {
  all: "All Statuses",
  "To Do": "To Do",
  "In Progress": "In Progress",
  Done: "Done",
};

export const BoardFilters = memo(function BoardFilters({
  search,
  statusFilter,
  assigneeFilter,
  people,
  hasFilters,
  onSearchChange,
  onStatusChange,
  onAssigneeChange,
  onReset,
}: {
  search: string;
  statusFilter: string;
  assigneeFilter: string;
  people: ProjectPerson[];
  hasFilters: boolean;
  onSearchChange: (value: string) => void;
  onStatusChange: (value: string) => void;
  onAssigneeChange: (value: string) => void;
  onReset: () => void;
}) {
  const assigneeItems = useMemo<Record<string, string>>(() => {
    const map: Record<string, string> = {
      all: "All Assignees",
      unassigned: "Unassigned",
    };
    for (const p of people) {
      map[p.id] = p.name;
    }
    return map;
  }, [people]);

  return (
    <div className="flex flex-col gap-3 border border-border bg-card p-3 sm:flex-row sm:items-center">
      <div className="relative flex-1">
        <MagnifyingGlassIcon className="pointer-events-none absolute top-1/2 left-0 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Search tasks by title or description..."
          aria-label="Search tasks"
          className="h-9 pl-6"
        />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="w-40">
          <Select
            items={STATUS_ITEMS}
            value={statusFilter}
            onValueChange={(v) => onStatusChange(v ?? "all")}
          >
            <SelectTrigger aria-label="Filter by status">
              <SelectValue placeholder="All Statuses" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Statuses</SelectItem>
              <SelectItem value="To Do">To Do</SelectItem>
              <SelectItem value="In Progress">In Progress</SelectItem>
              <SelectItem value="Done">Done</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="w-44">
          <Select
            items={assigneeItems}
            value={assigneeFilter}
            onValueChange={(v) => onAssigneeChange(v ?? "all")}
          >
            <SelectTrigger aria-label="Filter by assignee">
              <SelectValue placeholder="All Assignees" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Assignees</SelectItem>
              <SelectItem value="unassigned">Unassigned</SelectItem>
              {people.map((p) => (
                <SelectItem key={p.id} value={p.id}>
                  {p.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {hasFilters ? (
          <Button size="sm" variant="ghost" onClick={onReset}>
            Reset
          </Button>
        ) : null}
      </div>
    </div>
  );
});
