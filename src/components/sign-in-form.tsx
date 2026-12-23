import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { Brand } from "@/components/brand";
import { PasswordInput } from "@/components/password-input";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";

export type AuthMode = "signin" | "signup" | "forgot";
type Audience = "doctor" | "patient";

export function parseAuthMode(s: Record<string, unknown>): { mode?: AuthMode } {
  const m = s["mode"];
  return m === "signup" || m === "forgot" || m === "signin" ? { mode: m } : {};
}

const linkClass = "text-primary underline-offset-4 hover:underline";

/** The sign-in card for one kind of account. An account of the other kind is turned away. */
export function SignInForm({ audience, mode }: { audience: Audience; mode: AuthMode }) {
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState<string | null>(null);
  const here = audience === "doctor" ? "/auth/doctor" : "/auth/patient";
  const other = audience === "doctor" ? "/auth/patient" : "/auth/doctor";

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
        const { data, error } = await supabase.auth.signInWithPassword({ email, password });
        if (error || !data.user) {
          toast.error(
            error && /confirm/i.test(error.message)
              ? "Please confirm your email first. Check your inbox for the confirmation link."
              : "Wrong email or password.",
          );
          return;
        }
        const { data: roles } = await supabase.from("user_roles").select("role").eq("user_id", data.user.id);
        const isDoctor = roles?.some((r) => r.role === "doctor") ?? false;
        const isPatient = roles?.some((r) => r.role === "patient") ?? false;
        // A doctor account that still waits for its invitation has no role yet and may use the doctor page.
        const wrongPage = audience === "doctor" ? isPatient && !isDoctor : !isPatient;
        if (wrongPage) {
          await supabase.auth.signOut();
          toast.error(
            audience === "doctor"
              ? "This is a patient account. Please use the patient sign-in page."
              : "This is not a patient account. Doctors sign in on the doctor sign-in page.",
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

  const title =
    mode === "signin"
      ? audience === "doctor"
        ? "Doctor sign-in"
        : "Patient sign-in"
      : mode === "signup"
        ? "Create a doctor account"
        : "Reset your password";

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
            {mode === "signin" && audience === "doctor" && "For doctors. Sign in to see your patients, appointments and reports."}
            {mode === "signin" && audience === "patient" && "For patients. Use the email and password your doctor gave you."}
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
                <Link to={here}>Back to sign in</Link>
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
                  <PasswordInput
                    id="password"
                    name="password"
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
                    {audience === "doctor" ? (
                      <Link to="/auth/doctor" search={{ mode: "signup" }} className={linkClass}>
                        Create a doctor account
                      </Link>
                    ) : (
                      <span />
                    )}
                    <Link to={here} search={{ mode: "forgot" }} className={linkClass}>
                      Forgot password?
                    </Link>
                  </>
                ) : (
                  <Link to={here} className={linkClass}>
                    Back to sign in
                  </Link>
                )}
              </div>
            </form>
          )}
        </CardContent>
      </Card>
      <p className="mt-4 text-sm text-muted-foreground">
        {audience === "doctor" ? "Are you a patient? " : "Are you a doctor? "}
        <Link to={other} className={linkClass}>
          {audience === "doctor" ? "Go to patient sign-in" : "Go to doctor sign-in"}
        </Link>
      </p>
    </div>
  );
}
