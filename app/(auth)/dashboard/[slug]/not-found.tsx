import Link from "next/link";
import { FolderDashedIcon } from "@phosphor-icons/react/dist/ssr";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export default function ProjectNotFound() {
  return (
    <div className="mx-auto flex w-full max-w-md flex-1 items-center justify-center py-12">
      <Card size="sm" className="w-full border border-border">
        <CardContent className="flex flex-col items-center gap-3 py-8 text-center">
          <FolderDashedIcon className="size-10 text-muted-foreground" />
          <h2 className="font-heading text-base font-semibold tracking-wider uppercase">
            Project Not Found
          </h2>
          <p className="text-sm text-muted-foreground">
            The project you are looking for does not exist or has been deleted.
          </p>
          <Button size="sm" render={<Link href="/dashboard" />}>
            Back to Projects
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
