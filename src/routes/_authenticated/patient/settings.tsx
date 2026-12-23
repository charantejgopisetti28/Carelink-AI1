import { useState, type FormEvent } from "react";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { toast } from "sonner";
import { RouteError, RouteNotFound, RoutePending } from "@/components/route-states";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { supabase } from "@/integrations/supabase/client";
import { formatDate } from "@/lib/dates";
import { patientSettingsQuery } from "@/lib/extra-queries";
import { myPatientQuery } from "@/lib/queries";
import { pageMeta } from "@/lib/seo";
import { DEFAULT_SETTINGS, type ReminderSettings } from "@/lib/timetable";

export const Route = createFileRoute("/_authenticated/patient/settings")({
  head: () => pageMeta("Settings", "Your wake and sleep times and how you want to be reminded."),
  component: PatientSettings,
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
  pendingComponent: RoutePending,
});

const TOGGLES: { key: keyof Omit<ReminderSettings, "wake_time" | "sleep_time">; label: string; hint: string }[] = [
  { key: "medication_reminders", label: "Medicine reminders", hint: "A pop-up at each prescribed time. These always follow your doctor's times, also during your sleep hours." },
  { key: "meal_reminders", label: "Meal reminders", hint: "A short note at the meal times in your doctor's diet plan." },
  { key: "quiet_during_sleep", label: "No meal reminders while I sleep", hint: "Between your sleep and wake times, meal reminders stay quiet." },
  { key: "sound", label: "Play a sound", hint: "A short beep with each reminder." },
  { key: "browser_notifications", label: "Notify me outside this page", hint: "Shows a notification from your browser while this site is open in another tab." },
];

function PatientSettings() {
  const { data: me } = useSuspenseQuery(myPatientQuery());
  const { data: saved } = useSuspenseQuery(patientSettingsQuery(me.id));
  const queryClient = useQueryClient();
  const [values, setValues] = useState<ReminderSettings>({
    wake_time: saved?.wake_time ?? DEFAULT_SETTINGS.wake_time,
    sleep_time: saved?.sleep_time ?? DEFAULT_SETTINGS.sleep_time,
    medication_reminders: saved?.medication_reminders ?? DEFAULT_SETTINGS.medication_reminders,
    meal_reminders: saved?.meal_reminders ?? DEFAULT_SETTINGS.meal_reminders,
    quiet_during_sleep: saved?.quiet_during_sleep ?? DEFAULT_SETTINGS.quiet_during_sleep,
    browser_notifications: saved?.browser_notifications ?? DEFAULT_SETTINGS.browser_notifications,
    sound: saved?.sound ?? DEFAULT_SETTINGS.sound,
  });

  const save = useMutation({
    mutationFn: async () => {
      if (!/^\d{2}:\d{2}$/.test(values.wake_time) || !/^\d{2}:\d{2}$/.test(values.sleep_time)) throw new Error("Enter your wake and sleep times.");
      const { error } = await supabase
        .from("patient_settings")
        .upsert({ patient_id: me.id, ...values, updated_at: new Date().toISOString() }, { onConflict: "patient_id" });
      if (error) throw new Error("Your settings could not be saved. Please try again.");
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["settings", me.id] });
      toast.success("Settings saved.");
    },
    onError: (e) => toast.error(e.message),
  });

  async function toggle(key: (typeof TOGGLES)[number]["key"], on: boolean) {
    if (key === "browser_notifications" && on) {
      if (!("Notification" in window)) {
        toast.error("This browser can't show notifications.");
        return;
      }
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        toast.error("Notifications are blocked for this site in your browser settings.");
        return;
      }
    }
    setValues((v) => ({ ...v, [key]: on }));
  }

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    save.mutate();
  }

  return (
    <form onSubmit={onSubmit} className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Settings</h1>
        <p className="text-sm text-muted-foreground">Your daily rhythm and how you want to be reminded.</p>
      </div>
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Sleep times</CardTitle>
          <CardDescription>Shown on your timetable and used to keep meal reminders quiet at night.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="wake_time">I usually wake up at</Label>
            <Input id="wake_time" type="time" required value={values.wake_time} onChange={(e) => setValues((v) => ({ ...v, wake_time: e.target.value }))} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="sleep_time">I usually go to sleep at</Label>
            <Input id="sleep_time" type="time" required value={values.sleep_time} onChange={(e) => setValues((v) => ({ ...v, sleep_time: e.target.value }))} />
          </div>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Reminders</CardTitle>
          <CardDescription>Reminders appear while you have this site open.</CardDescription>
        </CardHeader>
        <CardContent className="divide-y">
          {TOGGLES.map((t) => (
            <div key={t.key} className="flex items-start justify-between gap-4 py-3">
              <div className="min-w-0">
                <Label htmlFor={t.key}>{t.label}</Label>
                <p className="text-sm text-muted-foreground">{t.hint}</p>
              </div>
              <Switch id={t.key} checked={values[t.key]} onCheckedChange={(on) => void toggle(t.key, on)} />
            </div>
          ))}
        </CardContent>
      </Card>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          {saved?.consent_at ? `You agreed to how your information is used on ${formatDate(saved.consent_at)}.` : ""}
        </p>
        <Button type="submit" disabled={save.isPending}>
          {save.isPending ? "Saving…" : "Save settings"}
        </Button>
      </div>
    </form>
  );
}
