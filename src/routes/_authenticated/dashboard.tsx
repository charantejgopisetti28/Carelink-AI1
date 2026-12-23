import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/_authenticated/dashboard")({
  beforeLoad: ({ context }) => {
    throw redirect({ to: context.role === "doctor" ? "/doctor" : context.role === "patient" ? "/patient" : "/waiting" });
  },
});
