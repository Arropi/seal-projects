"use client";

import {
  createContext,
  useCallback,
  useContext,
  useState,
  type ReactNode,
} from "react";
import dynamic from "next/dynamic";
import type {
  ProjectPerson,
  ProjectSummary,
  TaskItem,
} from "@/lib/services/projects";

const ProjectFormDialog = dynamic(
  () =>
    import("@/modules/projects/project-form-dialog").then(
      (m) => m.ProjectFormDialog,
    ),
  { ssr: false },
);

const DeleteProjectDialog = dynamic(
  () =>
    import("@/modules/projects/delete-project-dialog").then(
      (m) => m.DeleteProjectDialog,
    ),
  { ssr: false },
);

const TaskDialog = dynamic(
  () => import("@/modules/tasks/task-dialog").then((m) => m.TaskDialog),
  { ssr: false },
);

const MembersDialog = dynamic(
  () => import("@/modules/tasks/members-dialog").then((m) => m.MembersDialog),
  { ssr: false },
);

export type ActiveModal =
  | null
  | { type: "project-create" }
  | { type: "project-edit"; project: ProjectSummary }
  | { type: "project-delete"; project: ProjectSummary }
  | {
      type: "task-form";
      projectSlug: string;
      people: ProjectPerson[];
      task: TaskItem | null;
      defaultStatus: TaskItem["status"];
      storageConfigured: boolean;
    }
  | {
      type: "project-members";
      projectSlug: string;
      people: ProjectPerson[];
      canManage: boolean;
    };

type SetActiveModal = (modal: ActiveModal) => void;

// Expose only the stable setter so card/board consumers never re-render when modals toggle.
const WorkspaceModalContext = createContext<SetActiveModal | null>(null);

export function useWorkspaceModal(): SetActiveModal {
  const setActive = useContext(WorkspaceModalContext);
  if (!setActive) {
    throw new Error(
      "useWorkspaceModal must be used within WorkspaceModalProvider.",
    );
  }
  return setActive;
}

export function WorkspaceModalProvider({ children }: { children: ReactNode }) {
  const [modalState, setModalState] = useState<{
    active: ActiveModal;
    key: number;
  }>({ active: null, key: 0 });

  const setActive = useCallback((modal: ActiveModal) => {
    setModalState((prev) => ({
      active: modal,
      key: modal ? prev.key + 1 : prev.key,
    }));
  }, []);

  const handleOpenChange = useCallback((open: boolean) => {
    if (!open) {
      setModalState((prev) => ({ ...prev, active: null }));
    }
  }, []);

  const { active, key } = modalState;

  return (
    <WorkspaceModalContext.Provider value={setActive}>
      {children}

      {active?.type === "project-create" || active?.type === "project-edit" ? (
        <ProjectFormDialog
          key={key}
          open
          onOpenChange={handleOpenChange}
          project={active.type === "project-edit" ? active.project : null}
        />
      ) : null}

      {active?.type === "project-delete" ? (
        <DeleteProjectDialog
          key={key}
          project={active.project}
          onOpenChange={handleOpenChange}
        />
      ) : null}

      {active?.type === "task-form" ? (
        <TaskDialog
          key={key}
          open
          onOpenChange={handleOpenChange}
          projectSlug={active.projectSlug}
          people={active.people}
          task={active.task}
          defaultStatus={active.defaultStatus}
          storageConfigured={active.storageConfigured}
        />
      ) : null}

      {active?.type === "project-members" ? (
        <MembersDialog
          key={key}
          open
          onOpenChange={handleOpenChange}
          projectSlug={active.projectSlug}
          people={active.people}
          canManage={active.canManage}
        />
      ) : null}
    </WorkspaceModalContext.Provider>
  );
}
