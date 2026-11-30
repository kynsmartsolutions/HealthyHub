import { useState } from "react";
import { Icon } from "../../../pages/portal/shop/ui";
import type { AdminDataState } from "../../../hooks/useAdminData";
import type { AdminAnnouncement } from "../../../types/portal";

export function AdminAnnouncementsView({ data }: { data: AdminDataState }) {
  const { announcements, broadcastAnnouncement, deleteAnnouncement } = data;

  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const [audience, setAudience] = useState<"all" | "all_shops" | "approved_shops" | "customers" | "delivery">("all_shops");
  const [priority, setPriority] = useState<"info" | "warning" | "urgent">("info");
  const [submitting, setSubmitting] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<AdminAnnouncement | null>(null);
  const [deleting, setDeleting] = useState(false);

  const handleBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !message.trim()) {
      alert("Please provide both title and broadcast message.");
      return;
    }

    setSubmitting(true);
    const result = await broadcastAnnouncement(title.trim(), message.trim(), audience, priority);
    setSubmitting(false);

    if (result.ok) {
      setTitle("");
      setMessage("");
      alert(
        result.notified === undefined
          ? "Broadcast published successfully!"
          : `Broadcast delivered to ${result.notified} recipient${result.notified === 1 ? "" : "s"}.`
      );
    } else {
      alert(result.error || "Failed to publish broadcast.");
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    const result = await deleteAnnouncement(deleteTarget.id);
    setDeleting(false);
    if (result.ok) {
      setDeleteTarget(null);
      alert("Broadcast deleted from all portals.");
    } else {
      alert(result.error || "Failed to delete broadcast.");
    }
  };

  return (
    <div className="admin-view">
      <div className="admin-pagehead">
        <div>
          <h1>Platform Announcements &amp; Broadcasts</h1>
          <p>Publish urgent operational notices and remove broadcasts from every portal.</p>
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "minmax(320px, 460px) 1fr", gap: "24px", alignItems: "flex-start" }}>
        <section className="shopx-card">
          <div className="shopx-card__head">
            <div>
              <h2>Create New Broadcast</h2>
              <p>Fanned out immediately via Realtime channels</p>
            </div>
          </div>
          <form onSubmit={handleBroadcast}>
            <div style={{ marginBottom: "14px" }}>
              <label style={{ display: "block", fontSize: "13px", fontWeight: 600, marginBottom: "6px" }}>
                Broadcast Title:
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Scheduled Maintenance or Holiday Hours"
                style={{ width: "100%", padding: "10px 12px", borderRadius: "8px", border: "1px solid #cbd5e1", fontSize: "13px" }}
              />
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px", marginBottom: "14px" }}>
              <div>
                <label style={{ display: "block", fontSize: "13px", fontWeight: 600, marginBottom: "6px" }}>
                  Target Audience:
                </label>
                <select
                  value={audience}
                  onChange={(e) => setAudience(e.target.value as never)}
                  style={{ width: "100%", padding: "8px 10px", borderRadius: "8px", border: "1px solid #cbd5e1", fontSize: "13px" }}
                >
                  <option value="all_shops">All Kitchen Partners</option>
                  <option value="approved_shops">Approved Kitchens Only</option>
                  <option value="all">Platform-Wide (All)</option>
                  <option value="customers">Customers</option>
                  <option value="delivery">Delivery Partners</option>
                </select>
              </div>

              <div>
                <label style={{ display: "block", fontSize: "13px", fontWeight: 600, marginBottom: "6px" }}>
                  Priority Level:
                </label>
                <select
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as never)}
                  style={{ width: "100%", padding: "8px 10px", borderRadius: "8px", border: "1px solid #cbd5e1", fontSize: "13px" }}
                >
                  <option value="info">Informational ℹ️</option>
                  <option value="warning">Important Warning ⚠️</option>
                  <option value="urgent">Urgent Action 🚨</option>
                </select>
              </div>
            </div>

            <div style={{ marginBottom: "18px" }}>
              <label style={{ display: "block", fontSize: "13px", fontWeight: 600, marginBottom: "6px" }}>
                Broadcast Message:
              </label>
              <textarea
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                rows={5}
                placeholder="Write clear instructions for the selected audience..."
                style={{ width: "100%", padding: "10px 12px", borderRadius: "8px", border: "1px solid #cbd5e1", fontSize: "13px", fontFamily: "inherit" }}
              />
            </div>

            <button
              type="submit"
              className="hh-btn hh-btn--primary"
              style={{ width: "100%", justifyContent: "center" }}
              disabled={submitting}
            >
              <Icon name="megaphone" size={16} />
              <span>{submitting ? "Publishing…" : "Publish Broadcast"}</span>
            </button>
          </form>
        </section>

        <section className="shopx-card">
          <div className="shopx-card__head">
            <div>
              <h2>Active Broadcast Messages</h2>
              <p>Published messages currently shown in the intended portals</p>
            </div>
            <span className="shopx-countpill">{announcements.length} active</span>
          </div>

          {announcements.length === 0 ? (
            <p style={{ color: "#64748b", fontSize: "13px" }}>No active broadcasts.</p>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: "10px", maxHeight: "560px", overflowY: "auto" }}>
              {announcements.map((a) => (
                <div
                  key={a.id}
                  style={{
                    padding: "12px 14px",
                    background: a.priority === "urgent" ? "#fff5f5" : "#f8fafc",
                    borderLeft: `4px solid ${a.priority === "urgent" ? "#ef4444" : a.priority === "warning" ? "#f59e0b" : "#059669"}`,
                    borderRadius: "0 8px 8px 0",
                    border: "1px solid #e2e8f0",
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "4px", gap: "10px" }}>
                    <strong style={{ fontSize: "14px", color: "#0f172a" }}>{a.title}</strong>
                    <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap", justifyContent: "flex-end" }}>
                      <span className={`hh-badge ${a.priority === "urgent" ? "hh-badge--danger" : a.priority === "warning" ? "hh-badge--warning" : "hh-badge--neutral"}`}>
                        {a.priority.toUpperCase()} · {a.audience}
                      </span>
                      <button
                        type="button"
                        className="hh-btn hh-btn--danger-ghost hh-btn--xs"
                        aria-label={`Delete broadcast ${a.title}`}
                        onClick={() => setDeleteTarget(a)}
                      >
                        <Icon name="trash" size={14} />
                        Delete
                      </button>
                    </div>
                  </div>
                  <p style={{ margin: "4px 0", fontSize: "13px", color: "#334155", lineHeight: 1.4 }}>
                    {a.message}
                  </p>
                  <small style={{ color: "#94a3b8" }}>
                    Sent {new Date(a.createdAt).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
                  </small>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {deleteTarget && (
        <div className="admin-modal-layer">
          <div className="admin-modal-box">
            <div className="admin-modal-head">
              <h3>Delete broadcast?</h3>
              <button type="button" className="hh-icon-btn" onClick={() => setDeleteTarget(null)} aria-label="Close dialog">
                <Icon name="close" size={16} />
              </button>
            </div>
            <div className="admin-modal-body">
              <p>
                “{deleteTarget.title}” will be removed from the active list and from all targeted portals.
              </p>
            </div>
            <div className="admin-modal-foot">
              <button type="button" className="hh-btn hh-btn--ghost" onClick={() => setDeleteTarget(null)} disabled={deleting}>
                Cancel
              </button>
              <button type="button" className="hh-btn hh-btn--danger-ghost" onClick={() => void handleDelete()} disabled={deleting}>
                {deleting ? "Deleting…" : "Delete Broadcast"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
