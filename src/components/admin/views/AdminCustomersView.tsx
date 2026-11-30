import { useMemo, useState } from "react";
import { formatINR } from "../../../lib/format";
import { Icon } from "../../../pages/portal/shop/ui";
import type { AdminDataState } from "../../../hooks/useAdminData";
import type { UserProfile } from "../../../types/portal";

export function AdminCustomersView({ data }: { data: AdminDataState }) {
  const { users, orders, subscriptions } = data;

  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<"all" | "customer" | "shop_owner" | "admin">("all");
  const [inspectingUser, setInspectingUser] = useState<UserProfile | null>(null);

  // Compute metrics per user based on phone or email
  const userMetrics = useMemo(() => {
    const map = new Map<string, { totalOrders: number; totalSpent: number; activeSubs: number }>();

    orders.forEach((o) => {
      const key = o.customerPhone || o.customerName;
      const entry = map.get(key) || { totalOrders: 0, totalSpent: 0, activeSubs: 0 };
      entry.totalOrders += 1;
      if (o.orderStatus === "completed") {
        entry.totalSpent += o.totalAmount;
      }
      map.set(key, entry);
    });

    subscriptions.forEach((s) => {
      const key = s.customerPhone || s.customerName;
      const entry = map.get(key) || { totalOrders: 0, totalSpent: 0, activeSubs: 0 };
      if (s.status === "active") {
        entry.activeSubs += 1;
      }
      map.set(key, entry);
    });

    return map;
  }, [orders, subscriptions]);

  const filteredUsers = useMemo(() => {
    return users.filter((u) => {
      if (roleFilter !== "all" && u.role !== roleFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          u.fullName.toLowerCase().includes(q) ||
          u.email.toLowerCase().includes(q) ||
          (u.phone && u.phone.includes(q))
        );
      }
      return true;
    });
  }, [users, roleFilter, search]);

  const userOrders = useMemo(() => {
    if (!inspectingUser) return [];
    return orders.filter(
      (o) =>
        (inspectingUser.phone && o.customerPhone === inspectingUser.phone) ||
        o.customerName.toLowerCase() === inspectingUser.fullName.toLowerCase()
    );
  }, [orders, inspectingUser]);

  return (
    <div className="admin-view">
      <div className="admin-pagehead">
        <div>
          <h1>Platform Users &amp; Customer Directory</h1>
          <p>Audited database of registered accounts, order frequencies, and lifetime value.</p>
        </div>
        <div className="admin-pagehead__actions">
          <span className="hh-badge hh-badge--neutral">
            {filteredUsers.length} Users Listed
          </span>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", marginBottom: "20px" }}>
        <div className="shopx-search" style={{ flex: 1, minWidth: "260px" }}>
          <Icon name="search" size={16} />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, email, phone..."
            aria-label="Search users"
          />
          {search && (
            <button type="button" className="shopx-search__clear" onClick={() => setSearch("")}>
              <Icon name="close" size={14} />
            </button>
          )}
        </div>

        <select
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value as never)}
          style={{ padding: "8px 12px", borderRadius: "8px", border: "1px solid #cbd5e1", fontSize: "13px" }}
        >
          <option value="all">All Account Roles</option>
          <option value="customer">Customers</option>
          <option value="shop_owner">Shop Owners</option>
          <option value="admin">Administrators</option>
        </select>
      </div>

      {/* Users Table */}
      <div className="shopx-card" style={{ padding: 0 }}>
        {filteredUsers.length === 0 ? (
          <div style={{ padding: "48px 24px", textAlign: "center", color: "#64748b" }}>
            <p>No user accounts found matching your query.</p>
          </div>
        ) : (
          <div className="shopx-table-wrap overflow-x-auto px-5 py-4" style={{ padding: "16px 20px" }}>
            <table className="shopx-table">
              <thead>
                <tr>
                  <th>User / Name</th>
                  <th>Contact Email</th>
                  <th>Phone Number</th>
                  <th>Platform Role</th>
                  <th>Lifetime Orders</th>
                  <th>Lifetime Spend</th>
                  <th>Active Subs</th>
                  <th style={{ textAlign: "right", paddingRight: "16px" }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {filteredUsers.map((user) => {
                  const m = userMetrics.get(user.phone || user.fullName) || {
                    totalOrders: 0,
                    totalSpent: 0,
                    activeSubs: 0,
                  };

                  return (
                    <tr key={user.id}>
                      <td>
                        <strong>{user.fullName}</strong>
                        <small style={{ display: "block", color: "#94a3b8" }}>
                          Joined {new Date(user.createdAt).toLocaleDateString("en-IN", { month: "short", year: "numeric" })}
                        </small>
                      </td>
                      <td>{user.email || "—"}</td>
                      <td>{user.phone || "—"}</td>
                      <td>
                        {user.role === "shop_owner" ? (
                          <span
                            className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 whitespace-nowrap"
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              padding: "3px 10px",
                              borderRadius: "9999px",
                              fontSize: "11px",
                              fontWeight: 600,
                              backgroundColor: "#ecfdf5",
                              color: "#047857",
                              border: "1px solid #a7f3d0",
                            }}
                          >
                            Shop Partner
                          </span>
                        ) : user.role === "admin" ? (
                          <span
                            className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-purple-50 text-purple-700 whitespace-nowrap"
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              padding: "3px 10px",
                              borderRadius: "9999px",
                              fontSize: "11px",
                              fontWeight: 600,
                              backgroundColor: "#faf5ff",
                              color: "#7e22ce",
                              border: "1px solid #e9d5ff",
                            }}
                          >
                            Admin
                          </span>
                        ) : (
                          <span
                            className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 whitespace-nowrap"
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              padding: "3px 10px",
                              borderRadius: "9999px",
                              fontSize: "11px",
                              fontWeight: 600,
                              backgroundColor: "#eff6ff",
                              color: "#1d4ed8",
                              border: "1px solid #bfdbfe",
                            }}
                          >
                            Customer
                          </span>
                        )}
                      </td>
                      <td>
                        <strong>{m.totalOrders}</strong>
                      </td>
                      <td>
                        <strong>{formatINR(m.totalSpent)}</strong>
                      </td>
                      <td>
                        {m.activeSubs > 0 ? (
                          <span className="hh-badge hh-badge--success">{m.activeSubs} Active</span>
                        ) : (
                          <span style={{ color: "#94a3b8", fontSize: "12px" }}>None</span>
                        )}
                      </td>
                      <td style={{ textAlign: "right", paddingRight: "16px" }}>
                        <button
                          type="button"
                          className="hh-btn hh-btn--xs hh-btn--ghost"
                          onClick={() => setInspectingUser(user)}
                        >
                          History
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Inspect User Order History Modal */}
      {inspectingUser && (
        <div className="admin-modal-layer">
          <div className="admin-modal-box" style={{ maxWidth: "600px" }}>
            <div className="admin-modal-head">
              <div>
                <h3>{inspectingUser.fullName}</h3>
                <small style={{ color: "#64748b" }}>
                  {inspectingUser.email} · {inspectingUser.phone || "No phone"}
                </small>
              </div>
              <button
                type="button"
                className="hh-icon-btn"
                onClick={() => setInspectingUser(null)}
              >
                <Icon name="close" size={16} />
              </button>
            </div>
            <div className="admin-modal-body">
              <h4 style={{ margin: "0 0 12px", fontSize: "14px" }}>
                Associated Orders ({userOrders.length})
              </h4>
              {userOrders.length === 0 ? (
                <p style={{ color: "#64748b", fontSize: "13px" }}>No orders placed by this user account.</p>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: "8px", maxHeight: "360px", overflowY: "auto" }}>
                  {userOrders.map((o) => (
                    <div
                      key={o.id}
                      style={{
                        padding: "10px 12px",
                        background: "#f8fafc",
                        border: "1px solid #e2e8f0",
                        borderRadius: "8px",
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        fontSize: "13px",
                      }}
                    >
                      <div>
                        <strong>#{o.orderNumber.replace(/^HH-?/i, "")}</strong> · {o.shopName}
                        <small style={{ display: "block", color: "#64748b" }}>
                          {new Date(o.createdAt).toLocaleDateString("en-IN", {
                            day: "numeric",
                            month: "short",
                            year: "numeric",
                          })} · {o.items?.length || 0} items
                        </small>
                      </div>
                      <div style={{ textAlign: "right" }}>
                        <strong>{formatINR(o.totalAmount)}</strong>
                        <small style={{ display: "block", color: "#059669" }}>{o.orderStatus}</small>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <div className="admin-modal-foot">
              <button
                type="button"
                className="hh-btn hh-btn--ghost"
                onClick={() => setInspectingUser(null)}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
