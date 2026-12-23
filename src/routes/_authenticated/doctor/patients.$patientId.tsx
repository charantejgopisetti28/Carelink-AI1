import { useMemo } from "react";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Link, createFileRoute } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { AdherenceChart } from "@/components/adherence-chart";
import { DailyLogs, MeasurementsTable } from "@/components/daily-logs";
import { CarePlanPanel } from "@/components/doctor/care-plan-panel";
import { DeletePatientDialog, EditPatientDialog } from "@/components/doctor/patient-dialogs";
import { ReportsPanel } from "@/components/doctor/reports-panel";
import { RouteError, RouteNotFound, RoutePending } from "@/components/route-states";
import { SeverityBadge } from "@/components/status-badges";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { VitalsCharts } from "@/components/vitals-charts";
import { computeStats } from "@/lib/analysis";
import { ageFrom, daysAgoStr, formatDate, todayStr } from "@/lib/dates";
import { activePlan } from "@/lib/patient-data";
import { DEFAULT_DAYS, patientBundleQuery, patientReportsQuery } from "@/lib/queries";
import { pageMeta } from "@/lib/seo";

const TABS = ["overview", "plan", "logs", "vitals", "reports"] as const;
type Tab = (typeof TABS)[number];
const isTab = (v: unknown): v is Tab => typeof v === "string" && (TABS as readonly string[]).includes(v);

export const Route = createFileRoute("/_authenticated/doctor/patients/$patientId")({
  validateSearch: (s: Record<string, unknown>): { tab?: Tab } => {
    const t = s["tab"];
    return isTab(t) ? { tab: t } : {};
  },
  head: () => pageMeta("Patient record", "Care plan, daily entries, measurements and AI reports for one patient."),
  loader: async ({ context, params }) => {
    await Promise.all([
      context.queryClient.ensureQueryData(patientBundleQuery(params.patientId)),
      context.queryClient.ensureQueryData(patientReportsQuery(params.patientId)),
    ]);
  },
  component: PatientDetail,
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
  pendingComponent: RoutePending,
});

function Field({ label, value }: { label: string; value: string | null | undefined }) {
  return (
    <div>
      <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 whitespace-pre-wrap text-sm">{value || "—"}</dd>
    </div>
  );
}

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <Card>
      <CardContent className="p-4">
        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</p>
        <p className="mt-1 text-2xl font-semibold">{value}</p>
        {hint && <p className="mt-0.5 text-xs text-muted-foreground">{hint}</p>}
      </CardContent>
    </Card>
  );
}

