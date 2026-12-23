import { createFileRoute } from "@tanstack/react-router";
import { SignInForm, parseAuthMode } from "@/components/sign-in-form";

export const Route = createFileRoute("/auth/patient")({
  validateSearch: parseAuthMode,
  head: () => ({
    meta: [
      { title: "Patient sign-in — AI-Based Healthcare Assistance Platform" },
      { name: "description", content: "Sign in as a patient with the details your doctor gave you to follow your care plan." },
      { property: "og:title", content: "Patient sign-in — AI-Based Healthcare Assistance Platform" },
      { property: "og:description", content: "Sign in as a patient with the details your doctor gave you to follow your care plan." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Page,
});

function Page() {
  const { mode = "signin" } = Route.useSearch();
  return <SignInForm audience="patient" mode={mode} />;
}
