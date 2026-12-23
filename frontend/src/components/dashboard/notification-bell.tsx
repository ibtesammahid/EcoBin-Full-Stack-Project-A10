"use client";

import { useState, useSyncExternalStore } from "react";
import { Bell, CheckCheck, RefreshCw } from "lucide-react";
import { notificationStore } from "@/lib/notification-store.ts";
import { formatNotificationTime } from "@/lib/notifications.ts";
import { cn } from "@/lib/utils";

export function NotificationBell() {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const { notifications, unreadCount, loading, error } = useSyncExternalStore(
    notificationStore.subscribe,
    notificationStore.getSnapshot,
    notificationStore.getServerSnapshot,
  );

  async function markRead(id: string) {
    setBusy(true);
    try { await notificationStore.markRead(id); } finally { setBusy(false); }
  }
  async function markAllRead() {
    setBusy(true);
    try { await notificationStore.markAllRead(); } finally { setBusy(false); }
  }

  return <div className="relative">
    <button
      type="button"
      aria-label={`Notifications${unreadCount ? `, ${unreadCount} unread` : ""}`}
      aria-expanded={open}
      aria-controls="notification-panel"
      onClick={() => { if (!open) void notificationStore.refresh(); setOpen(value => !value); }}
      className="relative grid size-10 place-items-center rounded-xl border border-border/80 bg-white text-heading shadow-sm shadow-black/[0.02] transition-colors hover:bg-mint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:opacity-60"
      disabled={busy}
    >
      <Bell aria-hidden="true" className="size-5" />
      {unreadCount > 0 && <span className="absolute -right-1 -top-1 grid min-w-5 place-items-center rounded-full bg-primary px-1 text-[11px] font-bold text-primary-foreground ring-2 ring-white" aria-hidden="true">
        {unreadCount > 9 ? "9+" : unreadCount}
      </span>}
    </button>

    {open && <section id="notification-panel" aria-label="Notifications" className="absolute right-0 z-50 mt-2 w-[min(calc(100vw-2rem),22rem)] rounded-2xl border border-border/80 bg-card p-3 text-sm shadow-[0_14px_36px_rgba(16,42,33,0.14)]">
      <header className="flex items-center justify-between gap-2 border-b border-border/70 pb-2">
        <div>
          <p className="font-semibold text-heading">Notifications</p>
          <p className="text-xs text-muted-foreground">{unreadCount ? `${unreadCount} unread` : "You’re all caught up"}</p>
        </div>
        <div className="flex items-center gap-1">
          <button type="button" aria-label="Refresh notifications" title="Refresh" disabled={loading || busy} onClick={() => void notificationStore.refresh()} className="grid size-8 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-heading disabled:opacity-50">
            <RefreshCw aria-hidden="true" className={cn("size-4", loading && "animate-spin")} />
          </button>
          {unreadCount > 0 && <button type="button" aria-label="Mark all as read" title="Mark all as read" disabled={busy} onClick={() => void markAllRead()} className="grid size-8 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-heading disabled:opacity-50">
            <CheckCheck aria-hidden="true" className="size-4" />
          </button>}
        </div>
      </header>

      {error && <p role="alert" className="mt-3 rounded-lg border border-destructive/20 bg-destructive/[0.04] px-3 py-2 text-xs font-medium text-destructive">{error}</p>}
      {loading && !notifications.length && <div className="mt-3 space-y-2" role="status" aria-live="polite">{[1,2,3].map(i => <div key={i} className="h-16 animate-pulse rounded-xl bg-muted/50" />)}<span className="sr-only">Loading notifications...</span></div>}
      {!loading && !notifications.length && !error && <p className="mt-4 px-1 py-4 text-center text-sm text-muted-foreground">No notifications yet.</p>}

      {notifications.length > 0 && <ul className="mt-2 max-h-80 space-y-2 overflow-y-auto pr-1">
        {notifications.map(notification => <li key={notification.id} className={cn("rounded-xl border p-3 transition-colors", notification.isRead ? "border-border/70 bg-background" : "border-primary/15 bg-mint/25")}>
          <div className="flex items-start justify-between gap-2">
            <p className="font-semibold text-heading">{notification.title}</p>
            {!notification.isRead && <button type="button" disabled={busy} onClick={() => void markRead(notification.id)} className="shrink-0 rounded-md px-2 py-1 text-xs font-semibold text-primary transition-colors hover:bg-primary/10 disabled:opacity-50">
              Mark read
            </button>}
          </div>
          <p className="mt-1 text-sm leading-6 text-muted-foreground">{notification.message}</p>
          <time dateTime={notification.createdAt} className="mt-2 block text-xs text-muted-foreground">{formatNotificationTime(notification.createdAt)}</time>
        </li>)}
      </ul>}
    </section>}
  </div>;
}
