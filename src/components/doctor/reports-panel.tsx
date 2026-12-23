import { useState } from "react";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { generateReport } from "@/lib/care.functions";
import { formatDate, formatDateTime, todayStr } from "@/lib/dates";
import { patientReportsQuery } from "@/lib/queries";
import { AI_DISCLAIMER, parseReportStats } from "@/lib/report-types";

export function ReportsPanel({ patientId }: { patientId: string }) {
  const [days, setDays] = useState("14");
  const { data: reports } = useSuspenseQuery(patientReportsQuery(patientId));
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const generate = useServerFn(generateReport);
  const mutation = useMutation({
    mutationFn: generate,
    onSuccess: async (res) => {
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      await queryClient.invalidateQueries({ queryKey: ["reports"] });
      if (res.notice) toast.warning(res.notice);
      else toast.success("Report ready for your review.");
      void navigate({ to: "/doctor/reports/$reportId", params: { reportId: res.reportId } });
    },
    onError: () => toast.error("The report could not be generated. Please try again."),
  });

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Generate AI analysis</CardTitle>
          <CardDescription>
            Compares the patient's entries with the care plan and prepares a summary, trends, missing information and
            warning flags for you to review.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex flex-wrap items-center gap-3">
            <Select value={days} onValueChange={setDays}>
              <SelectTrigger className="w-44" aria-label="Report period">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="7">Last 7 days</SelectItem>
                <SelectItem value="14">Last 14 days</SelectItem>
                <SelectItem value="30">Last 30 days</SelectItem>
              </SelectContent>
            </Select>
            <Button
              disabled={mutation.isPending}
              onClick={() => mutation.mutate({ data: { patientId, days: Number(days), today: todayStr() } })}
            >
              <Sparkles className="h-4 w-4" />
              {mutation.isPending ? "Analysing… this can take a minute" : "Generate report"}
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">{AI_DISCLAIMER}</p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Reports</CardTitle>
        </CardHeader>
        <CardContent>
          {reports.length === 0 ? (
            <p className="text-sm text-muted-foreground">No reports yet.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Created</TableHead>
                  <TableHead>Period</TableHead>
                  <TableHead>Adherence</TableHead>
                  <TableHead>Flags</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {reports.map((r) => {
                  const stats = parseReportStats(r.stats);
                  return (
                    <TableRow key={r.id}>
                      <TableCell>{formatDateTime(r.created_at)}</TableCell>
                      <TableCell>
                        {formatDate(r.period_start)} – {formatDate(r.period_end)}
                      </TableCell>
                      <TableCell>{stats?.adherence.adherencePct != null ? `${stats.adherence.adherencePct}%` : "—"}</TableCell>
                      <TableCell>{stats ? stats.flags.length : "—"}</TableCell>
                      <TableCell>
                        {r.status === "reviewed" ? <Badge variant="secondary">Reviewed</Badge> : <Badge>Awaiting review</Badge>}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button asChild variant="outline" size="sm">
                          <Link to="/doctor/reports/$reportId" params={{ reportId: r.id }}>
                            Open report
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
    </div>
  );
}
