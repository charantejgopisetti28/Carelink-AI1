import { Outlet, createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/_authenticated/doctor")({
  beforeLoad: ({ context }) => {
    if (context.role !== "doctor") throw redirect({ to: "/dashboard" });
  },
  component: () => <Outlet />,
});
