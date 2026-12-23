import { Outlet, createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/_authenticated/patient")({
  beforeLoad: ({ context }) => {
    if (context.role !== "patient") throw redirect({ to: "/dashboard" });
  },
  component: () => <Outlet />,
});
