import { queryOptions } from "@tanstack/react-query";
import { notFound } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { daysAgoStr, todayStr } from "./dates";
import { fetchPatientBundle } from "./patient-data";

export const DEFAULT_DAYS = 14;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const patientsListQuery = () =>
  queryOptions({
    queryKey: ["patients"],
    queryFn: async () => {
      const { data, error } = await supabase.from("patients").select("*").order("created_at", { ascending: false }).order("id");
      if (error) throw new Error(error.message);
      return data;
    },
  });

export const doctorInvitesQuery = () =>
  queryOptions({
    queryKey: ["doctor-invites"],
    queryFn: async () => {
      const { data, error } = await supabase.from("doctor_invites").select("email, created_at").order("created_at", { ascending: false });
      if (error) throw new Error("The invitations could not be loaded.");
      return data;
    },
  });

export const doctorReportsQuery = () =>
  queryOptions({
    queryKey: ["reports", "all"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("ai_reports")
        .select("id, patient_id, status, created_at, period_start, period_end, stats, ai_generated")
        .order("created_at", { ascending: false })
        .order("id")
        .limit(200);
      if (error) throw new Error(error.message);
      return data;
    },
  });

export const patientReportsQuery = (patientId: string) =>
  queryOptions({
    queryKey: ["reports", "patient", patientId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("ai_reports")
        .select("id, patient_id, status, created_at, period_start, period_end, stats, ai_generated")
        .eq("patient_id", patientId)
        .order("created_at", { ascending: false })
        .order("id")
        .limit(100);
      if (error) throw new Error(error.message);
      return data;
    },
  });

export const reportQuery = (reportId: string) =>
  queryOptions({
    queryKey: ["reports", "one", reportId],
    queryFn: async () => {
      if (!UUID.test(reportId)) throw notFound();
      const { data, error } = await supabase
        .from("ai_reports")
        .select("*, patients(full_name, date_of_birth, sex, diagnosis)")
        .eq("id", reportId)
        .maybeSingle();
      if (error) throw new Error(error.message);
      if (!data) throw notFound();
      return data;
    },
  });

export const patientBundleQuery = (patientId: string, days: number = DEFAULT_DAYS) =>
  queryOptions({
    queryKey: ["bundle", patientId, days],
    queryFn: async () => {
      if (!UUID.test(patientId)) throw notFound();
      const bundle = await fetchPatientBundle(supabase, patientId, daysAgoStr(days - 1), todayStr());
      if (!bundle) throw notFound();
      return bundle;
    },
  });

/** The entries a report was built from: one patient between the report's two dates. */
export const reportBundleQuery = (patientId: string, start: string, end: string) =>
  queryOptions({
    queryKey: ["bundle", patientId, "period", start, end],
    queryFn: async () => {
      const bundle = await fetchPatientBundle(supabase, patientId, start, end);
      if (!bundle) throw notFound();
      return bundle;
    },
  });

/** The patient's most recent weights, newest first, however old they are. */
export const weightHistoryQuery = (patientId: string) =>
  queryOptions({
    queryKey: ["bundle", patientId, "weight"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("health_measurements")
        .select("id, value, measured_at")
        .eq("patient_id", patientId)
        .eq("metric", "weight")
        .order("measured_at", { ascending: false })
        .order("id")
        .limit(12);
      if (error) throw new Error(error.message);
      return data;
    },
  });

/** The signed-in patient's own record. */
export const myPatientQuery = () =>
  queryOptions({
    queryKey: ["me-patient"],
    queryFn: async () => {
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) throw new Error("Not signed in");
      const { data, error } = await supabase.from("patients").select("*").eq("user_id", auth.user.id).maybeSingle();
      if (error) throw new Error(error.message);
      if (!data) throw notFound();
      return data;
    },
  });
