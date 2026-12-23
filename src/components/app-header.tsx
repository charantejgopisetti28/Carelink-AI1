import { Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { LogOut } from "lucide-react";
import { Brand } from "@/components/brand";
import { NotificationBell } from "@/components/notification-bell";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";

const navClass =
  "rounded-md px-3 py-1.5 text-sm font-medium text-muted-foreground hover:bg-accent hover:text-accent-foreground data-[status=active]:bg-accent data-[status=active]:text-accent-foreground";

export function AppHeader({ role, email, userId }: { role: "doctor" | "patient" | "none"; email: string; userId: string }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  async function signOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    void navigate({ to: "/auth", replace: true });
  }

  return (
    <header className="border-b bg-card">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3">
        <Link to="/dashboard" className="min-w-0">
          <Brand compact />
        </Link>
        <nav className="flex flex-1 flex-wrap items-center gap-1" aria-label="Main">
          {role === "doctor" ? (
            <>
              <Link to="/doctor" className={navClass} activeOptions={{ exact: true }}>
                Patients
              </Link>
              <Link to="/doctor/appointments" className={navClass}>
                Appointments
              </Link>
              <Link to="/doctor/assistant" className={navClass}>
                Assistant
              </Link>
            </>
          ) : role === "none" ? null : (
            <>
              <Link to="/patient" className={navClass} activeOptions={{ exact: true }}>
                Today
              </Link>
              <Link to="/patient/logs" className={navClass}>
                Symptoms &amp; meals
              </Link>
              <Link to="/patient/nutrition" className={navClass}>
                Nutrition
              </Link>
              <Link to="/patient/vitals" className={navClass}>
                Measurements
              </Link>
              <Link to="/patient/appointments" className={navClass}>
                Appointments
              </Link>
              <Link to="/patient/reports" className={navClass}>
                Weekly reports
              </Link>
              <Link to="/patient/assistant" className={navClass}>
                Assistant
              </Link>
              <Link to="/patient/settings" className={navClass}>
                Settings
              </Link>
            </>
          )}
        </nav>
        <div className="flex min-w-0 items-center gap-3">
          <span className="hidden truncate text-sm text-muted-foreground sm:inline">
            {role === "doctor" ? "Doctor" : role === "patient" ? "Patient" : "Waiting for invitation"} · {email}
          </span>
          {role !== "none" && <NotificationBell userId={userId} />}
          <Button variant="outline" size="sm" onClick={() => void signOut()}>
            <LogOut className="h-4 w-4" /> Sign out
          </Button>
        </div>
      </div>
    </header>
  );
}
