import { useEffect } from "react";
import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { Stethoscope, UserRound } from "lucide-react";
import { Brand } from "@/components/brand";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/auth/")({
  head: () => ({
    meta: [
      { title: "Sign in — AI-Based Healthcare Assistance Platform" },
      { name: "description", content: "Choose the doctor or the patient sign-in page." },
      { property: "og:title", content: "Sign in — AI-Based Healthcare Assistance Platform" },
      { property: "og:description", content: "Choose the doctor or the patient sign-in page." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ChooseSignIn,
});

const choices = [
  { to: "/auth/doctor", icon: Stethoscope, title: "I'm a doctor", text: "See your patients, care plans, appointments and reports." },
  { to: "/auth/patient", icon: UserRound, title: "I'm a patient", text: "Follow your care plan and record your day. Your doctor gives you your sign-in details." },
] as const;

function ChooseSignIn() {
  const navigate = useNavigate();
  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => {
      if (data.session) void navigate({ to: "/dashboard", replace: true });
    });
  }, [navigate]);

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background px-4 py-10">
      <Link to="/" className="mb-6">
        <Brand />
      </Link>
      <h1 className="text-xl font-semibold">How would you like to sign in?</h1>
      <div className="mt-6 grid w-full max-w-2xl gap-4 sm:grid-cols-2">
        {choices.map((c) => (
          <Link key={c.to} to={c.to} className="rounded-xl focus-visible:outline-2 focus-visible:outline-ring">
            <Card className="h-full transition-colors hover:border-primary">
              <CardHeader>
                <c.icon className="h-8 w-8 text-primary" />
                <CardTitle className="text-lg">{c.title}</CardTitle>
                <CardDescription>{c.text}</CardDescription>
              </CardHeader>
            </Card>
          </Link>
        ))}
      </div>
    </div>
  );
}
