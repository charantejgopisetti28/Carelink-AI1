import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

/** Every appointment the signed-in user may see: a doctor's own, or a patient's own. */
export const appointmentsQuery = () =>
  queryOptions({
    queryKey: ["appointments"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("appointments")
        .select("*, patients(full_name)")
        .order("scheduled_at", { ascending: false })
        .order("id")
        .limit(500);
      if (error) throw new Error(error.message);
      return data;
    },
  });

export const notificationsQuery = (userId: string) =>
  queryOptions({
    queryKey: ["notifications", userId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("notifications")
        .select("*")
        .eq("user_id", userId)
        .order("created_at", { ascending: false })
        .order("id")
        .limit(100);
      if (error) throw new Error(error.message);
      return data;
    },
  });

export const patientSettingsQuery = (patientId: string) =>
  queryOptions({
    queryKey: ["settings", patientId],
    queryFn: async () => {
      const { data, error } = await supabase.from("patient_settings").select("*").eq("patient_id", patientId).maybeSingle();
      if (error) throw new Error(error.message);
      return data;
    },
  });

export const patientSummaryQuery = (patientId: string) =>
  queryOptions({
    queryKey: ["summary", patientId],
    queryFn: async () => {
      const { data, error } = await supabase.from("patient_summaries").select("*").eq("patient_id", patientId).maybeSingle();
      if (error) throw new Error(error.message);
      return data;
    },
  });

export const weeklyReportsQuery = (patientId: string) =>
  queryOptions({
    queryKey: ["weekly", patientId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("weekly_reports")
        .select("*")
        .eq("patient_id", patientId)
        .order("week_start", { ascending: false })
        .limit(52);
      if (error) throw new Error(error.message);
      return data;
    },
  });

export const auditLogQuery = (patientId: string) =>
  queryOptions({
    queryKey: ["audit", patientId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("audit_log")
        .select("*")
        .eq("patient_id", patientId)
        .order("created_at", { ascending: false })
        .order("id")
        .limit(200);
      if (error) throw new Error(error.message);
      return data;
    },
  });

/** The signed-in user's saved assistant chat: one per patient for a doctor (or a general one), one for a patient. */
export const assistantMessagesQuery = (userId: string, scopePatientId: string | null) =>
  queryOptions({
    queryKey: ["assistant", userId, scopePatientId],
    queryFn: async () => {
      let q = supabase.from("assistant_messages").select("id, role, content, created_at").eq("user_id", userId);
      q = scopePatientId ? q.eq("scope_patient_id", scopePatientId) : q.is("scope_patient_id", null);
      const { data, error } = await q.order("created_at", { ascending: false }).order("id").limit(200);
      if (error) throw new Error(error.message);
      return data.reverse();
    },
  });
