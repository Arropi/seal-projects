import { z } from "zod";
import { loginSchema, registerSchema } from "@/lib/auth/schema";
import {
  addMemberSchema,
  createProjectSchema,
  updateProjectSchema,
} from "@/lib/services/projects";
import { createTaskSchema, updateTaskSchema } from "@/lib/services/tasks";
import { updateUserRoleSchema } from "@/lib/services/users";

const presignAttachmentSchema = z.object({
  projectSlug: z.string().min(1),
  fileName: z.string().min(1),
  contentType: z.enum([
    "application/pdf",
    "image/png",
    "image/jpeg",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ]),
  size: z.number().int().positive().max(2 * 1024 * 1024),
});

function toOpenApiSchema(schema: z.ZodType) {
  const json = z.toJSONSchema(schema, {
    target: "openapi-3.0",
    unrepresentable: "any",
  }) as Record<string, unknown>;
  delete json.$schema;
  return json;
}

const errorResponses = {
  "400": {
    description: "Validation or bad request error",
    content: {
      "application/json": {
        schema: { $ref: "#/components/schemas/ErrorResponse" },
      },
    },
  },
  "401": {
    description: "Unauthorized — login required",
    content: {
      "application/json": {
        schema: { $ref: "#/components/schemas/ErrorResponse" },
      },
    },
  },
  "403": {
    description: "Forbidden — insufficient role or project access",
    content: {
      "application/json": {
        schema: { $ref: "#/components/schemas/ErrorResponse" },
      },
    },
  },
  "404": {
    description: "Resource not found",
    content: {
      "application/json": {
        schema: { $ref: "#/components/schemas/ErrorResponse" },
      },
    },
  },
};

const jsonBody = (ref: string) => ({
  required: true,
  content: {
    "application/json": {
      schema: { $ref: `#/components/schemas/${ref}` },
    },
  },
});

const cookieSecurity = [{ cookieAuth: [] }];

