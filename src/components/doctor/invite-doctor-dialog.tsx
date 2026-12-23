import { useState, type FormEvent, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { inviteDoctor } from "@/lib/care.functions";
import { formatDate } from "@/lib/dates";
import { doctorInvitesQuery } from "@/lib/queries";

/** Only invited email addresses can become doctor accounts; this is where a doctor invites a colleague. */
export function InviteDoctorDialog({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const queryClient = useQueryClient();
  const invites = useQuery({ ...doctorInvitesQuery(), enabled: open });
  const invite = useServerFn(inviteDoctor);

  const add = useMutation({
    mutationFn: (value: string) => invite({ data: { email: value } }),
    onSuccess: async (res) => {
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      setEmail("");
      await queryClient.invalidateQueries({ queryKey: ["doctor-invites"] });
      toast.success(
        res.activated
          ? "That account now has doctor access."
          : "Invitation saved. They can now create a doctor account with this email.",
      );
    },
    onError: () => toast.error("Enter a valid email address and try again."),
  });

  const remove = useMutation({
    mutationFn: async (value: string) => {
      const { error } = await supabase.from("doctor_invites").delete().eq("email", value);
      if (error) throw new Error(error.message);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["doctor-invites"] }),
    onError: () => toast.error("The invitation could not be removed."),
  });

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const value = email.trim().toLowerCase();
    if (value) add.mutate(value);
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Invite a doctor</DialogTitle>
          <DialogDescription>
            Only invited email addresses can create a doctor account. No email is sent: tell your colleague to sign up
            with this address.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit} className="flex flex-wrap items-end gap-2">
          <div className="min-w-0 flex-1 space-y-1.5">
            <Label htmlFor="inviteEmail">Doctor's email</Label>
            <Input
              id="inviteEmail"
              type="email"
              required
              maxLength={255}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="colleague@clinic.example"
            />
          </div>
          <Button type="submit" disabled={add.isPending}>
            {add.isPending ? "Saving…" : "Invite"}
          </Button>
        </form>
        <div className="space-y-2">
          <h3 className="text-sm font-medium">Invitations not used yet</h3>
          {invites.isPending ? (
            <p className="text-sm text-muted-foreground">Loading…</p>
          ) : invites.isError ? (
            <p className="text-sm text-destructive">The invitations could not be loaded.</p>
          ) : invites.data.length === 0 ? (
            <p className="text-sm text-muted-foreground">None.</p>
          ) : (
            <ul className="divide-y rounded-md border">
              {invites.data.map((i) => (
                <li key={i.email} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 px-3 py-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm">{i.email}</p>
                    <p className="text-xs text-muted-foreground">Invited {formatDate(i.created_at)}</p>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={remove.isPending}
                    onClick={() => remove.mutate(i.email)}
                    aria-label={`Remove invitation for ${i.email}`}
                  >
                    Remove
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
