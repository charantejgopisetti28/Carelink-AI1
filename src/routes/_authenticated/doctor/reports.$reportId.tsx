import { useEffect, useState } from "react";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { Link, createFileRoute } from "@tanstack/react-router";
import { ArrowLeft, CheckCircle2, Download } from "lucide-react";
import { toast } from "sonner";
import { AdherenceChart } from "@/components/adherence-chart";
import { DailyLogs, MeasurementsTable } from "@/components/daily-logs";
import { RouteError, RouteNotFound, RoutePending } from "@/components/route-states";
import { SeverityBadge } from "@/components/status-badges";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import type { Flag } from "@/lib/analysis";
import { ageFrom, formatDate, formatDateTime } from "@/lib/dates";
import { reportBundleQuery, reportQuery } from "@/lib/queries";
import { AI_DISCLAIMER, parseReportContent, parseReportStats } from "@/lib/report-types";
import { pageMeta } from "@/lib/seo";

export const Route = createFileRoute("/_authenticated/doctor/reports/$reportId")({
  head: () => pageMeta("Report review", "Review an AI summary beside the entries it was built from, add notes and export it as a PDF."),
  loader: async ({ context, params }) => {
    const report = await context.queryClient.ensureQueryData(reportQuery(params.reportId));
    await context.queryClient.ensureQueryData(reportBundleQuery(report.patient_id, report.period_start, report.period_end));
  },
  component: ReportReview,
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
  pendingComponent: RoutePending,
});

const STATUS_LABEL: Record<string, string> = {
  aligned: "Aligned",
  partially_aligned: "Partly aligned",
  not_aligned: "Not aligned",
  insufficient_data: "Insufficient data",
};

