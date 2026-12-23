import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useSetDose } from "@/hooks/use-set-dose";
import { supabase } from "@/integrations/supabase/client";
import { hhmm, toDateStr } from "@/lib/dates";
import { dosesForDate } from "@/lib/doses";
import { activePlan } from "@/lib/patient-data";
import { patientBundleQuery } from "@/lib/queries";
import { buildTimetable, dueReminders, type ReminderSettings } from "@/lib/timetable";

const SNOOZE_MINUTES = 10;

function beep() {
  try {
    const ctx = new AudioContext();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.frequency.value = 880;
    gain.gain.value = 0.08;
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.35);
    osc.onended = () => void ctx.close();
  } catch {
    // The browser may refuse sound before the first click; the pop-up still shows.
  }
}

/** Watches the clock while a patient is signed in and pops up when a dose or a meal is due. */
export function ReminderWatcher({ patientId, userId, settings }: { patientId: string; userId: string; settings: ReminderSettings }) {
  const { data: bundle } = useQuery(patientBundleQuery(patientId));
  const [now, setNow] = useState(() => new Date());
  const [snoozed, setSnoozed] = useState<Record<string, number>>({});
  const announced = useRef(new Set<string>());
  const navigate = useNavigate();
  const setDose = useSetDose(patientId);

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 30_000);
    return () => window.clearInterval(id);
  }, []);

  const today = toDateStr(now);
  const items = bundle
    ? buildTimetable({
        plan: activePlan(bundle),
        settings,
        doses: dosesForDate(bundle.prescriptions, bundle.medicationLogs, today),
        mealsToday: bundle.mealLogs.filter((m) => m.log_date === today),
      })
    : [];
  const due = dueReminders(items, hhmm(now), settings);
  const dueKeys = [...due.doses.map((d) => d.key), ...due.meals.map((m) => m.key)].join(",");

  useEffect(() => {
    let fresh = false;
    for (const item of due.doses) {
      const key = `${today}|${item.key}`;
      if (announced.current.has(key)) continue;
      announced.current.add(key);
      fresh = true;
      // Also kept in the bell, once per dose and day.
      void supabase.from("notifications").upsert(
        {
          user_id: userId,
          kind: "reminder",
          title: `Time for ${item.title}`,
          body: [`Due at ${item.time}`, item.detail].filter(Boolean).join(" · "),
          link: "/patient",
          dedupe_key: `dose|${key}`,
        },
        { onConflict: "user_id,dedupe_key", ignoreDuplicates: true },
      );
      if (settings.browser_notifications && "Notification" in window && Notification.permission === "granted") {
        new Notification(`Time for ${item.title}`, { body: `Due at ${item.time}` });
      }
    }
    for (const item of due.meals) {
      const key = `${today}|${item.key}`;
      if (announced.current.has(key)) continue;
      announced.current.add(key);
      fresh = true;
      toast.info(`Time for ${item.title.toLowerCase()} (${item.time})`, {
        description: "Log it once you have eaten.",
        action: { label: "Log meal", onClick: () => void navigate({ to: "/patient/nutrition" }) },
      });
    }
    if (fresh && settings.sound) beep();
    // dueKeys lists exactly the reminders this effect reads.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dueKeys, today]);

  const current = due.doses.find((d) => (snoozed[`${today}|${d.key}`] ?? 0) <= now.getTime());
  const dose = current?.dose;
  if (!current || !dose) return null;
  const overdue = due.missed.some((m) => m.key === current.key);
  const snooze = () => setSnoozed((s) => ({ ...s, [`${today}|${current.key}`]: Date.now() + SNOOZE_MINUTES * 60_000 }));

  return (
    <Dialog open onOpenChange={(open) => !open && snooze()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{overdue ? "You haven't recorded this dose" : "Time for your medicine"}</DialogTitle>
          <DialogDescription>
            {current.title}, due at {current.time}
            {current.detail ? ` · ${current.detail}` : ""}
          </DialogDescription>
        </DialogHeader>
        <p className="text-sm text-muted-foreground">Tell us what you did so your doctor can see how the plan is going.</p>
        <DialogFooter className="flex-wrap gap-2 sm:justify-start">
          <Button disabled={setDose.isPending} onClick={() => setDose.mutate({ dose, status: "taken", date: today })}>
            I took it
          </Button>
          <Button variant="outline" disabled={setDose.isPending} onClick={snooze}>
            Remind me in {SNOOZE_MINUTES} minutes
          </Button>
          <Button variant="ghost" disabled={setDose.isPending} onClick={() => setDose.mutate({ dose, status: "missed", date: today })}>
            I missed it
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
