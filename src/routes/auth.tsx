import { useEffect, useState, type FormEvent } from "react";
import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { Brand } from "@/components/brand";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";

type Mode = "signin" | "signup" | "forgot";

export const Route = createFileRoute("/auth")({
  validateSearch: (s: Record<string, unknown>): { mode?: Mode } => {
    const m = s["mode"];
    return m === "signup" || m === "forgot" || m === "signin" ? { mode: m } : {};
  },
  head: () => ({
    meta: [
      { title: "Sign in — AI-Based Healthcare Assistance Platform" },
      { name: "description", content: "Sign in as a doctor or patient. Invited doctors can create their account here." },
      { property: "og:title", content: "Sign in — AI-Based Healthcare Assistance Platform" },
      { property: "og:description", content: "Sign in as a doctor or patient. Invited doctors can create their account here." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const search = Route.useSearch();
  const mode: Mode = search.mode ?? "signin";
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState<string | null>(null);

  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => {
      if (data.session) void navigate({ to: "/dashboard", replace: true });
    });
  }, [navigate]);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const email = String(form.get("email") ?? "").trim().toLowerCase();
    const password = String(form.get("password") ?? "");
    const fullName = String(form.get("fullName") ?? "").trim();
    if (!email) return;
    setBusy(true);
    try {
      if (mode === "signin") {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) {
          toast.error(
            /confirm/i.test(error.message)
              ? "Please confirm your email first. Check your inbox for the confirmation link."
              : "Wrong email or password.",
          );
          return;
        }
        void navigate({ to: "/dashboard" });
      } else if (mode === "signup") {
        if (fullName.length < 2) {
          toast.error("Enter your full name.");
          return;
        }
        if (password.length < 8) {
          toast.error("Use a password with at least 8 characters.");
          return;
        }
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: window.location.origin, data: { full_name: fullName } },
        });
        if (error) {
          toast.error(/registered|exists/i.test(error.message) ? "An account with this email already exists." : error.message);
          return;
        }
        if (data.session) void navigate({ to: "/dashboard" });
        else setSent(`We sent a confirmation link to ${email}. Open it, then sign in here.`);
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: `${window.location.origin}/reset-password`,
        });
        if (error) {
          toast.error("The reset email could not be sent. Try again in a few minutes.");
          return;
        }
        setSent(`If an account exists for ${email}, a password reset link is on its way.`);
      }
    } finally {
      setBusy(false);
    }
  }

  const title = mode === "signin" ? "Sign in" : mode === "signup" ? "Create a doctor account" : "Reset your password";

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background px-4 py-10">
      <Link to="/" className="mb-6">
        <Brand />
      </Link>
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle>
            <h1 className="text-xl">{title}</h1>
          </CardTitle>
          <CardDescription>
            {mode === "signin" && "Doctors and patients sign in here. Patients get their details from their doctor."}
            {mode === "signup" && "For doctors invited by a colleague. Sign up with the email address they invited; other accounts get no access."}
            {mode === "forgot" && "Enter your email and we'll send you a link to set a new password."}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {sent ? (
            <div className="space-y-4">
              <p role="status" className="rounded-md border bg-muted p-3 text-sm">
                {sent}
              </p>
              <Button asChild variant="outline" className="w-full" onClick={() => setSent(null)}>
                <Link to="/auth">Back to sign in</Link>
              </Button>
            </div>
          ) : (
            <form onSubmit={(e) => void onSubmit(e)} className="space-y-4">
              {mode === "signup" && (
                <div className="space-y-1.5">
                  <Label htmlFor="fullName">Full name</Label>
                  <Input id="fullName" name="fullName" autoComplete="name" placeholder="Dr. Meera Nair" required maxLength={120} />
                </div>
              )}
              <div className="space-y-1.5">
                <Label htmlFor="email">Email</Label>
                <Input id="email" name="email" type="email" autoComplete="email" required maxLength={255} />
              </div>
              {mode !== "forgot" && (
                <div className="space-y-1.5">
                  <Label htmlFor="password">Password</Label>
                  <Input
                    id="password"
                    name="password"
                    type="password"
                    autoComplete={mode === "signin" ? "current-password" : "new-password"}
                    required
                    minLength={mode === "signup" ? 8 : 1}
                    maxLength={72}
                  />
                </div>
              )}
              <Button type="submit" className="w-full" disabled={busy}>
                {busy ? "Please wait…" : mode === "signin" ? "Sign in" : mode === "signup" ? "Create account" : "Send reset link"}
              </Button>
              <div className="flex flex-wrap justify-between gap-2 text-sm">
                {mode === "signin" ? (
                  <>
                    <Link to="/auth" search={{ mode: "signup" }} className="text-primary underline-offset-4 hover:underline">
                      Create a doctor account
                    </Link>
                    <Link to="/auth" search={{ mode: "forgot" }} className="text-primary underline-offset-4 hover:underline">
                      Forgot password?
                    </Link>
                  </>
                ) : (
                  <Link to="/auth" className="text-primary underline-offset-4 hover:underline">
                    Back to sign in
                  </Link>
                )}
              </div>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
