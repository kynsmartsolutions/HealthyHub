import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import type { AdminAnnouncement } from "../types/portal";

export const SHOP_ANNOUNCEMENT_AUDIENCES = ["all", "all_shops"] as const;
export const APPROVED_SHOP_ANNOUNCEMENT_AUDIENCES = ["all", "all_shops", "approved_shops"] as const;
export const CUSTOMER_ANNOUNCEMENT_AUDIENCES = ["all", "customers"] as const;
export const DELIVERY_ANNOUNCEMENT_AUDIENCES = ["all", "delivery"] as const;

type PlatformAnnouncementBannerProps = {
  audiences: readonly string[];
  compact?: boolean;
};

export function PlatformAnnouncementBanner({ audiences, compact = false }: PlatformAnnouncementBannerProps) {
  const [items, setItems] = useState<AdminAnnouncement[]>([]);
  const [dismissed, setDismissed] = useState<string[]>([]);
  const audienceKey = audiences.join("|");

  useEffect(() => {
    let active = true;
    const values = audienceKey.split("|").filter(Boolean);

    const load = async () => {
      const { data, error } = await supabase
        .from("admin_announcements")
        .select("id, title, message, audience, priority, created_at")
        .in("audience", values)
        .order("created_at", { ascending: false })
        .limit(3);

      if (!active) return;
      if (error || !data) {
        setItems([]);
        return;
      }

      setItems(
        data.map((row) => ({
          id: row.id as string,
          title: (row.title as string) || "Announcement",
          message: (row.message as string) || "",
          audience: row.audience as AdminAnnouncement["audience"],
          priority: row.priority as AdminAnnouncement["priority"],
          createdAt: row.created_at as string,
        }))
      );
    };

    void load();

    const channel = supabase
      .channel(`platform-announcements-${audienceKey}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "admin_announcements" },
        () => {
          void load();
        }
      )
      .subscribe();

    return () => {
      active = false;
      void supabase.removeChannel(channel);
    };
  }, [audienceKey]);

  const visible = items.filter((item) => !dismissed.includes(item.id));
  if (visible.length === 0) return null;

  return (
    <section
      className={`platform-announcements ${compact ? "platform-announcements--compact" : ""}`}
      aria-label="Platform announcements"
    >
      {visible.map((item) => (
        <article key={item.id} className={`platform-announcement platform-announcement--${item.priority}`}>
          <span className="platform-announcement__icon" aria-hidden="true">
            {item.priority === "info" ? "i" : "!"}
          </span>
          <div className="platform-announcement__body">
            <strong>{item.title}</strong>
            {item.message && <span>{item.message}</span>}
          </div>
          <button
            type="button"
            className="platform-announcement__dismiss"
            aria-label={`Dismiss ${item.title}`}
            onClick={() => setDismissed((prev) => [...prev, item.id])}
          >
            ×
          </button>
        </article>
      ))}
    </section>
  );
}