export function getOpenApiDocument() {
  return {
    openapi: "3.0.3",
    info: {
      title: "Seal Project API",
      version: "1.0.0",
      description:
        "REST API for Seal Project (Auth, Projects, Members, Tasks, Neon Object Storage Attachments, and Admin User Management). Call `POST /api/auth/login` first to set the session cookie in your browser, then use **Try it out** on protected endpoints.",
    },
    servers: [{ url: "/" }],
    tags: [
      { name: "Auth", description: "Email & password authentication (Neon Auth)" },
      { name: "Projects", description: "Project CRUD (Member: own/joined, Admin: all)" },
      { name: "Members", description: "Project collaborators (Owner & Admin)" },
      { name: "Tasks", description: "Task management, search/filter & status logs" },
      { name: "Attachments", description: "Neon Object Storage private S3 presigned URLs (max 2 MB, PDF/PNG/JPG/DOCX)" },
      { name: "Users", description: "Admin-only user role & account management" },
    ],
    components: {
      securitySchemes: {
        cookieAuth: {
          type: "apiKey",
          in: "cookie",
          name: "__Secure-neon-auth.session_token",
        },
      },
      schemas: {
        ErrorResponse: {
          type: "object",
          properties: {
            error: { type: "string" },
            fieldErrors: {
              type: "object",
              additionalProperties: {
                type: "array",
                items: { type: "string" },
              },
            },
          },
          required: ["error"],
        },
        LoginRequest: toOpenApiSchema(loginSchema),
        RegisterRequest: toOpenApiSchema(registerSchema),
        CreateProjectRequest: toOpenApiSchema(createProjectSchema),
        UpdateProjectRequest: toOpenApiSchema(updateProjectSchema),
        AddMemberRequest: toOpenApiSchema(addMemberSchema),
        CreateTaskRequest: toOpenApiSchema(createTaskSchema),
        UpdateTaskRequest: toOpenApiSchema(updateTaskSchema),
        PresignAttachmentRequest: toOpenApiSchema(presignAttachmentSchema),
        UpdateUserRoleRequest: toOpenApiSchema(updateUserRoleSchema),
      },
    },
    paths: {
      "/api/auth/login": {
        post: {
          tags: ["Auth"],
          summary: "Sign in with email & password",
          requestBody: jsonBody("LoginRequest"),
          responses: {
            "200": { description: "Signed in; session cookies set" },
            "400": errorResponses["400"],
            "401": errorResponses["401"],
          },
        },
      },
      "/api/auth/register": {
        post: {
          tags: ["Auth"],
          summary: "Register a new account with email & password",
          requestBody: jsonBody("RegisterRequest"),
          responses: {
            "201": { description: "Account created; session cookies set" },
            "400": errorResponses["400"],
          },
        },
      },
      "/api/projects": {
        get: {
          tags: ["Projects"],
          summary: "List accessible projects",
          security: cookieSecurity,
          responses: {
            "200": { description: "Array of project summaries" },
            "401": errorResponses["401"],
          },
        },
        post: {
          tags: ["Projects"],
          summary: "Create a new project",
          security: cookieSecurity,
          requestBody: jsonBody("CreateProjectRequest"),
          responses: {
            "201": { description: "Project created" },
            "400": errorResponses["400"],
            "401": errorResponses["401"],
          },
        },
      },
      "/api/projects/{slug}": {
        parameters: [
          {
            name: "slug",
            in: "path",
            required: true,
            schema: { type: "string" },
          },
        ],
        get: {
          tags: ["Projects"],
          summary: "Get project detail, team, and tasks",
          security: cookieSecurity,
          responses: {
            "200": { description: "Project detail payload" },
            "401": errorResponses["401"],
            "403": errorResponses["403"],
            "404": errorResponses["404"],
          },
        },
        patch: {
          tags: ["Projects"],
          summary: "Update project name (Owner or Admin)",
          security: cookieSecurity,
          requestBody: jsonBody("UpdateProjectRequest"),
          responses: {
            "200": { description: "Project updated" },
            "400": errorResponses["400"],
            "401": errorResponses["401"],
            "403": errorResponses["403"],
            "404": errorResponses["404"],
          },
        },
        delete: {
          tags: ["Projects"],
          summary: "Delete project (Owner or Admin)",
          security: cookieSecurity,
          responses: {
            "200": { description: "Project deleted" },
            "401": errorResponses["401"],
            "403": errorResponses["403"],
            "404": errorResponses["404"],
          },
        },
      },
      "/api/projects/{slug}/members": {
        parameters: [
          {
            name: "slug",
            in: "path",
            required: true,
            schema: { type: "string" },
          },
        ],
        get: {
          tags: ["Members"],
          summary: "List project owner and members",
          security: cookieSecurity,
          responses: {
            "200": { description: "Array of project people" },
            "401": errorResponses["401"],
            "403": errorResponses["403"],
            "404": errorResponses["404"],
          },
        },
        post: {
          tags: ["Members"],
          summary: "Add project member by email (Owner or Admin)",
          security: cookieSecurity,
          requestBody: jsonBody("AddMemberRequest"),
          responses: {
            "201": { description: "Member added" },
            "400": errorResponses["400"],
            "401": errorResponses["401"],
            "403": errorResponses["403"],
            "404": errorResponses["404"],
            "409": { description: "User is already owner or member" },
          },
        },
      },
      "/api/projects/{slug}/members/{userId}": {
        parameters: [
          {
            name: "slug",
            in: "path",
            required: true,
            schema: { type: "string" },
          },
          {
            name: "userId",
            in: "path",
            required: true,
            schema: { type: "string", format: "uuid" },
          },
        ],
        delete: {
          tags: ["Members"],
          summary: "Remove member from project (Owner or Admin)",
          security: cookieSecurity,
          responses: {
            "200": { description: "Member removed" },
            "400": errorResponses["400"],
            "401": errorResponses["401"],
            "403": errorResponses["403"],
            "404": errorResponses["404"],
          },
        },
      },
      "/api/projects/{slug}/tasks": {
        parameters: [
          {
            name: "slug",
            in: "path",
            required: true,
            schema: { type: "string" },
          },
        ],
        get: {
          tags: ["Tasks"],
          summary: "List project tasks with optional search & filters",
          security: cookieSecurity,
          parameters: [
            {
              name: "q",
              in: "query",
              required: false,
              schema: { type: "string" },
              description: "Search title or description",
            },
            {
              name: "status",
              in: "query",
              required: false,
              schema: {
                type: "string",
                enum: ["all", "To Do", "In Progress", "Done"],
              },
            },
            {
              name: "assignee",
              in: "query",
              required: false,
              schema: { type: "string" },
              description: "User UUID, 'unassigned', or 'all'",
            },
          ],
          responses: {
            "200": { description: "Array of filtered tasks" },
            "401": errorResponses["401"],
            "403": errorResponses["403"],
            "404": errorResponses["404"],
          },
        },
        post: {
          tags: ["Tasks"],
          summary: "Create a task in project",
          security: cookieSecurity,
          requestBody: jsonBody("CreateTaskRequest"),
          responses: {
            "201": { description: "Task created with initial status log" },
            "400": errorResponses["400"],
            "401": errorResponses["401"],
            "403": errorResponses["403"],
            "404": errorResponses["404"],
          },
        },
      },
      "/api/tasks/{id}": {
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "integer" },
          },
        ],
        get: {
          tags: ["Tasks"],
          summary: "Get task detail with assignees and status logs",
          security: cookieSecurity,
          responses: {
            "200": { description: "Task detail" },
            "400": errorResponses["400"],
            "401": errorResponses["401"],
            "403": errorResponses["403"],
            "404": errorResponses["404"],
          },
        },
        patch: {
          tags: ["Tasks"],
          summary: "Update task (logs status change automatically)",
          security: cookieSecurity,
          requestBody: jsonBody("UpdateTaskRequest"),
          responses: {
            "200": { description: "Task updated" },
            "400": errorResponses["400"],
            "401": errorResponses["401"],
            "403": errorResponses["403"],
            "404": errorResponses["404"],
          },
        },
        delete: {
          tags: ["Tasks"],
          summary: "Delete task",
          security: cookieSecurity,
          responses: {
            "200": { description: "Task deleted" },
            "400": errorResponses["400"],
            "401": errorResponses["401"],
            "403": errorResponses["403"],
            "404": errorResponses["404"],
          },
        },
      },
      "/api/attachments/presign": {
        post: {
          tags: ["Attachments"],
          summary: "Generate presigned S3 PUT URL for Neon Object Storage",
          security: cookieSecurity,
          requestBody: jsonBody("PresignAttachmentRequest"),
          responses: {
            "200": { description: "Presigned uploadUrl, object key, and safe fileName" },
            "400": errorResponses["400"],
            "401": errorResponses["401"],
            "403": errorResponses["403"],
            "503": { description: "Storage environment variables not configured" },
          },
        },
      },
      "/api/attachments/{taskId}": {
        parameters: [
          {
            name: "taskId",
            in: "path",
            required: true,
            schema: { type: "integer" },
          },
        ],
        get: {
          tags: ["Attachments"],
          summary: "Download or get presigned GET URL for a task attachment",
          security: cookieSecurity,
          parameters: [
            {
              name: "mode",
              in: "query",
              required: false,
              schema: { type: "string", enum: ["json"] },
              description: "Pass mode=json to receive signed URL JSON instead of 307 redirect",
            },
          ],
          responses: {
            "200": { description: "Signed download URL (when mode=json)" },
            "307": { description: "Redirect to presigned S3 GET URL" },
            "401": errorResponses["401"],
            "403": errorResponses["403"],
            "404": errorResponses["404"],
          },
        },
      },
      "/api/users": {
        get: {
          tags: ["Users"],
          summary: "List all users (Admin only)",
          security: cookieSecurity,
          responses: {
            "200": { description: "Array of users with project counts" },
            "401": errorResponses["401"],
            "403": errorResponses["403"],
          },
        },
      },
      "/api/users/{id}": {
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "string", format: "uuid" },
          },
        ],
        patch: {
          tags: ["Users"],
          summary: "Change user role (Admin only; cannot change self)",
          security: cookieSecurity,
          requestBody: jsonBody("UpdateUserRoleRequest"),
          responses: {
            "200": { description: "User role updated" },
            "400": errorResponses["400"],
            "401": errorResponses["401"],
            "403": errorResponses["403"],
            "404": errorResponses["404"],
          },
        },
        delete: {
          tags: ["Users"],
          summary: "Delete user and cascade-owned projects (Admin only; cannot delete self)",
          security: cookieSecurity,
          responses: {
            "200": { description: "User deleted" },
            "400": errorResponses["400"],
            "401": errorResponses["401"],
            "403": errorResponses["403"],
            "404": errorResponses["404"],
          },
        },
      },
    },
  };
}
