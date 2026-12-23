import { Outlet, createFileRoute, redirect } from "@tanstack/react-router";
import { AppHeader } from "@/components/app-header";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) throw redirect({ to: "/auth" });
    const { data: roles } = await supabase.from("user_roles").select("role").eq("user_id", data.user.id);
    // An account with no role has signed up but has not been invited as a doctor yet.
    const role: "doctor" | "patient" | "none" = roles?.some((r) => r.role === "doctor")
      ? "doctor"
      : roles?.some((r) => r.role === "patient")
        ? "patient"
        : "none";
    return { userId: data.user.id, email: data.user.email ?? "", role };
  },
  component: AuthenticatedLayout,
});

function AuthenticatedLayout() {
  const { role, email, userId } = Route.useRouteContext();
  return (
    <div className="min-h-screen bg-background">
      <AppHeader role={role} email={email} userId={userId} />
      <main className="mx-auto max-w-6xl px-4 py-6">
        <Outlet />
      </main>
    </div>
  );
}
