"use client";

import { memo } from "react";
import Link from "next/link";
import {
  ArrowRightIcon,
  PencilSimpleIcon,
  TrashIcon,
  UsersIcon,
} from "@phosphor-icons/react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { ProjectSummary } from "@/lib/services/projects";
import { useWorkspaceModal } from "@/modules/layout/workspace-modal-context";

export const ProjectCard = memo(function ProjectCard({
  project,
  isAdmin,
}: {
  project: ProjectSummary;
  isAdmin: boolean;
}) {
  const setActive = useWorkspaceModal();

  return (
    <Card
      size="sm"
      className="justify-between border border-border [content-visibility:auto] [contain-intrinsic-size:auto_170px]"
    >
      <CardHeader>
        <CardTitle className="truncate text-base">
          <Link href={`/dashboard/${project.slug}`} className="hover:underline">
            {project.name}
          </Link>
        </CardTitle>
        <CardDescription className="truncate">
          Owner: {project.ownerName}
        </CardDescription>
        <CardAction>
          <Badge variant={project.isOwner ? "default" : "secondary"}>
            {project.isOwner ? "Owner" : isAdmin ? "Admin" : "Member"}
          </Badge>
        </CardAction>
      </CardHeader>

      <CardContent className="flex items-center justify-between text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1">
          <UsersIcon className="size-3.5" />
          {project.memberCount}{" "}
          {project.memberCount === 1 ? "person" : "people"}
        </span>
        <span>
          {project.doneTaskCount}/{project.taskCount} tasks done
        </span>
      </CardContent>

      <CardFooter className="justify-between gap-2 border-t border-border pt-3">
        <Button
          size="xs"
          variant="ghost"
          render={<Link href={`/dashboard/${project.slug}`} />}
        >
          <span>Open Board</span>
          <ArrowRightIcon />
        </Button>

        {project.canManage ? (
          <div className="flex items-center gap-1">
            <Button
              size="icon-xs"
              variant="ghost"
              aria-label={`Edit ${project.name}`}
              onClick={() => setActive({ type: "project-edit", project })}
            >
              <PencilSimpleIcon />
            </Button>
            <Button
              size="icon-xs"
              variant="ghost"
              aria-label={`Delete ${project.name}`}
              className="text-destructive hover:text-destructive"
              onClick={() => setActive({ type: "project-delete", project })}
            >
              <TrashIcon />
            </Button>
          </div>
        ) : null}
      </CardFooter>
    </Card>
  );
});
