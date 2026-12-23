import { createFileRoute } from "@tanstack/react-router";
import { SignInForm, parseAuthMode } from "@/components/sign-in-form";

export const Route = createFileRoute("/auth/doctor")({
  validateSearch: parseAuthMode,
  head: () => ({
    meta: [
      { title: "Doctor sign-in — AI-Based Healthcare Assistance Platform" },
      { name: "description", content: "Sign in as a doctor to see your patients, appointments and reports. Invited doctors create their account here." },
      { property: "og:title", content: "Doctor sign-in — AI-Based Healthcare Assistance Platform" },
      { property: "og:description", content: "Sign in as a doctor to see your patients, appointments and reports. Invited doctors create their account here." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Page,
});

function Page() {
  const { mode = "signin" } = Route.useSearch();
  return <SignInForm audience="doctor" mode={mode} />;
}
