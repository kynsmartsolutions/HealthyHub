import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Icon } from "../../../pages/portal/shop/ui";
import type { AdminDataState } from "../../../hooks/useAdminData";

export function AdminSettingsView({ data }: { data: AdminDataState }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = (searchParams.get("tab") as "platform" | "team" | "audit") || "platform";
  const [activeTab, setActiveTab] = useState<"platform" | "team" | "audit">(initialTab);

  const { settings, saveSettings, adminUsers, updateAdminUserRole, auditLogs } = data;

  // Platform settings form state
  const [commission, setCommission] = useState(settings.defaultCommissionPercent);
  const [gst, setGst] = useState(settings.taxGstPercent);
  const [cycleDays, setCycleDays] = useState(settings.settlementCycleDays);
  const [minPayout, setMinPayout] = useState(settings.minPayoutThreshold);
  const [maintenance, setMaintenance] = useState(settings.maintenanceMode);
  const [savingSettings, setSavingSettings] = useState(false);

  // Audit search
  const [auditSearch, setAuditSearch] = useState("");

  const handleSettingsSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    const ok = await saveSettings({
      defaultCommissionPercent: Number(commission),
      taxGstPercent: Number(gst),
      settlementCycleDays: Number(cycleDays),
      minPayoutThreshold: Number(minPayout),
      maintenanceMode: maintenance,
    });
    setSavingSettings(false);
    if (ok) {
      alert("Platform settings saved successfully!");
    } else {
      alert("Failed to save platform settings.");
    }
  };

  const filteredAudits = auditLogs.filter((l) => {
    if (!auditSearch.trim()) return true;
    const q = auditSearch.toLowerCase();
    return (
      l.actionType.toLowerCase().includes(q) ||
      (l.adminName && l.adminName.toLowerCase().includes(q)) ||
      l.targetTable.toLowerCase().includes(q) ||
      (l.notes && l.notes.toLowerCase().includes(q))
    );
  });

  return (
    <div className="admin-view">
      <div className="admin-pagehead">
        <div>
          <h1>Administration &amp; System Configuration</h1>
          <p>Global financial rates, administrative roles, and immutable system audit logs.</p>
        </div>
      </div>

      {/* Subtabs */}
      <div className="admin-subtabs">
        <button
          type="button"
          className={`admin-subtab ${activeTab === "platform" ? "is-active" : ""}`}
          onClick={() => {
            setActiveTab("platform");
            setSearchParams({ tab: "platform" });
          }}
        >
          <Icon name="shield" size={14} /> Platform Configuration
        </button>
        <button
          type="button"
          className={`admin-subtab ${activeTab === "team" ? "is-active" : ""}`}
          onClick={() => {
            setActiveTab("team");
            setSearchParams({ tab: "team" });
          }}
        >
          <Icon name="users" size={14} /> Admin Staff &amp; RBAC ({adminUsers.length})
        </button>
        <button
          type="button"
          className={`admin-subtab ${activeTab === "audit" ? "is-active" : ""}`}
          onClick={() => {
            setActiveTab("audit");
            setSearchParams({ tab: "audit" });
          }}
        >
          <Icon name="document" size={14} /> Audit Trail ({auditLogs.length})
        </button>
      </div>

      {/* Tab 1: Platform Configuration */}
      {activeTab === "platform" && (
        <form onSubmit={handleSettingsSave} style={{ maxWidth: "680px" }}>
          <section className="shopx-card" style={{ marginBottom: "20px" }}>
            <div className="shopx-card__head">
              <div>
                <h2>Marketplace Commercial Rates</h2>
                <p>Default commission and GST rates applied to all partner orders</p>
              </div>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px", marginBottom: "16px" }}>
              <div>
                <label style={{ display: "block", fontSize: "13px", fontWeight: 600, marginBottom: "6px" }}>
                  Default Commission Rate (%):
                </label>
                <input
                  type="number"
                  step="0.5"
                  min="0"
                  max="100"
                  value={commission}
                  onChange={(e) => setCommission(Number(e.target.value))}
                  style={{ width: "100%", padding: "10px", borderRadius: "8px", border: "1px solid #cbd5e1" }}
                />
                <small style={{ color: "#64748b", display: "block", marginTop: "4px" }}>
                  Can be overridden individually per kitchen.
                </small>
              </div>

              <div>
                <label style={{ display: "block", fontSize: "13px", fontWeight: 600, marginBottom: "6px" }}>
                  Goods &amp; Services Tax (GST %):
                </label>
                <input
                  type="number"
                  step="0.5"
                  min="0"
                  max="100"
                  value={gst}
                  onChange={(e) => setGst(Number(e.target.value))}
                  style={{ width: "100%", padding: "10px", borderRadius: "8px", border: "1px solid #cbd5e1" }}
                />
                <small style={{ color: "#64748b", display: "block", marginTop: "4px" }}>
                  Standard restaurant GST is 5% (inclusive).
                </small>
              </div>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px", marginBottom: "16px" }}>
              <div>
                <label style={{ display: "block", fontSize: "13px", fontWeight: 600, marginBottom: "6px" }}>
                  Settlement Cycle (Days):
                </label>
                <input
                  type="number"
                  min="1"
                  max="30"
                  value={cycleDays}
                  onChange={(e) => setCycleDays(Number(e.target.value))}
                  style={{ width: "100%", padding: "10px", borderRadius: "8px", border: "1px solid #cbd5e1" }}
                />
              </div>

              <div>
                <label style={{ display: "block", fontSize: "13px", fontWeight: 600, marginBottom: "6px" }}>
                  Minimum Payout Threshold (₹):
                </label>
                <input
                  type="number"
                  min="0"
                  value={minPayout}
                  onChange={(e) => setMinPayout(Number(e.target.value))}
                  style={{ width: "100%", padding: "10px", borderRadius: "8px", border: "1px solid #cbd5e1" }}
                />
              </div>
            </div>

            <div style={{ padding: "14px", background: "#f8fafc", borderRadius: "8px", border: "1px solid #e2e8f0" }}>
              <label style={{ display: "flex", alignItems: "center", gap: "10px", cursor: "pointer" }}>
                <input
                  type="checkbox"
                  checked={maintenance}
                  onChange={(e) => setMaintenance(e.target.checked)}
                />
                <div>
                  <strong style={{ fontSize: "13px", color: maintenance ? "#b91c1c" : "#0f172a" }}>
                    Platform Maintenance Mode
                  </strong>
                  <p style={{ margin: "2px 0 0", fontSize: "12px", color: "#64748b" }}>
                    Temporarily pause public customer order placement while keeping administration active.
                  </p>
                </div>
              </label>
            </div>
          </section>

          <button
            type="submit"
            className="hh-btn hh-btn--primary"
            disabled={savingSettings}
          >
            {savingSettings ? "Saving Settings…" : "Save Platform Configuration"}
          </button>
        </form>
      )}

      {/* Tab 2: Admin Team & RBAC */}
      {activeTab === "team" && (
        <div className="shopx-card" style={{ padding: 0 }}>
          <div className="shopx-table-wrap">
            <table className="shopx-table">
              <thead>
                <tr>
                  <th>Admin Name</th>
                  <th>Email</th>
                  <th>Assigned Role</th>
                  <th>Status</th>
                  <th>Joined Date</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {adminUsers.map((user) => (
                  <tr key={user.userId}>
                    <td>
                      <strong>{user.fullName}</strong>
                    </td>
                    <td>{user.email}</td>
                    <td>
                      <select
                        value={user.adminRole}
                        onChange={(e) => void updateAdminUserRole(user.userId, e.target.value, user.isActive)}
                        style={{ padding: "4px 8px", borderRadius: "6px", border: "1px solid #cbd5e1", fontSize: "12px" }}
                      >
                        <option value="super_admin">Super Admin</option>
                        <option value="operations_admin">Operations Admin</option>
                        <option value="finance_admin">Finance Admin</option>
                        <option value="support_admin">Support Admin</option>
                      </select>
                    </td>
                    <td>
                      <span className={`hh-badge ${user.isActive ? "hh-badge--success" : "hh-badge--danger"}`}>
                        {user.isActive ? "Active" : "Disabled"}
                      </span>
                    </td>
                    <td>
                      <small style={{ color: "#64748b" }}>
                        {new Date(user.createdAt).toLocaleDateString("en-IN", { month: "short", year: "numeric" })}
                      </small>
                    </td>
                    <td>
                      <button
                        type="button"
                        className="hh-btn hh-btn--xs hh-btn--ghost"
                        onClick={() => void updateAdminUserRole(user.userId, user.adminRole, !user.isActive)}
                      >
                        {user.isActive ? "Disable Access" : "Activate Access"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab 3: Immutable Audit Trail */}
      {activeTab === "audit" && (
        <div>
          <div style={{ marginBottom: "16px", maxWidth: "380px" }}>
            <div className="shopx-search">
              <Icon name="search" size={15} />
              <input
                value={auditSearch}
                onChange={(e) => setAuditSearch(e.target.value)}
                placeholder="Search audit trail by action, admin, notes..."
                aria-label="Search audit trail"
              />
            </div>
          </div>

          <div className="shopx-card" style={{ padding: 0 }}>
            {filteredAudits.length === 0 ? (
              <div style={{ padding: "48px 24px", textAlign: "center", color: "#64748b" }}>
                <p>No audit log entries matching your search.</p>
              </div>
            ) : (
              <div className="shopx-table-wrap">
                <table className="shopx-table">
                  <thead>
                    <tr>
                      <th>Timestamp</th>
                      <th>Admin</th>
                      <th>Action</th>
                      <th>Target Entity</th>
                      <th>Target ID</th>
                      <th>Audit Justification / Notes</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredAudits.map((log) => (
                      <tr key={log.id}>
                        <td>
                          <small style={{ color: "#64748b" }}>
                            {new Date(log.createdAt).toLocaleString("en-IN", {
                              day: "numeric",
                              month: "short",
                              hour: "2-digit",
                              minute: "2-digit",
                              second: "2-digit",
                            })}
                          </small>
                        </td>
                        <td>
                          <strong>{log.adminName || "Admin"}</strong>
                        </td>
                        <td>
                          <span className="hh-badge hh-badge--neutral">
                            {log.actionType.replace(/_/g, " ")}
                          </span>
                        </td>
                        <td>
                          <code>{log.targetTable}</code>
                        </td>
                        <td>
                          <small>{log.targetId ? `#${log.targetId.slice(0, 8)}` : "—"}</small>
                        </td>
                        <td>
                          <span style={{ fontSize: "12px", color: "#334155" }}>
                            {log.notes || "System logged"}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
