"use server";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth/server";

export const handleGoogleSignIn = async () => {
  const {data, error} = await auth.signIn.social({
      provider: 'google',
      callbackURL: '/'
    })

    if (error) {
    console.error(`Google sign-in error:`, error);
    return;
  }

  if (data?.url) {
    redirect(data.url);
  }
};

export const handleGitHubSignIn = async () => {
  const { data, error } = await auth.signIn.social({
    provider: "github",
    callbackURL: "/",
  });

  if (error) {
    console.error(`Github sign-in error:`, error);
    return;
  }

  if (data?.url) {
    redirect(data.url);
  }
};
