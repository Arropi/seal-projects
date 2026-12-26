import type { TaskItem } from "@/lib/services/projects";

export type TaskStatus = "To Do" | "In Progress" | "Done";

export const STATUS_COLUMNS: readonly { value: TaskStatus; label: string }[] = [
  { value: "To Do", label: "To Do" },
  { value: "In Progress", label: "In Progress" },
  { value: "Done", label: "Done" },
];

export function priorityVariant(priority: TaskItem["priority"]) {
  if (priority === "High") return "destructive";
  if (priority === "Medium") return "warning";
  return "secondary";
}
