import { createFileRoute, redirect } from "@tanstack/react-router";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { pageMeta } from "@/lib/seo";

export const Route = createFileRoute("/_authenticated/waiting")({
  head: () => pageMeta("Waiting for an invitation", "Your account has no access yet."),
  beforeLoad: ({ context }) => {
    if (context.role !== "none") throw redirect({ to: "/dashboard" });
  },
  component: WaitingPage,
});

function WaitingPage() {
  const { email } = Route.useRouteContext();
  return (
    <Card className="mx-auto max-w-xl">
      <CardHeader>
        <CardTitle>
          <h1 className="text-xl">Waiting for an invitation</h1>
        </CardTitle>
        <CardDescription>Your account ({email}) has no access yet.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3 text-sm">
        <p>
          Doctor accounts are by invitation only. Ask a doctor who already uses the platform to invite this email
          address from their dashboard, then sign in again.
        </p>
        <p className="text-muted-foreground">
          If you are a patient, your doctor creates your account and gives you your sign-in details.
        </p>
      </CardContent>
    </Card>
  );
}
