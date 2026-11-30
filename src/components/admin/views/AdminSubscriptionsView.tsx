import { useMemo, useState } from "react";
import { formatINR } from "../../../lib/format";
import { Icon } from "../../../pages/portal/shop/ui";
import type { AdminDataState } from "../../../hooks/useAdminData";

export function AdminSubscriptionsView({ data }: { data: AdminDataState }) {
  const { subscriptions, shops } = data;

  const [search, setSearch] = useState("");
  const [shopFilter, setShopFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "paused" | "cancelled">("all");

  const filteredSubscriptions = useMemo(() => {
    return subscriptions.filter((s) => {
      if (shopFilter !== "all" && s.shopId !== shopFilter) return false;
      if (statusFilter !== "all" && s.status !== statusFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          s.customerName.toLowerCase().includes(q) ||
          s.customerPhone.includes(q) ||
          s.planName.toLowerCase().includes(q) ||
          (s.shopName && s.shopName.toLowerCase().includes(q))
        );
      }
      return true;
    });
  }, [subscriptions, shopFilter, statusFilter, search]);

  const recurringGmv = useMemo(() => {
    return subscriptions
      .filter((s) => s.status === "active")
      .reduce((sum, s) => sum + s.amountPaid, 0);
  }, [subscriptions]);

  const activeCount = useMemo(() => subscriptions.filter((s) => s.status === "active").length, [subscriptions]);
  const pausedCount = useMemo(() => subscriptions.filter((s) => s.status === "paused").length, [subscriptions]);
  const cancelledCount = useMemo(() => subscriptions.filter((s) => s.status === "cancelled").length, [subscriptions]);

  return (
    <div className="admin-view">
      <div className="admin-pagehead">
        <div>
          <h1>Meal Subscriptions Oversight</h1>
          <p>Supervise recurring customer meal plans, delivery frequency, and recurring GMV.</p>
        </div>
        <div className="admin-pagehead__actions">
          <span className="hh-badge hh-badge--success">
            Active Recurring GMV: {formatINR(recurringGmv)}
          </span>
        </div>
      </div>

      {/* KPI Counters */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
          gap: "12px",
          marginBottom: "20px",
        }}
      >
        <div style={{ padding: "12px 16px", background: "#ffffff", border: "1px solid #e2e8f0", borderRadius: "10px" }}>
          <small style={{ color: "#065f46", fontWeight: 600 }}>Active Subscribers</small>
          <strong style={{ display: "block", fontSize: "20px", color: "#047857", marginTop: "2px" }}>{activeCount}</strong>
        </div>
        <div style={{ padding: "12px 16px", background: "#ffffff", border: "1px solid #e2e8f0", borderRadius: "10px" }}>
          <small style={{ color: "#d97706", fontWeight: 600 }}>Paused Subscribers</small>
          <strong style={{ display: "block", fontSize: "20px", color: "#b45309", marginTop: "2px" }}>{pausedCount}</strong>
        </div>
        <div style={{ padding: "12px 16px", background: "#ffffff", border: "1px solid #e2e8f0", borderRadius: "10px" }}>
          <small style={{ color: "#ef4444", fontWeight: 600 }}>Cancelled</small>
          <strong style={{ display: "block", fontSize: "20px", color: "#b91c1c", marginTop: "2px" }}>{cancelledCount}</strong>
        </div>
        <div style={{ padding: "12px 16px", background: "#ffffff", border: "1px solid #e2e8f0", borderRadius: "10px" }}>
          <small style={{ color: "#4f46e5", fontWeight: 600 }}>Total Plans Enrolled</small>
          <strong style={{ display: "block", fontSize: "20px", color: "#4338ca", marginTop: "2px" }}>{subscriptions.length}</strong>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", marginBottom: "20px" }}>
        <div className="shopx-search" style={{ flex: 1, minWidth: "240px" }}>
          <Icon name="search" size={16} />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search subscriber, phone, plan..."
            aria-label="Search subscriptions"
          />
          {search && (
            <button type="button" className="shopx-search__clear" onClick={() => setSearch("")}>
              <Icon name="close" size={14} />
            </button>
          )}
        </div>

        <select
          value={shopFilter}
          onChange={(e) => setShopFilter(e.target.value)}
          style={{ padding: "8px 12px", borderRadius: "8px", border: "1px solid #cbd5e1", fontSize: "13px" }}
        >
          <option value="all">All Kitchens ({shops.length})</option>
          {shops.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as never)}
          style={{ padding: "8px 12px", borderRadius: "8px", border: "1px solid #cbd5e1", fontSize: "13px" }}
        >
          <option value="all">All Subscription Statuses</option>
          <option value="active">Active Only</option>
          <option value="paused">Paused Only</option>
          <option value="cancelled">Cancelled Only</option>
        </select>
      </div>

      {/* Table */}
      <div className="shopx-card" style={{ padding: 0 }}>
        {filteredSubscriptions.length === 0 ? (
          <div style={{ padding: "48px 24px", textAlign: "center", color: "#64748b" }}>
            <p>No subscriptions found matching the selected filters.</p>
          </div>
        ) : (
          <div className="shopx-table-wrap">
            <table className="shopx-table">
              <thead>
                <tr>
                  <th>Subscriber</th>
                  <th>Kitchen Partner</th>
                  <th>Plan Name</th>
                  <th>Meal Slot</th>
                  <th>Duration</th>
                  <th>Prepaid Amount</th>
                  <th>Status</th>
                  <th>Date Range</th>
                </tr>
              </thead>
              <tbody>
                {filteredSubscriptions.map((sub) => (
                  <tr key={sub.id}>
                    <td>
                      <strong>{sub.customerName}</strong>
                      <small style={{ display: "block", color: "#64748b" }}>{sub.customerPhone}</small>
                    </td>
                    <td>{sub.shopName}</td>
                    <td>
                      <strong>{sub.planName}</strong>
                    </td>
                    <td>{sub.mealType}</td>
                    <td>{sub.durationDays} Days</td>
                    <td>
                      <strong>{formatINR(sub.amountPaid)}</strong>
                    </td>
                    <td>
                      <span
                        className={`hh-badge ${
                          sub.status === "active"
                            ? "hh-badge--success"
                            : sub.status === "paused"
                              ? "hh-badge--warning"
                              : "hh-badge--danger"
                        }`}
                      >
                        {sub.status.toUpperCase()}
                      </span>
                    </td>
                    <td>
                      <small style={{ color: "#64748b" }}>
                        {new Date(sub.startDate).toLocaleDateString("en-IN", { day: "numeric", month: "short" })} –{" "}
                        {new Date(sub.endDate).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
                      </small>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