function PatientDetail() {
  const { patientId } = Route.useParams();
  const { tab = "overview" } = Route.useSearch();
  const { userId } = Route.useRouteContext();
  const navigate = Route.useNavigate();
  const { data: bundle } = useSuspenseQuery(patientBundleQuery(patientId));
  const p = bundle.patient;
  const plan = activePlan(bundle);
  const stats = useMemo(() => computeStats(bundle, daysAgoStr(DEFAULT_DAYS - 1), todayStr()), [bundle]);
  const age = ageFrom(p.date_of_birth);

  return (
    <div className="space-y-6">
      <div>
        <Button asChild variant="ghost" size="sm" className="-ml-2 mb-2">
          <Link to="/doctor">
            <ArrowLeft className="h-4 w-4" /> All patients
          </Link>
        </Button>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-2xl font-bold tracking-tight">
              {p.full_name} {p.is_demo && <Badge variant="outline">Demo</Badge>}
            </h1>
            <p className="text-sm text-muted-foreground">
              {[age != null ? `${age} years` : null, p.sex, p.diagnosis || null].filter(Boolean).join(" · ") || "No details recorded"}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <EditPatientDialog patient={p}>
              <Button variant="outline" size="sm">
                Edit patient record
              </Button>
            </EditPatientDialog>
            <DeletePatientDialog patient={p}>
              <Button variant="outline" size="sm" className="text-destructive">
                Delete patient
              </Button>
            </DeletePatientDialog>
          </div>
        </div>
      </div>

      <Tabs
        value={tab}
        onValueChange={(v) => void navigate({ to: ".", search: { tab: isTab(v) ? v : "overview" }, replace: true })}
      >
        <TabsList className="h-auto flex-wrap justify-start">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="plan">Care plan</TabsTrigger>
          <TabsTrigger value="logs">Daily entries</TabsTrigger>
          <TabsTrigger value="vitals">Measurements</TabsTrigger>
          <TabsTrigger value="reports">AI reports</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Stat
              label="Doses recorded as taken"
              value={stats.adherence.adherencePct != null ? `${stats.adherence.adherencePct}%` : "—"}
              hint={`${stats.adherence.taken + stats.adherence.delayed} of ${stats.adherence.expected} in the last ${DEFAULT_DAYS} days`}
            />
            <Stat label="Missed doses" value={String(stats.adherence.missed)} hint={`${stats.adherence.unlogged} with no entry`} />
            <Stat label="Symptom entries" value={String(stats.symptoms.entries)} hint={stats.symptoms.maxSeverity != null ? `Highest severity ${stats.symptoms.maxSeverity}/10` : "None logged"} />
            <Stat label="Next follow-up" value={plan?.follow_up_date ? formatDate(plan.follow_up_date) : "—"} hint={plan ? plan.title : "No active care plan"} />
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Entries that may deserve attention</CardTitle>
              <CardDescription>
                Counted directly from the last {DEFAULT_DAYS} days of entries against the care-plan targets. These are
                not diagnoses.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {stats.flags.length === 0 ? (
                <p className="text-sm text-muted-foreground">Nothing outside the care-plan targets in this period.</p>
              ) : (
                <ul className="space-y-3">
                  {stats.flags.map((f) => (
                    <li key={f.title} className="flex flex-wrap items-start gap-2 text-sm">
                      <SeverityBadge severity={f.severity} />
                      <span className="min-w-0 flex-1">
                        <span className="font-medium">{f.title}</span>
                        <span className="block text-muted-foreground">{f.evidence}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Medication doses by day</CardTitle>
            </CardHeader>
            <CardContent>
              {stats.adherence.expected === 0 ? (
                <p className="text-sm text-muted-foreground">No doses were scheduled in this period.</p>
              ) : (
                <AdherenceChart perDay={stats.adherence.perDay} />
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Medical record</CardTitle>
            </CardHeader>
            <CardContent>
              <dl className="grid gap-4 sm:grid-cols-2">
                <Field label="Date of birth" value={p.date_of_birth ? formatDate(p.date_of_birth) : ""} />
                <Field label="Blood group" value={p.blood_group} />
                <Field label="Diagnosis" value={p.diagnosis} />
                <Field label="Chronic conditions" value={p.chronic_conditions} />
                <Field label="Allergies" value={p.allergies} />
                <Field label="Emergency contact" value={p.emergency_contact} />
                <Field label="Phone" value={p.phone} />
                <Field label="Sign-in email" value={p.email} />
                <div className="sm:col-span-2">
                  <Field label="Medical history" value={p.medical_history} />
                </div>
              </dl>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="plan">
          <CarePlanPanel bundle={bundle} doctorId={userId} />
        </TabsContent>

        <TabsContent value="logs">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">What the patient entered</CardTitle>
              <CardDescription>Last {DEFAULT_DAYS} days.</CardDescription>
            </CardHeader>
            <CardContent>
              <DailyLogs bundle={bundle} />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="vitals" className="space-y-6">
          <VitalsCharts measurements={bundle.measurements} plan={plan} />
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">All readings</CardTitle>
              <CardDescription>Last {DEFAULT_DAYS} days, newest first. Wearable readings may be inaccurate.</CardDescription>
            </CardHeader>
            <CardContent>
              <MeasurementsTable measurements={bundle.measurements} />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="reports">
          <ReportsPanel patientId={patientId} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
