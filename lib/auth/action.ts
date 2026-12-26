"use server";

import { redirect } from "next/navigation";
import { auth } from "@/lib/auth/server";
import {
  loginWithEmail,
  registerWithEmail,
  type AuthActionState,
} from "@/lib/auth/schema";

export const loginAction = async (
  _prevState: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> => {
  const result = await loginWithEmail({
    email: formData.get("email"),
    password: formData.get("password"),
  });
  console.log(result)
  if (!result.ok) {
    return {
      error: result.fieldErrors ? undefined : result.error,
      fieldErrors: result.fieldErrors,
    };
  }

  redirect("/dashboard");
};

export const registerAction = async (
  _prevState: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> => {
  const result = await registerWithEmail(
    {
      name: formData.get("name"),
      email: formData.get("email"),
      password: formData.get("password"),
      confirmPassword: formData.get("confirmPassword"),
    },
    { validateConfirmPassword: true },
  );

  if (!result.ok) {
    return {
      error: result.fieldErrors ? undefined : result.error,
      fieldErrors: result.fieldErrors,
    };
  }

  redirect("/dashboard");
};

export const handleGoogleSignIn = async () => {
  const { data, error } = await auth.signIn.social({
    provider: "google",
    callbackURL: "/dashboard",
  });

  if (error) {
    console.error("Google sign-in error:", error);
    return;
  }

  if (data?.url) {
    redirect(data.url);
  }
};

export const handleGitHubSignIn = async () => {
  const { data, error } = await auth.signIn.social({
    provider: "github",
    callbackURL: "/dashboard",
  });

  if (error) {
    console.error("Github sign-in error:", error);
    return;
  }

  if (data?.url) {
    redirect(data.url);
  }
};

export const logoutAction = async () => {
  await auth.signOut();
  redirect("/login");
};
