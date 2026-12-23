import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { ReportStats } from "@/lib/analysis";
import { shortDay } from "@/lib/dates";

export function AdherenceChart({ perDay }: { perDay: ReportStats["adherence"]["perDay"] }) {
  const data = perDay.map((d) => ({ ...d, day: shortDay(d.date) }));
  return (
    <div className="h-56" data-testid="adherence-chart">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 12, left: -20, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
          <XAxis dataKey="day" tick={{ fontSize: 11 }} stroke="var(--muted-foreground)" />
          <YAxis allowDecimals={false} tick={{ fontSize: 11 }} stroke="var(--muted-foreground)" />
          <Tooltip contentStyle={{ background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 6, fontSize: 12 }} />
          <Legend wrapperStyle={{ fontSize: 12 }} />
          <Bar dataKey="taken" name="Taken" stackId="a" fill="var(--success)" isAnimationActive={false} />
          <Bar dataKey="delayed" name="Delayed" stackId="a" fill="var(--warning)" isAnimationActive={false} />
          <Bar dataKey="missed" name="Missed" stackId="a" fill="var(--destructive)" isAnimationActive={false} />
          <Bar dataKey="unlogged" name="No entry" stackId="a" fill="var(--muted-foreground)" isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
