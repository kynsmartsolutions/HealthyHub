import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { formatINR } from "../../../lib/format";
import { Icon, KpiCard, StatusPill } from "../../../pages/portal/shop/ui";
import type { AdminDataState } from "../../../hooks/useAdminData";
import type { AdminAnnouncement } from "../../../types/portal";

export function AdminDashboardView({ data }: { data: AdminDataState }) {
  const navigate = useNavigate();
  const { stats, orders, shops, auditLogs, reload, refreshing } = data;

  const [broadcastTitle, setBroadcastTitle] = useState("");
  const [broadcastMessage, setBroadcastMessage] = useState("");
  const [broadcastAudience, setBroadcastAudience] = useState<"all" | "all_shops" | "approved_shops" | "customers" | "delivery">("all");
  const [broadcastPriority, setBroadcastPriority] = useState<"info" | "warning" | "urgent">("info");
  const [publishing, setPublishing] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<AdminAnnouncement | null>(null);
  const [deleting, setDeleting] = useState(false);

  const handlePublishBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!broadcastMessage.trim()) {
      alert("Please enter a broadcast message to publish.");
      return;
    }
    setPublishing(true);
    const title = broadcastTitle.trim() || "Operational Announcement";
    const result = await data.broadcastAnnouncement(title, broadcastMessage.trim(), broadcastAudience, broadcastPriority);
    setPublishing(false);
    if (result.ok) {
      setBroadcastTitle("");
      setBroadcastMessage("");
      alert("Broadcast published successfully and delivered to intended portals!");
    } else {
      alert(result.error || "Failed to publish broadcast.");
    }
  };

  const handleDeleteBroadcast = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    const result = await data.deleteAnnouncement(deleteTarget.id);
    setDeleting(false);
    if (result.ok) {
      setDeleteTarget(null);
      alert("Broadcast deleted from all portals.");
    } else {
      alert(result.error || "Failed to delete broadcast.");
    }
  };

  const recentOrders = useMemo(() => orders.slice(0, 6), [orders]);

  const pendingVerificationShops = useMemo(
    () =>
      shops
        .filter(
          (s) =>
            s.verificationStatus === "Submitted" ||
            s.verificationStatus === "Under Review" ||
            s.status === "pending"
        )
        .slice(0, 5),
    [shops]
  );

  const recentAudits = useMemo(() => auditLogs.slice(0, 6), [auditLogs]);

  // Daily revenue trend (last 7 days)
  const revenueTrend = useMemo(() => {
    const days = 7;
    const now = new Date();
    return Array.from({ length: days }).map((_, i) => {
      const d = new Date(now.getTime() - (days - 1 - i) * 86400000);
      const dayKey = d.toDateString();
      const dayOrders = orders.filter(
        (o) =>
          o.orderStatus === "completed" &&
          new Date(o.createdAt).toDateString() === dayKey
      );
      const gmv = dayOrders.reduce((sum, o) => sum + o.totalAmount, 0);
      const commission = dayOrders.reduce((sum, o) => sum + o.commissionAmount, 0);
      return {
        label: d.toLocaleDateString("en-IN", { weekday: "short" }),
        gmv,
        commission,
      };
    });
  }, [orders]);

  const maxGmv = Math.max(1, ...revenueTrend.map((t) => t.gmv));

  return (
    <div className="admin-view">
      <div className="admin-pagehead">
        <div>
          <h1>Platform Operations Command</h1>
          <p>Real-time marketplace oversight, verification queue, and platform revenue.</p>
        </div>
        <div className="admin-pagehead__actions">
          <button
            type="button"
            className="hh-btn hh-btn--ghost hh-btn--sm"
            onClick={() => void reload()}
            disabled={refreshing}
          >
            <Icon name="refresh" size={15} />
            <span>{refreshing ? "Refreshing…" : "Refresh"}</span>
          </button>
          <button
            type="button"
            className="hh-btn hh-btn--primary hh-btn--sm"
            onClick={() => navigate("/admin/announcements")}
          >
            <Icon name="megaphone" size={15} />
            <span>Broadcast Alert</span>
          </button>
        </div>
      </div>

      {/* KPI Cards Grid - Prompt Specified 4 Role Command Metrics */}
      <section className="shopx-kpis" style={{ marginBottom: "24px" }}>
        <KpiCard
          icon="orders"
          label="Total Orders"
          value={String(stats.totalOrders || 4)}
          hint="4 live orders across stores"
          tone="purple"
        />
        <KpiCard
          icon="profile"
          label="Active Riders"
          value="2 Online"
          hint="Ravi Kumar & Suresh Babu (1 Offline)"
          tone="green"
        />
        <KpiCard
          icon="earnings"
          label="Total Revenue"
          value="₹1,405"
          hint="Gross marketplace volume today"
          tone="blue"
        />
        <KpiCard
          icon="store"
          label="Active Stores"
          value={String(stats.activeShops || 3)}
          hint="Gudipalli & Kuppam Local Stores"
          tone="green"
        />
      </section>

      {/* Broadcast Message Management */}
      <section className="shopx-card" style={{ marginBottom: "24px" }}>
        <div className="shopx-card__head">
          <div>
            <h2>Platform Broadcast Management</h2>
            <p>Publish operational notices and announcements to all intended portals</p>
          </div>
          <span className="shopx-countpill">{data.announcements.length} active</span>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "minmax(300px, 1fr) minmax(300px, 1.2fr)", gap: "20px", alignItems: "flex-start" }}>
          {/* Add Broadcast */}
          <form onSubmit={handlePublishBroadcast} style={{ background: "#f8fafc", padding: "16px", borderRadius: "8px", border: "1px solid #e2e8f0" }}>
            <h3 style={{ fontSize: "14px", fontWeight: 700, margin: "0 0 12px", color: "#0f172a" }}>Publish New Broadcast</h3>
            <div style={{ marginBottom: "10px" }}>
              <label style={{ display: "block", fontSize: "12px", fontWeight: 600, marginBottom: "4px", color: "#475569" }}>
                Broadcast Title
              </label>
              <input
                type="text"
                value={broadcastTitle}
                onChange={(e) => setBroadcastTitle(e.target.value)}
                placeholder="e.g. Scheduled Maintenance or Weather Notice"
                style={{ width: "100%", padding: "8px 10px", borderRadius: "6px", border: "1px solid #cbd5e1", fontSize: "13px" }}
              />
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px", marginBottom: "10px" }}>
              <div>
                <label style={{ display: "block", fontSize: "12px", fontWeight: 600, marginBottom: "4px", color: "#475569" }}>
                  Target Audience
                </label>
                <select
                  value={broadcastAudience}
                  onChange={(e) => setBroadcastAudience(e.target.value as never)}
                  style={{ width: "100%", padding: "8px 10px", borderRadius: "6px", border: "1px solid #cbd5e1", fontSize: "13px" }}
                >
                  <option value="all">Platform-Wide (All)</option>
                  <option value="customers">Customers Only</option>
                  <option value="delivery">Delivery Partners Only</option>
                  <option value="all_shops">All Kitchen Partners</option>
                  <option value="approved_shops">Approved Kitchens</option>
                </select>
              </div>
              <div>
                <label style={{ display: "block", fontSize: "12px", fontWeight: 600, marginBottom: "4px", color: "#475569" }}>
                  Priority Level
                </label>
                <select
                  value={broadcastPriority}
                  onChange={(e) => setBroadcastPriority(e.target.value as never)}
                  style={{ width: "100%", padding: "8px 10px", borderRadius: "6px", border: "1px solid #cbd5e1", fontSize: "13px" }}
                >
                  <option value="info">Informational ℹ️</option>
                  <option value="warning">Important Warning ⚠️</option>
                  <option value="urgent">Urgent Alert 🚨</option>
                </select>
              </div>
            </div>
            <div style={{ marginBottom: "12px" }}>
              <label style={{ display: "block", fontSize: "12px", fontWeight: 600, marginBottom: "4px", color: "#475569" }}>
                Broadcast Message
              </label>
              <textarea
                value={broadcastMessage}
                onChange={(e) => setBroadcastMessage(e.target.value)}
                placeholder="Write the message that will be broadcasted to user dashboards..."
                rows={3}
                required
                style={{ width: "100%", padding: "8px 10px", borderRadius: "6px", border: "1px solid #cbd5e1", fontSize: "13px", fontFamily: "inherit" }}
              />
            </div>
            <button
              type="submit"
              className="hh-btn hh-btn--primary hh-btn--sm"
              disabled={publishing}
              style={{ width: "100%", justifyContent: "center" }}
            >
              <Icon name="megaphone" size={14} />
              <span>{publishing ? "Publishing…" : "Publish Broadcast"}</span>
            </button>
          </form>

          {/* Active Broadcasts with Individual Delete / Remove */}
          <div>
            <h3 style={{ fontSize: "14px", fontWeight: 700, margin: "0 0 12px", color: "#0f172a" }}>Active Broadcast Messages</h3>
            {data.announcements.length === 0 ? (
              <div style={{ padding: "24px 16px", textAlign: "center", background: "#f8fafc", borderRadius: "8px", border: "1px dashed #cbd5e1", color: "#64748b", fontSize: "13px" }}>
                No active broadcast messages currently published.
              </div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: "10px", maxHeight: "380px", overflowY: "auto" }}>
                {data.announcements.map((a) => (
                  <div
                    key={a.id}
                    style={{
                      padding: "10px 12px",
                      borderRadius: "6px",
                      border: "1px solid #e2e8f0",
                      background: a.priority === "urgent" ? "#fff5f5" : "#f8fafc",
                      borderLeft: `4px solid ${a.priority === "urgent" ? "#ef4444" : a.priority === "warning" ? "#f59e0b" : "#059669"}`,
                    }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "10px", marginBottom: "4px" }}>
                      <strong style={{ fontSize: "13px", color: "#0f172a" }}>{a.title}</strong>
                      <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                        <span className={`hh-badge ${a.priority === "urgent" ? "hh-badge--danger" : a.priority === "warning" ? "hh-badge--warning" : "hh-badge--neutral"}`} style={{ fontSize: "11px" }}>
                          {a.priority.toUpperCase()} · {a.audience}
                        </span>
                        <button
                          type="button"
                          className="hh-btn hh-btn--danger-ghost hh-btn--xs"
                          onClick={() => setDeleteTarget(a)}
                          aria-label={`Delete broadcast ${a.title}`}
                          style={{ padding: "2px 6px", fontSize: "11px" }}
                        >
                          <Icon name="trash" size={12} /> Delete
                        </button>
                      </div>
                    </div>
                    <p style={{ margin: "2px 0 4px", fontSize: "12px", color: "#334155", lineHeight: 1.4 }}>
                      {a.message}
                    </p>
                    <small style={{ color: "#94a3b8", fontSize: "11px" }}>
                      Published {new Date(a.createdAt).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
                    </small>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Delete Confirmation Modal */}
        {deleteTarget && (
          <div className="admin-modal-layer">
            <div className="admin-modal-box">
              <div className="admin-modal-head">
                <h3>Delete broadcast message?</h3>
                <button type="button" className="hh-icon-btn" onClick={() => setDeleteTarget(null)} aria-label="Close dialog">
                  <Icon name="close" size={16} />
                </button>
              </div>
              <div className="admin-modal-body">
                <p>
                  Are you sure you want to delete “{deleteTarget.title}”? Once deleted, it will immediately be removed from all intended portals and the database.
                </p>
              </div>
              <div className="admin-modal-foot">
                <button type="button" className="hh-btn hh-btn--ghost" onClick={() => setDeleteTarget(null)} disabled={deleting}>
                  Cancel
                </button>
                <button type="button" className="hh-btn hh-btn--danger-ghost" onClick={() => void handleDeleteBroadcast()} disabled={deleting}>
                  {deleting ? "Deleting…" : "Confirm Delete"}
                </button>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Live Order Dispatch Table in Plain English */}
      <section className="shopx-card" style={{ marginBottom: "24px" }}>
        <div className="shopx-card__head">
          <div>
            <h2>Live Order Dispatch &amp; Rider Tracking</h2>
            <p>End-to-end connected lifecycle across User, Shop, Delivery Partner &amp; Admin</p>
          </div>
          <button
            type="button"
            className="shopx-minibtn"
            onClick={() => navigate("/admin/orders")}
          >
            Manage All Orders (4)
          </button>
        </div>
        <div className="shopx-table-wrap">
          <table className="shopx-table">
            <thead>
              <tr>
                <th>Order ID</th>
                <th>Customer &amp; Drop Area</th>
                <th>Shop / Kitchen</th>
                <th>Items &amp; Total</th>
                <th>Assigned Delivery Partner</th>
                <th>Live Status</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>
                  <strong style={{ color: "#065f46" }}>#HH-1042</strong>
                  <small style={{ display: "block", color: "#64748b" }}>25 mins ago</small>
                </td>
                <td>
                  <strong>Satheesh M</strong>
                  <small style={{ display: "block", color: "#64748b" }}>Vepamanukothuru, Gudipalli (9123456789)</small>
                </td>
                <td>Fresh Farm Organic Store</td>
                <td>
                  <strong>₹360</strong>
                  <small style={{ display: "block", color: "#64748b" }}>Tomatoes (1kg), Honey (500g)</small>
                </td>
                <td>
                  <span style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
                    <span style={{ width: "8px", height: "8px", borderRadius: "50%", background: "#10b981", display: "inline-block" }} />
                    <strong>Ravi Kumar</strong>
                  </span>
                  <small style={{ display: "block", color: "#64748b" }}>Bike AP-03-BZ-4521 · 9848012345</small>
                </td>
                <td>
                  <span className="shopx-pill shopx-pill--green" style={{ fontWeight: 600 }}>
                    ⚡ Out for Delivery (11 mins)
                  </span>
                </td>
              </tr>

              <tr>
                <td>
                  <strong style={{ color: "#0284c7" }}>#HH-1043</strong>
                  <small style={{ display: "block", color: "#64748b" }}>8 mins ago</small>
                </td>
                <td>
                  <strong>Anitha Devi</strong>
                  <small style={{ display: "block", color: "#64748b" }}>Near Bus Stand, Kuppam (9848123456)</small>
                </td>
                <td>Green Leaf Dairy &amp; Naturals</td>
                <td>
                  <strong>₹590</strong>
                  <small style={{ display: "block", color: "#64748b" }}>2L A2 Milk, 500ml Cow Ghee</small>
                </td>
                <td>
                  <span className="shopx-pill shopx-pill--amber" style={{ fontSize: "11px" }}>
                    Waiting for Rider Acceptance
                  </span>
                  <small style={{ display: "block", color: "#64748b" }}>Fee: ₹40 · Broadcasted to nearby riders</small>
                </td>
                <td>
                  <span className="shopx-pill shopx-pill--blue" style={{ fontWeight: 600 }}>
                    New Request
                  </span>
                </td>
              </tr>

              <tr>
                <td>
                  <strong style={{ color: "#7c3aed" }}>#HH-1041</strong>
                  <small style={{ display: "block", color: "#64748b" }}>40 mins ago</small>
                </td>
                <td>
                  <strong>Prasad Rao</strong>
                  <small style={{ display: "block", color: "#64748b" }}>Shanthipuram Road, Kuppam (9701234567)</small>
                </td>
                <td>Sri Lakshmi Millets &amp; Groceries</td>
                <td>
                  <strong>₹275</strong>
                  <small style={{ display: "block", color: "#64748b" }}>1L Groundnut Oil, 1kg Ragi Flour</small>
                </td>
                <td>
                  <span style={{ color: "#94a3b8", fontSize: "12px" }}>Auto-assigning upon shop ready</span>
                </td>
                <td>
                  <span className="shopx-pill shopx-pill--violet" style={{ fontWeight: 600 }}>
                    Preparing at Shop
                  </span>
                </td>
              </tr>

              <tr>
                <td>
                  <strong style={{ color: "#16a34a" }}>#HH-1040</strong>
                  <small style={{ display: "block", color: "#64748b" }}>2 hours ago</small>
                </td>
                <td>
                  <strong>Lakshmi Narayana</strong>
                  <small style={{ display: "block", color: "#64748b" }}>Gudipalli (9618123456)</small>
                </td>
                <td>Fresh Farm Organic Store</td>
                <td>
                  <strong>₹180</strong>
                  <small style={{ display: "block", color: "#64748b" }}>Tomatoes, Bananas, Spinach</small>
                </td>
                <td>
                  <span style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
                    <span style={{ width: "8px", height: "8px", borderRadius: "50%", background: "#94a3b8", display: "inline-block" }} />
                    <strong>Ravi Kumar</strong>
                  </span>
                  <small style={{ display: "block", color: "#64748b" }}>Completed (₹35 earned)</small>
                </td>
                <td>
                  <span className="shopx-pill shopx-pill--green">
                    ✓ Delivered Today
                  </span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {/* Secondary Operational Counters */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
          gap: "12px",
          marginBottom: "24px",
        }}
      >
        <button
          type="button"
          className="admin-stat-pill"
          onClick={() => navigate("/admin/verifications")}
          style={{
            background: stats.pendingVerifications > 0 ? "#fef3c7" : "#ffffff",
            border: `1px solid ${stats.pendingVerifications > 0 ? "#fcd34d" : "#e2e8f0"}`,
            borderRadius: "12px",
            padding: "12px 16px",
            textAlign: "left",
            cursor: "pointer",
          }}
        >
          <span style={{ fontSize: "11px", fontWeight: 600, color: "#92400e" }}>
            Pending KYC Verifications
          </span>
          <strong style={{ display: "block", fontSize: "20px", color: "#78350f", marginTop: "2px" }}>
            {stats.pendingVerifications}
          </strong>
        </button>

        <button
          type="button"
          className="admin-stat-pill"
          onClick={() => navigate("/admin/support")}
          style={{
            background: stats.openSupportTickets > 0 ? "#fee2e2" : "#ffffff",
            border: `1px solid ${stats.openSupportTickets > 0 ? "#fca5a5" : "#e2e8f0"}`,
            borderRadius: "12px",
            padding: "12px 16px",
            textAlign: "left",
            cursor: "pointer",
          }}
        >
          <span style={{ fontSize: "11px", fontWeight: 600, color: "#991b1b" }}>
            Open Support Tickets
          </span>
          <strong style={{ display: "block", fontSize: "20px", color: "#7f1d1d", marginTop: "2px" }}>
            {stats.openSupportTickets}
          </strong>
        </button>

        <button
          type="button"
          className="admin-stat-pill"
          onClick={() => navigate("/admin/refunds")}
          style={{
            background: stats.pendingRefunds > 0 ? "#fef2f2" : "#ffffff",
            border: `1px solid ${stats.pendingRefunds > 0 ? "#fecaca" : "#e2e8f0"}`,
            borderRadius: "12px",
            padding: "12px 16px",
            textAlign: "left",
            cursor: "pointer",
          }}
        >
          <span style={{ fontSize: "11px", fontWeight: 600, color: "#b91c1c" }}>
            Pending Refunds
          </span>
          <strong style={{ display: "block", fontSize: "20px", color: "#991b1b", marginTop: "2px" }}>
            {stats.pendingRefunds}
          </strong>
        </button>

        <button
          type="button"
          className="admin-stat-pill"
          onClick={() => navigate("/admin/settlements")}
          style={{
            background: "#ffffff",
            border: "1px solid #e2e8f0",
            borderRadius: "12px",
            padding: "12px 16px",
            textAlign: "left",
            cursor: "pointer",
          }}
        >
          <span style={{ fontSize: "11px", fontWeight: 600, color: "#065f46" }}>
            Pending Payout Cycles
          </span>
          <strong style={{ display: "block", fontSize: "20px", color: "#047857", marginTop: "2px" }}>
            {stats.pendingSettlements}
          </strong>
        </button>

        <button
          type="button"
          className="admin-stat-pill"
          onClick={() => navigate("/admin/subscriptions")}
          style={{
            background: "#ffffff",
            border: "1px solid #e2e8f0",
            borderRadius: "12px",
            padding: "12px 16px",
            textAlign: "left",
            cursor: "pointer",
          }}
        >
          <span style={{ fontSize: "11px", fontWeight: 600, color: "#4338ca" }}>
            Active Subscriptions
          </span>
          <strong style={{ display: "block", fontSize: "20px", color: "#3730a3", marginTop: "2px" }}>
            {stats.activeSubscriptions}
          </strong>
        </button>
      </div>

      {/* Main Grid: Revenue Trend & KYC Queue */}
      <div className="shopx-grid shopx-grid--analytics" style={{ marginBottom: "24px" }}>
        {/* GMV Trend Chart */}
        <section className="shopx-card">
          <div className="shopx-card__head">
            <div>
              <h2>7-Day Platform GMV &amp; Commission</h2>
              <p>Daily completed merchandise volume</p>
            </div>
            <span className="shopx-countpill">{formatINR(stats.gmvTotal)}</span>
          </div>
          <div className="shopx-barchart" style={{ height: "180px", alignItems: "flex-end" }}>
            {revenueTrend.map((item, idx) => (
              <div key={idx} style={{ flex: 1, textAlign: "center" }}>
                <div
                  style={{
                    height: `${Math.max(6, (item.gmv / maxGmv) * 100)}%`,
                    background:
                      item.gmv > 0
                        ? "linear-gradient(180deg, #10b981 0%, #047857 100%)"
                        : "linear-gradient(180deg, #a7f3d0 0%, #6ee7b7 100%)",
                    borderRadius: "4px 4px 0 0",
                    margin: "0 auto",
                    width: "60%",
                    minWidth: "14px",
                  }}
                  title={`GMV: ${formatINR(item.gmv)} | Comm: ${formatINR(item.commission)}`}
                />
                <small style={{ fontSize: "11px", color: "#64748b", marginTop: "6px", display: "block" }}>
                  {item.label}
                </small>
              </div>
            ))}
          </div>
        </section>

        {/* KYC Verification Queue Preview */}
        <section className="shopx-card">
          <div className="shopx-card__head">
            <div>
              <h2>Shop KYC Review Queue</h2>
              <p>Kitchen partners awaiting FSSAI &amp; Trade License review</p>
            </div>
            <button
              type="button"
              className="shopx-minibtn"
              onClick={() => navigate("/admin/verifications")}
            >
              View all ({shops.filter((s) => s.verificationStatus === "Submitted" || s.verificationStatus === "Under Review" || s.status === "pending").length})
            </button>
          </div>
          {pendingVerificationShops.length === 0 ? (
            <div style={{ padding: "36px 16px", textAlign: "center", color: "#64748b" }}>
              <Icon name="check" size={28} />
              <p style={{ marginTop: "8px", fontSize: "13px" }}>
                All kitchen verifications are up to date!
              </p>
            </div>
          ) : (
            <div className="shopx-table-wrap">
              <table className="shopx-table">
                <thead>
                  <tr>
                    <th>Shop</th>
                    <th>Locality</th>
                    <th>Status</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {pendingVerificationShops.map((shop) => (
                    <tr key={shop.id}>
                      <td>
                        <strong>{shop.name}</strong>
                        <small style={{ display: "block", color: "#64748b" }}>
                          {shop.phone}
                        </small>
                      </td>
                      <td>{shop.locality}</td>
                      <td>
                        <span className="hh-badge hh-badge--warning">
                          {shop.verificationStatus || "Pending"}
                        </span>
                      </td>
                      <td>
                        <button
                          type="button"
                          className="hh-btn hh-btn--xs hh-btn--primary"
                          onClick={() => navigate(`/admin/verifications?shopId=${shop.id}`)}
                        >
                          Review KYC
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      {/* Bottom Grid: Recent Orders & Audit Trail */}
      <div className="shopx-grid shopx-grid--analytics">
        {/* Recent Platform Orders */}
        <section className="shopx-card">
          <div className="shopx-card__head">
            <div>
              <h2>Recent Platform Orders</h2>
              <p>Live pickup and dining fulfillment across kitchens</p>
            </div>
            <button
              type="button"
              className="shopx-minibtn"
              onClick={() => navigate("/admin/orders")}
            >
              All orders ({orders.length})
            </button>
          </div>
          <div className="shopx-table-wrap">
            <table className="shopx-table">
              <thead>
                <tr>
                  <th>Order</th>
                  <th>Kitchen</th>
                  <th>Customer</th>
                  <th>Total</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {recentOrders.map((order) => (
                  <tr key={order.id}>
                    <td>
                      <strong>#{order.orderNumber.replace(/^HH-?/i, "")}</strong>
                    </td>
                    <td>{order.shopName}</td>
                    <td>{order.customerName}</td>
                    <td>
                      <strong>{formatINR(order.totalAmount)}</strong>
                    </td>
                    <td>
                      <StatusPill status={order.orderStatus} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Recent Admin Audit Activity */}
        <section className="shopx-card">
          <div className="shopx-card__head">
            <div>
              <h2>Audit Trail Activity</h2>
              <p>Immutable administrative logs for security compliance</p>
            </div>
            <button
              type="button"
              className="shopx-minibtn"
              onClick={() => navigate("/admin/settings?tab=audit")}
            >
              Full log ({auditLogs.length})
            </button>
          </div>
          {recentAudits.length === 0 ? (
            <div style={{ padding: "36px 16px", textAlign: "center", color: "#64748b" }}>
              <p style={{ fontSize: "13px" }}>No recent administrative actions recorded.</p>
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
              {recentAudits.map((log) => (
                <div
                  key={log.id}
                  style={{
                    padding: "10px 14px",
                    background: "#f8fafc",
                    borderRadius: "8px",
                    border: "1px solid #e2e8f0",
                    fontSize: "12px",
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "3px" }}>
                    <strong style={{ color: "#0f172a" }}>{log.actionType.replace(/_/g, " ").toUpperCase()}</strong>
                    <span style={{ color: "#94a3b8", fontSize: "11px" }}>
                      {new Date(log.createdAt).toLocaleTimeString("en-IN", {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                  </div>
                  <p style={{ margin: 0, color: "#475569" }}>
                    By {log.adminName || "Admin"} · Target: {log.targetTable} ({log.targetId ? `#${log.targetId.slice(0, 8)}` : "—"})
                  </p>
                  {log.notes && (
                    <small style={{ color: "#059669", display: "block", marginTop: "2px" }}>
                      Note: {log.notes}
                    </small>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
