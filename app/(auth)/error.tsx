"use client";

import { WarningCircleIcon } from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export default function AuthenticatedError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="mx-auto flex w-full max-w-md flex-1 items-center justify-center py-12">
      <Card size="sm" className="w-full border border-border">
        <CardContent className="flex flex-col items-center gap-3 py-8 text-center">
          <WarningCircleIcon className="size-10 text-destructive" />
          <h2 className="font-heading text-base font-semibold tracking-wider uppercase">
            Something went wrong
          </h2>
          <p className="text-sm text-muted-foreground">
            {error.message || "Unable to load this page. Please try again."}
          </p>
          <Button size="sm" onClick={reset}>
            Try Again
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
