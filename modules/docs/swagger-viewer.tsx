"use client";

import { useEffect, useRef } from "react";
import "swagger-ui-dist/swagger-ui.css";

export function SwaggerViewer({ url = "/api/openapi.json" }: { url?: string }) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const node = containerRef.current;
    if (!node) return;

    let cancelled = false;

    void import("swagger-ui-dist/swagger-ui-es-bundle.js").then(
      ({ default: SwaggerUIBundle }) => {
        if (cancelled || !node) return;
        SwaggerUIBundle({
          url,
          domNode: node,
          deepLinking: true,
          tryItOutEnabled: true,
          persistAuthorization: true,
        });
      },
    );

    return () => {
      cancelled = true;
      node.replaceChildren();
    };
  }, [url]);

  return <div ref={containerRef} className="bg-white" />;
}
