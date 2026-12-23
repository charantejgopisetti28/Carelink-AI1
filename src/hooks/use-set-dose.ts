import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type { DoseStatus, DueDose } from "@/lib/doses";

/** Records, changes or clears what the patient did with one dose on one date. */
export function useSetDose(patientId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ dose, status, date }: { dose: DueDose; status: DoseStatus | null; date: string }) => {
      if (status == null) {
        if (!dose.logId) return;
        const { error } = await supabase.from("medication_logs").delete().eq("id", dose.logId);
        if (error) throw new Error("The entry could not be removed.");
        return;
      }
      const { error } = await supabase.from("medication_logs").upsert(
        {
          patient_id: patientId,
          prescription_id: dose.prescriptionId,
          log_date: date,
          scheduled_time: dose.time,
          status,
          logged_at: new Date().toISOString(),
        },
        { onConflict: "prescription_id,log_date,scheduled_time" },
      );
      if (error) throw new Error("The dose could not be saved. Please try again.");
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["bundle", patientId] }),
    onError: (e) => toast.error(e.message),
  });
}
