import { Link, createFileRoute } from "@tanstack/react-router";
import { ClipboardList, FileText, HeartPulse, ShieldCheck, Stethoscope, Watch } from "lucide-react";
import { Brand } from "@/components/brand";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "AI-Based Healthcare Assistance Platform" },
      {
        name: "description",
        content:
          "One connected place for a doctor's care plan, the patient's daily updates and wearable readings, with AI summaries for the doctor to review.",
      },
      { property: "og:title", content: "AI-Based Healthcare Assistance Platform" },
      {
        property: "og:description",
        content: "Care plans, daily patient updates and AI decision-support reports for doctors, in one place.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Index,
});

const steps = [
  { icon: Stethoscope, title: "Doctor registers the patient", text: "Medical history, diagnosis, prescriptions, diet and activity guidance, follow-up date." },
  { icon: ClipboardList, title: "Patient follows the care plan", text: "Marks each dose taken, missed or delayed and logs symptoms and meals every day." },
  { icon: Watch, title: "Measurements are added", text: "Blood pressure, glucose, heart rate, oxygen, sleep and steps, entered by hand or from a wearable." },
  { icon: HeartPulse, title: "AI compares updates with the plan", text: "Summarises patterns, lists missing information and flags readings that may deserve attention." },
  { icon: FileText, title: "Doctor reviews the report", text: "Every summary sits beside the source readings, units and timestamps, and exports to PDF." },
  { icon: ShieldCheck, title: "Private by role", text: "Doctors see only their own patients. Patients see only their own record." },
];

function Index() {
  return (
    <div className="min-h-screen bg-background">
      <header className="border-b bg-card">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-3">
          <Brand compact />
          <div className="flex gap-2">
            <Button asChild size="sm" variant="outline">
              <Link to="/auth/patient">Patient sign-in</Link>
            </Button>
            <Button asChild size="sm">
              <Link to="/auth/doctor">Doctor sign-in</Link>
            </Button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-4 py-12">
        <h1 className="max-w-3xl text-3xl font-bold tracking-tight sm:text-4xl">AI-Based Healthcare Assistance Platform</h1>
        <p className="mt-4 max-w-2xl text-lg text-muted-foreground">
          Care that continues between clinic visits. The doctor's care plan, the patient's daily updates and wearable
          readings come together in one record, and AI prepares a summary for the doctor to review.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Button asChild size="lg">
            <Link to="/auth/doctor">Doctor sign-in</Link>
          </Button>
          <Button asChild size="lg" variant="outline">
            <Link to="/auth/patient">Patient sign-in</Link>
          </Button>
          <Button asChild size="lg" variant="ghost">
            <Link to="/auth/doctor" search={{ mode: "signup" }}>
              Create a doctor account
            </Link>
          </Button>
        </div>
        <p className="mt-3 text-sm text-muted-foreground">Patients receive their sign-in details from their doctor.</p>

        <h2 className="mt-12 text-xl font-semibold">How it works</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {steps.map((s, i) => (
            <Card key={s.title}>
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center gap-2 text-base">
                  <s.icon className="h-5 w-5 shrink-0 text-primary" />
                  <span>
                    {i + 1}. {s.title}
                  </span>
                </CardTitle>
              </CardHeader>
              <CardContent className="text-sm text-muted-foreground">{s.text}</CardContent>
            </Card>
          ))}
        </div>

        <p className="mt-10 rounded-md border bg-muted p-4 text-sm text-muted-foreground">
          The AI in this platform supports a doctor's review. It does not diagnose, prescribe or change treatment. This
          is a demonstration that uses synthetic data; it is not a medical device.
        </p>
      </main>
    </div>
  );
}
