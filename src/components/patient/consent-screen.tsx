import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";

const POINTS = [
  "You record your medicine doses, symptoms, meals, meal photos and health measurements here. Your doctor can see everything you record.",
  "An AI prepares summaries, weekly reports and answers from your entries. Your name, email and phone number are not sent to the AI.",
  "The AI does not diagnose, prescribe or change your treatment. Your doctor makes every decision about your care.",
  "Reminders follow the times in your doctor's plan. They are a help, not a replacement for your doctor's instructions.",
  "This platform is not for emergencies. If you feel very unwell, contact your doctor or local emergency services.",
];

/** Shown once, before a patient uses the platform. Their agreement is stored with its date. */
export function ConsentScreen({ patientId }: { patientId: string }) {
  const [agreed, setAgreed] = useState(false);
  const queryClient = useQueryClient();
  const accept = useMutation({
    mutationFn: async () => {
      const { error } = await supabase
        .from("patient_settings")
        .upsert({ patient_id: patientId, consent_at: new Date().toISOString() }, { onConflict: "patient_id" });
      if (error) throw new Error("Your agreement could not be saved. Please try again.");
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["settings", patientId] }),
    onError: (e) => toast.error(e.message),
  });

  return (
    <Card className="mx-auto max-w-2xl">
      <CardHeader>
        <CardTitle>
          <h1 className="text-xl">Before you start</h1>
        </CardTitle>
        <CardDescription>Please read how your information is used, then agree to continue.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        <ul className="list-disc space-y-2 pl-5 text-sm">
          {POINTS.map((p) => (
            <li key={p}>{p}</li>
          ))}
        </ul>
        <div className="flex items-start gap-3 rounded-md border p-3">
          <Checkbox id="consent" checked={agreed} onCheckedChange={(v) => setAgreed(v === true)} className="mt-0.5" />
          <Label htmlFor="consent" className="text-sm font-normal leading-snug">
            I have read this and I agree that my information is stored and shared with my doctor as described.
          </Label>
        </div>
        <Button disabled={!agreed || accept.isPending} onClick={() => accept.mutate()}>
          {accept.isPending ? "Saving…" : "I agree, continue"}
        </Button>
      </CardContent>
    </Card>
  );
}