function FlagList({ flags, empty }: { flags: Flag[]; empty: string }) {
  if (flags.length === 0) return <p className="text-sm text-muted-foreground">{empty}</p>;
  return (
    <ul className="space-y-3">
      {flags.map((f, i) => (
        <li key={`${f.title}-${i}`} className="flex flex-wrap items-start gap-2 text-sm">
          <SeverityBadge severity={f.severity} />
          <span className="min-w-0 flex-1">
            <span className="font-medium">{f.title}</span>
            <span className="block text-muted-foreground">{f.evidence}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}

function BulletList({ items, empty }: { items: string[]; empty: string }) {
  if (items.length === 0) return <p className="text-sm text-muted-foreground">{empty}</p>;
  return (
    <ul className="list-disc space-y-1.5 pl-5 text-sm">
      {items.map((t, i) => (
        <li key={i}>{t}</li>
      ))}
    </ul>
  );
}

function ReportReview() {
  const { reportId } = Route.useParams();
  const { data: report } = useSuspenseQuery(reportQuery(reportId));
  const { data: bundle } = useSuspenseQuery(reportBundleQuery(report.patient_id, report.period_start, report.period_end));
  const queryClient = useQueryClient();
  const content = parseReportContent(report.content);
  const stats = parseReportStats(report.stats);
  const [notes, setNotes] = useState(report.doctor_notes);
  const reviewed = report.status === "reviewed";
  const patient = report.patients;
  const patientName = patient?.full_name ?? bundle.patient.full_name;
  const age = ageFrom(patient?.date_of_birth);
  const patientLine = [age != null ? `${age} years` : null, patient?.sex ?? null, patient?.diagnosis || null].filter(Boolean).join(" · ");

  // Load the PDF code ahead of the click so the download starts at once.
  useEffect(() => {
    void import("@/lib/report-pdf");
  }, []);

  const save = useMutation({
    mutationFn: async (review: "keep" | "reviewed" | "reopen") => {
      const { error } = await supabase
        .from("ai_reports")
        .update({
          doctor_notes: notes.trim(),
          ...(review === "reviewed" ? { status: "reviewed", reviewed_at: new Date().toISOString() } : {}),
          ...(review === "reopen" ? { status: "pending_review", reviewed_at: null } : {}),
        })
        .eq("id", report.id);
      if (error) throw new Error("The report could not be saved.");
      return review;
    },
    onSuccess: async (review) => {
      await queryClient.invalidateQueries({ queryKey: ["reports"] });
      toast.success(review === "reviewed" ? "Report marked as reviewed." : review === "reopen" ? "Report reopened for review." : "Notes saved.");
    },
    onError: (e) => toast.error(e.message),
  });

  async function exportPdf() {
    try {
      const { downloadReportPdf } = await import("@/lib/report-pdf");
      downloadReportPdf({
        patientName,
        patientLine: patientLine.replaceAll(" · ", ", "),
        periodStart: report.period_start,
        periodEnd: report.period_end,
        createdAt: report.created_at,
        aiGenerated: report.ai_generated,
        reviewed,
        reviewedAt: report.reviewed_at,
        doctorNotes: notes,
        content,
        stats,
        bundle,
      });
    } catch (err) {
      console.error(err);
      toast.error("The PDF could not be created. Please try again.");
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <Button asChild variant="ghost" size="sm" className="-ml-2 mb-2">
          <Link to="/doctor/patients/$patientId" params={{ patientId: report.patient_id }} search={{ tab: "reports" }}>
            <ArrowLeft className="h-4 w-4" /> Back to {patientName}
          </Link>
        </Button>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-2xl font-bold tracking-tight">Report for {patientName}</h1>
            <p className="text-sm text-muted-foreground">
              {formatDate(report.period_start)} – {formatDate(report.period_end)} · created {formatDateTime(report.created_at)}
              {patientLine ? ` · ${patientLine}` : ""}
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              {reviewed ? (
                <Badge variant="secondary">Reviewed {report.reviewed_at ? formatDateTime(report.reviewed_at) : ""}</Badge>
              ) : (
                <Badge>Awaiting review</Badge>
              )}
              <Badge variant="outline">{report.ai_generated ? "AI summary" : "Calculated figures only"}</Badge>
            </div>
          </div>
          <Button variant="outline" onClick={() => void exportPdf()}>
            <Download className="h-4 w-4" /> Download PDF
          </Button>
        </div>
      </div>

      <p className="rounded-md border bg-muted p-3 text-sm text-muted-foreground">{AI_DISCLAIMER}</p>
      {!report.ai_generated && (
        <p role="status" className="rounded-md border border-warning bg-warning/10 p-3 text-sm">
          The AI summary was unavailable when this report was created, so it contains the calculated figures only.
        </p>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Summary</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="whitespace-pre-wrap text-sm leading-relaxed">{content.summary || "No summary available."}</p>
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Flags for your attention</CardTitle>
            <CardDescription>{report.ai_generated ? "Raised by the AI from the entries below." : "Counted from the entries below."}</CardDescription>
          </CardHeader>
          <CardContent>
            <FlagList flags={content.warning_flags} empty="No flags were raised." />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Calculated checks</CardTitle>
            <CardDescription>Fixed rules applied to the stored entries, independent of the AI.</CardDescription>
          </CardHeader>
          <CardContent>
            <FlagList flags={stats?.flags ?? []} empty="No calculated check was triggered." />
          </CardContent>
        </Card>
      </div>

      {content.care_plan_comparison.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Compared with the care plan</CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Area</TableHead>
                  <TableHead>Care plan</TableHead>
                  <TableHead>Observed</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {content.care_plan_comparison.map((c, i) => (
                  <TableRow key={`${c.area}-${i}`}>
                    <TableCell className="font-medium">{c.area}</TableCell>
                    <TableCell className="whitespace-normal">{c.prescribed}</TableCell>
                    <TableCell className="whitespace-normal">{c.observed}</TableCell>
                    <TableCell>
                      <Badge variant={c.status === "aligned" ? "secondary" : "outline"}>{STATUS_LABEL[c.status] ?? c.status}</Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Trends</CardTitle>
          </CardHeader>
          <CardContent>
            <BulletList items={content.trends} empty="No trends identified." />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Missing information</CardTitle>
          </CardHeader>
          <CardContent>
            <BulletList items={content.missing_information} empty="Nothing missing was identified." />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Points you may wish to consider</CardTitle>
          </CardHeader>
          <CardContent>
            <BulletList items={content.questions_for_doctor} empty="None suggested." />
          </CardContent>
        </Card>
      </div>

      {stats && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Calculated figures</CardTitle>
            <CardDescription>Counted directly from the stored entries for this period.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div>
              <h3 className="mb-2 font-semibold">Medication</h3>
              {stats.adherence.adherencePct == null ? (
                <p className="text-sm text-muted-foreground">No doses were scheduled in this period.</p>
              ) : (
                <>
                  <p className="mb-3 text-sm">
                    {stats.adherence.taken + stats.adherence.delayed} of {stats.adherence.expected} scheduled doses recorded as
                    taken ({stats.adherence.adherencePct}%), of which {stats.adherence.delayed} delayed; {stats.adherence.missed}{" "}
                    missed; {stats.adherence.unlogged} with no entry.
                  </p>
                  <AdherenceChart perDay={stats.adherence.perDay} />
                  <Table className="mt-4">
                    <TableHeader>
                      <TableRow>
                        <TableHead>Medicine</TableHead>
                        <TableHead>Scheduled</TableHead>
                        <TableHead>Taken</TableHead>
                        <TableHead>Delayed</TableHead>
                        <TableHead>Missed</TableHead>
                        <TableHead>No entry</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {stats.adherence.perMedication.map((m) => (
                        <TableRow key={m.prescriptionId}>
                          <TableCell className="font-medium">
                            {m.name} {m.dosage}
                          </TableCell>
                          <TableCell>{m.expected}</TableCell>
                          <TableCell>{m.taken}</TableCell>
                          <TableCell>{m.delayed}</TableCell>
                          <TableCell>{m.missed}</TableCell>
                          <TableCell>{m.unlogged}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </>
              )}
            </div>
            <div>
              <h3 className="mb-2 font-semibold">Measurements</h3>
              {stats.measurements.length === 0 ? (
                <p className="text-sm text-muted-foreground">No measurements in this period.</p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Measurement</TableHead>
                      <TableHead>Readings</TableHead>
                      <TableHead>Average</TableHead>
                      <TableHead>Range</TableHead>
                      <TableHead>Latest</TableHead>
                      <TableHead>Trend</TableHead>
                      <TableHead>Outside target</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {stats.measurements.map((m) => (
                      <TableRow key={m.metric}>
                        <TableCell className="font-medium">
                          {m.label} <span className="font-normal text-muted-foreground">({m.unit})</span>
                        </TableCell>
                        <TableCell>
                          {m.count}
                          {m.wearableCount > 0 ? ` (${m.wearableCount} wearable)` : ""}
                        </TableCell>
                        <TableCell>{m.avg2 != null ? `${m.avg}/${m.avg2}` : m.avg}</TableCell>
                        <TableCell>
                          {m.min}–{m.max}
                        </TableCell>
                        <TableCell>
                          {m.latest} <span className="text-muted-foreground">· {formatDateTime(m.latestAt)}</span>
                        </TableCell>
                        <TableCell className="capitalize">{m.trend}</TableCell>
                        <TableCell>
                          {m.target ? `${m.outOfTarget} of ${m.count}` : "—"}
                          {m.target && <span className="block text-xs text-muted-foreground">Target {m.target}</span>}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </div>
            <div className="grid gap-4 text-sm sm:grid-cols-2">
              <div>
                <h3 className="mb-1 font-semibold">Meals</h3>
                <p>
                  {stats.meals.entries} entries on {stats.meals.daysLogged} of {stats.days} days
                  {stats.meals.avgDailyCalories != null ? `, average ${stats.meals.avgDailyCalories} kcal a logged day` : ""}
                  {stats.meals.calorieTarget != null ? ` (target ${stats.meals.calorieTarget} kcal, ${stats.meals.daysOverTarget} days above it)` : ""}.
                </p>
              </div>
              <div>
                <h3 className="mb-1 font-semibold">Symptoms</h3>
                <p>
                  {stats.symptoms.entries} entries
                  {stats.symptoms.maxSeverity != null ? `, highest severity ${stats.symptoms.maxSeverity}/10` : ""}.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Your review</CardTitle>
          <CardDescription>Your notes are stored with the report and included in the PDF.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="doctorNotes">Doctor's notes</Label>
            <Textarea id="doctorNotes" rows={5} maxLength={5000} value={notes} onChange={(e) => setNotes(e.target.value)} />
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" disabled={save.isPending} onClick={() => save.mutate("keep")}>
              Save notes
            </Button>
            {reviewed ? (
              <Button variant="outline" disabled={save.isPending} onClick={() => save.mutate("reopen")}>
                Reopen for review
              </Button>
            ) : (
              <Button disabled={save.isPending} onClick={() => save.mutate("reviewed")}>
                <CheckCircle2 className="h-4 w-4" /> Mark as reviewed
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Source entries</CardTitle>
          <CardDescription>
            What the patient entered and what devices recorded between {formatDate(report.period_start)} and{" "}
            {formatDate(report.period_end)}, with units and times.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-8">
          <section>
            <h3 className="mb-2 font-semibold">Measurements</h3>
            <MeasurementsTable measurements={bundle.measurements} />
          </section>
          <DailyLogs bundle={bundle} />
        </CardContent>
      </Card>
    </div>
  );
}
