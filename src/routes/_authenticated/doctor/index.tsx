import { useState } from "react";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { Link, createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { FlaskConical, Stethoscope, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { InviteDoctorDialog } from "@/components/doctor/invite-doctor-dialog";
import { RegisterPatientDialog } from "@/components/doctor/patient-dialogs";
import { RouteError, RouteNotFound, RoutePending } from "@/components/route-states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { createDemoPatient } from "@/lib/care.functions";
import { ageFrom, formatDate, formatDateTime } from "@/lib/dates";
import { doctorReportsQuery, patientsListQuery } from "@/lib/queries";
import { parseReportStats } from "@/lib/report-types";
import { pageMeta } from "@/lib/seo";

export const Route = createFileRoute("/_authenticated/doctor/")({
  head: () => pageMeta("Patients", "Your patients, their care plans and the AI reports waiting for your review."),
  loader: async ({ context }) => {
    await Promise.all([
      context.queryClient.ensureQueryData(patientsListQuery()),
      context.queryClient.ensureQueryData(doctorReportsQuery()),
    ]);
  },
  component: DoctorDashboard,
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
  pendingComponent: RoutePending,
});

function DoctorDashboard() {
  const { data: patients } = useSuspenseQuery(patientsListQuery());
  const { data: reports } = useSuspenseQuery(doctorReportsQuery());
  const queryClient = useQueryClient();
  const [creds, setCreds] = useState<{ email: string; password: string; patientId: string } | null>(null);
  const createDemo = useServerFn(createDemoPatient);
  const demo = useMutation({
    mutationFn: () => createDemo(),
    onSuccess: async (res) => {
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      await queryClient.invalidateQueries({ queryKey: ["patients"] });
      setCreds({ email: res.email, password: res.password, patientId: res.patientId });
    },
    onError: () => toast.error("The demo patient could not be added. Please try again."),
  });

  const nameOf = new Map(patients.map((p) => [p.id, p.full_name]));
  const pending = reports.filter((r) => r.status !== "reviewed");

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold tracking-tight">Patients</h1>
          <p className="text-sm text-muted-foreground">
            {patients.length} patient{patients.length === 1 ? "" : "s"} · {pending.length} report
            {pending.length === 1 ? "" : "s"} awaiting your review
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <InviteDoctorDialog>
            <Button variant="outline">
              <Stethoscope className="h-4 w-4" /> Invite a doctor
            </Button>
          </InviteDoctorDialog>
          <Button variant="outline" disabled={demo.isPending} onClick={() => demo.mutate()}>
            <FlaskConical className="h-4 w-4" />
            {demo.isPending ? "Adding demo patient…" : "Add demo patient"}
          </Button>
          <RegisterPatientDialog>
            <Button>
              <UserPlus className="h-4 w-4" /> Register patient
            </Button>
          </RegisterPatientDialog>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Your patients</CardTitle>
          <CardDescription>Open a patient to see their care plan, daily entries, measurements and reports.</CardDescription>
        </CardHeader>
        <CardContent>
          {patients.length === 0 ? (
            <p className="rounded-md border border-dashed p-6 text-center text-sm text-muted-foreground">
              No patients yet. Register a patient, or add the demo patient to see the platform with two weeks of
              invented entries.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Age</TableHead>
                  <TableHead>Diagnosis</TableHead>
                  <TableHead>Registered</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {patients.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell className="font-medium">
                      {p.full_name} {p.is_demo && <Badge variant="outline">Demo</Badge>}
                    </TableCell>
                    <TableCell>{ageFrom(p.date_of_birth) ?? "—"}</TableCell>
                    <TableCell className="text-muted-foreground">{p.diagnosis || "—"}</TableCell>
                    <TableCell className="text-muted-foreground">{formatDate(p.created_at)}</TableCell>
                    <TableCell className="text-right">
                      <Button asChild variant="outline" size="sm">
                        <Link to="/doctor/patients/$patientId" params={{ patientId: p.id }} aria-label={`Open ${p.full_name}`}>
                          Open
                        </Link>
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Reports awaiting review</CardTitle>
          <CardDescription>AI summaries you generated and haven't marked as reviewed yet.</CardDescription>
        </CardHeader>
        <CardContent>
          {pending.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nothing is waiting for your review.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Patient</TableHead>
                  <TableHead>Created</TableHead>
                  <TableHead>Period</TableHead>
                  <TableHead>Flags</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {pending.map((r) => {
                  const stats = parseReportStats(r.stats);
                  return (
                    <TableRow key={r.id}>
                      <TableCell className="font-medium">{nameOf.get(r.patient_id) ?? "Patient"}</TableCell>
                      <TableCell>{formatDateTime(r.created_at)}</TableCell>
                      <TableCell>
                        {formatDate(r.period_start)} – {formatDate(r.period_end)}
                      </TableCell>
                      <TableCell>{stats ? stats.flags.length : "—"}</TableCell>
                      <TableCell className="text-right">
                        <Button asChild variant="outline" size="sm">
                          <Link to="/doctor/reports/$reportId" params={{ reportId: r.id }}>
                            Review
                          </Link>
                        </Button>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Dialog open={creds != null} onOpenChange={(open) => !open && setCreds(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Demo patient added</DialogTitle>
            <DialogDescription>
              An invented patient with 13 days of entries. To try the patient side, sign out and sign in with these
              details. They are shown only once.
            </DialogDescription>
          </DialogHeader>
          {creds && (
            <div className="space-y-4">
              <dl className="space-y-2 rounded-md border bg-muted p-3 text-sm">
                <div>
                  <dt className="text-xs uppercase tracking-wide text-muted-foreground">Email</dt>
                  <dd className="break-all font-mono" data-testid="demo-email">{creds.email}</dd>
                </div>
                <div>
                  <dt className="text-xs uppercase tracking-wide text-muted-foreground">Password</dt>
                  <dd className="break-all font-mono" data-testid="demo-password">{creds.password}</dd>
                </div>
              </dl>
              <Button asChild onClick={() => setCreds(null)}>
                <Link to="/doctor/patients/$patientId" params={{ patientId: creds.patientId }}>
                  Open the demo patient
                </Link>
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
