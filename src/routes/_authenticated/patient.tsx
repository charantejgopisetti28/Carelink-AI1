import { useSuspenseQuery } from "@tanstack/react-query";
import { Outlet, createFileRoute, redirect } from "@tanstack/react-router";
import { ConsentScreen } from "@/components/patient/consent-screen";
import { ReminderWatcher } from "@/components/patient/reminder-watcher";
import { RouteError, RouteNotFound, RoutePending } from "@/components/route-states";
import { patientSettingsQuery } from "@/lib/extra-queries";
import { myPatientQuery } from "@/lib/queries";
import { DEFAULT_SETTINGS } from "@/lib/timetable";

export const Route = createFileRoute("/_authenticated/patient")({
  beforeLoad: ({ context }) => {
    if (context.role !== "patient") throw redirect({ to: "/dashboard" });
  },
  loader: async ({ context }) => {
    const me = await context.queryClient.ensureQueryData(myPatientQuery());
    await context.queryClient.ensureQueryData(patientSettingsQuery(me.id));
  },
  component: PatientLayout,
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
  pendingComponent: RoutePending,
});

function PatientLayout() {
  const { userId } = Route.useRouteContext();
  const { data: me } = useSuspenseQuery(myPatientQuery());
  const { data: settings } = useSuspenseQuery(patientSettingsQuery(me.id));
  // A patient agrees to how their information is used before any page opens.
  if (!settings?.consent_at) return <ConsentScreen patientId={me.id} />;
  return (
    <>
      <ReminderWatcher patientId={me.id} userId={userId} settings={{ ...DEFAULT_SETTINGS, ...settings }} />
      <Outlet />
    </>
  );
}
