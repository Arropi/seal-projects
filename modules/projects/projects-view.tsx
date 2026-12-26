"use client";

import { useDeferredValue, useMemo, useState } from "react";
import {
  FolderOpenIcon,
  MagnifyingGlassIcon,
  PlusIcon,
} from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import type { ProjectSummary } from "@/lib/services/projects";
import { useWorkspaceModal } from "@/modules/layout/workspace-modal-context";
import { ProjectCard } from "@/modules/projects/project-card";

export function ProjectsView({
  projects,
  isAdmin,
}: {
  projects: ProjectSummary[];
  isAdmin: boolean;
}) {
  const [search, setSearch] = useState("");
  const deferredSearch = useDeferredValue(search);
  const setActive = useWorkspaceModal();

  const filteredProjects = useMemo(() => {
    const query = deferredSearch.trim().toLowerCase();
    if (!query) return projects;
    return projects.filter(
      (p) =>
        p.name.toLowerCase().includes(query) ||
        p.ownerName.toLowerCase().includes(query) ||
        p.slug.toLowerCase().includes(query),
    );
  }, [projects, deferredSearch]);

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-heading text-2xl font-semibold tracking-wider uppercase">
            Projects
          </h1>
          <p className="text-sm text-muted-foreground">
            {isAdmin
              ? "Viewing all projects across the workspace."
              : "Projects you own or collaborate on."}
          </p>
        </div>

        <Button onClick={() => setActive({ type: "project-create" })}>
          <PlusIcon />
          <span>New Project</span>
        </Button>
      </div>

      {projects.length > 0 ? (
        <div className="relative max-w-sm">
          <MagnifyingGlassIcon className="pointer-events-none absolute top-1/2 left-0 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search projects..."
            aria-label="Search projects"
            className="pl-6"
          />
        </div>
      ) : null}

      {filteredProjects.length === 0 ? (
        <Card size="sm" className="border border-dashed border-border">
          <CardContent className="flex flex-col items-center justify-center gap-3 py-12 text-center">
            <FolderOpenIcon className="size-10 text-muted-foreground" />
            <div className="space-y-1">
              <p className="font-heading text-sm font-semibold tracking-wider uppercase">
                {projects.length === 0
                  ? "No projects yet"
                  : "No matching projects"}
              </p>
              <p className="text-sm text-muted-foreground">
                {projects.length === 0
                  ? "Create your first project to start organizing tasks."
                  : "Try adjusting your search keyword."}
              </p>
            </div>
            {projects.length === 0 ? (
              <Button
                size="sm"
                onClick={() => setActive({ type: "project-create" })}
              >
                <PlusIcon />
                <span>Create Project</span>
              </Button>
            ) : (
              <Button size="sm" variant="outline" onClick={() => setSearch("")}>
                Clear search
              </Button>
            )}
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredProjects.map((project) => (
            <ProjectCard
              key={project.id}
              project={project}
              isAdmin={isAdmin}
            />
          ))}
        </div>
      )}
    </div>
  );
}
