declare module "swagger-ui-dist/swagger-ui-es-bundle.js" {
  type SwaggerUIConfig = {
    url: string;
    domNode: HTMLElement;
    deepLinking?: boolean;
    tryItOutEnabled?: boolean;
    persistAuthorization?: boolean;
  };
  const SwaggerUIBundle: (config: SwaggerUIConfig) => unknown;
  export default SwaggerUIBundle;
}
