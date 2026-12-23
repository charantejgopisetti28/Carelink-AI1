import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "@tanstack/react-router";
import { Bell } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { supabase } from "@/integrations/supabase/client";
import { formatDateTime } from "@/lib/dates";
import { notificationsQuery } from "@/lib/extra-queries";
import { cn } from "@/lib/utils";

/** The bell in the header: the signed-in person's own notifications, newest first. */
export function NotificationBell({ userId }: { userId: string }) {
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const queryClient = useQueryClient();
  const { data: items = [] } = useQuery({ ...notificationsQuery(userId), refetchInterval: 30_000 });
  const unread = items.filter((n) => n.read_at == null);
  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["notifications", userId] });

  const markRead = useMutation({
    mutationFn: async (id: string | null) => {
      let q = supabase.from("notifications").update({ read_at: new Date().toISOString() }).eq("user_id", userId).is("read_at", null);
      if (id) q = q.eq("id", id);
      const { error } = await q;
      if (error) throw new Error(error.message);
    },
    onSuccess: invalidate,
  });

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="outline" size="icon" className="relative shrink-0" aria-label={`Notifications, ${unread.length} unread`}>
          <Bell className="h-4 w-4" />
          {unread.length > 0 && (
            <span
              data-testid="unread-count"
              className="absolute -right-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-destructive px-1 text-[11px] font-semibold text-destructive-foreground"
            >
              {unread.length > 99 ? "99+" : unread.length}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[min(24rem,calc(100vw-2rem))] p-0">
        <div className="flex items-center justify-between gap-2 border-b px-4 py-2.5">
          <h2 className="text-sm font-semibold">Notifications</h2>
          <Button variant="ghost" size="sm" disabled={unread.length === 0 || markRead.isPending} onClick={() => markRead.mutate(null)}>
            Mark all as read
          </Button>
        </div>
        {items.length === 0 ? (
          <p className="p-6 text-center text-sm text-muted-foreground">No notifications yet.</p>
        ) : (
          <ul className="max-h-96 divide-y overflow-y-auto">
            {items.map((n) => (
              <li key={n.id}>
                <button
                  type="button"
                  className={cn("block w-full px-4 py-3 text-left text-sm hover:bg-accent", n.read_at == null && "bg-muted")}
                  onClick={() => {
                    if (n.read_at == null) markRead.mutate(n.id);
                    setOpen(false);
                    if (n.link.startsWith("/")) void router.navigate({ href: n.link });
                  }}
                >
                  <span className="flex items-start gap-2">
                    {n.read_at == null && <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-primary" aria-label="Unread" />}
                    <span className="min-w-0 flex-1">
                      <span className="block font-medium">{n.title}</span>
                      {n.body && <span className="block text-muted-foreground">{n.body}</span>}
                      <span className="mt-0.5 block text-xs text-muted-foreground">
                        {n.event_at ? `For ${formatDateTime(n.event_at)} · ` : ""}
                        {formatDateTime(n.created_at)}
                      </span>
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </PopoverContent>
    </Popover>
  );
}
