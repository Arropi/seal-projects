import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeftIcon, FileCodeIcon } from "@phosphor-icons/react/dist/ssr";
import { Button } from "@/components/ui/button";
import { SwaggerViewer } from "@/modules/docs/swagger-viewer";

export const metadata: Metadata = {
  title: "API Documentation | Seal Project",
  description: "Interactive Swagger / OpenAPI documentation for Seal Project.",
};

export default function ApiDocsPage() {
  return (
    <div className="flex min-h-svh flex-col bg-background">
      <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-border bg-background/95 px-4 backdrop-blur-xs md:px-6">
        <div className="flex items-center gap-3">
          <Button
            size="sm"
            variant="ghost"
            render={<Link href="/dashboard" />}
          >
            <ArrowLeftIcon />
            <span>Dashboard</span>
          </Button>
          <span className="font-heading text-sm font-semibold tracking-wider uppercase">
            API Documentation
          </span>
        </div>

        <Button
          size="sm"
          variant="outline"
          render={
            <a
              href="/api/openapi.json"
              target="_blank"
              rel="noopener noreferrer"
            />
          }
        >
          <FileCodeIcon />
          <span>openapi.json</span>
        </Button>
      </header>

      <main className="flex-1">
        <SwaggerViewer />
      </main>
    </div>
  );
}
