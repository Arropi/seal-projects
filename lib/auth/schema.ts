import { z } from "zod";
import { auth } from "@/lib/auth/server";

export const loginSchema = z.object({
  email: z.email("Invalid email address"),
  password: z.string().min(1, "Password is required"),
});

export const registerSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters"),
  email: z.email("Invalid email address"),
  password: z.string().min(8, "Password must be at least 8 characters"),
});

export const registerFormSchema = registerSchema
  .extend({
    confirmPassword: z.string().min(1, "Please confirm your password"),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

export type AuthActionState = {
  error?: string;
  fieldErrors?: Record<string, string[] | undefined>;
};

export type AuthServiceResult<T = unknown> =
  | { ok: true; status: number; data: T }
  | {
      ok: false;
      status: number;
      error: string;
      fieldErrors?: Record<string, string[] | undefined>;
    };

export async function loginWithEmail(input: unknown): Promise<AuthServiceResult> {
  const parsed = loginSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      status: 400,
      error: "Validation failed",
      fieldErrors: z.flattenError(parsed.error).fieldErrors,
    };
  }

  const { data, error } = await auth.signIn.email(parsed.data);
  if (error) {
    return {
      ok: false,
      status: error.status || 401,
      error: error.message || "Invalid email or password",
    };
  }

  return { ok: true, status: 200, data };
}

export async function registerWithEmail(
  input: unknown,
  { validateConfirmPassword = false } = {},
): Promise<AuthServiceResult> {
  const schema = validateConfirmPassword ? registerFormSchema : registerSchema;
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      status: 400,
      error: "Validation failed",
      fieldErrors: z.flattenError(parsed.error).fieldErrors,
    };
  }

  const { name, email, password } = parsed.data;
  const { data, error } = await auth.signUp.email({ name, email, password });
  if (error) {
    return {
      ok: false,
      status: error.status || 400,
      error: error.message || "Registration failed",
    };
  }

  return { ok: true, status: 201, data };
}
