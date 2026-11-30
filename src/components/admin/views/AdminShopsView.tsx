import { useMemo, useState } from "react";
import { formatINR } from "../../../lib/format";
import { Icon } from "../../../pages/portal/shop/ui";
import type { AdminDataState } from "../../../hooks/useAdminData";
import type { PortalShop } from "../../../types/portal";

export function AdminShopsView({ data }: { data: AdminDataState }) {
  const { shops, orders, settings, updateShopCommission } = data;

  const [search, setSearch] = useState("");
  const [localityFilter, setLocalityFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState<"all" | "approved" | "pending" | "suspended">("all");
  const [editingCommissionShop, setEditingCommissionShop] = useState<PortalShop | null>(null);
  const [commissionInput, setCommissionInput] = useState("");
  const [saving, setSaving] = useState(false);

  // Compute metrics per shop
  const shopMetrics = useMemo(() => {
    const map = new Map<string, { totalOrders: number; gmv: number }>();
    orders.forEach((o) => {
      const entry = map.get(o.shopId) || { totalOrders: 0, gmv: 0 };
      entry.totalOrders += 1;
      if (o.orderStatus === "completed") {
        entry.gmv += o.totalAmount;
      }
      map.set(o.shopId, entry);
    });
    return map;
  }, [orders]);

  // Unique localities
  const localities = useMemo(() => {
    const set = new Set<string>();
    shops.forEach((s) => {
      if (s.locality) set.add(s.locality);
    });
    return Array.from(set).sort();
  }, [shops]);

  // Filtered list
  const filteredShops = useMemo(() => {
    return shops.filter((s) => {
      if (statusFilter !== "all") {
        const canonical = s.verificationStatus?.toLowerCase() || s.status;
        if (statusFilter === "approved" && canonical !== "approved") return false;
        if (statusFilter === "pending" && canonical !== "submitted" && canonical !== "under review" && canonical !== "pending") return false;
        if (statusFilter === "suspended" && canonical !== "suspended") return false;
      }
      if (localityFilter !== "all" && s.locality !== localityFilter) {
        return false;
      }
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          s.name.toLowerCase().includes(q) ||
          s.locality.toLowerCase().includes(q) ||
          s.phone.includes(q) ||
          (s.ownerEmail && s.ownerEmail.toLowerCase().includes(q))
        );
      }
      return true;
    });
  }, [shops, statusFilter, localityFilter, search]);

  const handleCommissionSave = async () => {
    if (!editingCommissionShop) return;
    setSaving(true);
    const parsed = commissionInput.trim() === "" ? null : Number(commissionInput);
    if (parsed != null && (isNaN(parsed) || parsed < 0 || parsed > 100)) {
      alert("Commission percentage must be a valid number between 0 and 100, or blank for platform default.");
      setSaving(false);
      return;
    }

    const ok = await updateShopCommission(editingCommissionShop.id, parsed);
    setSaving(false);
    if (ok) {
      setEditingCommissionShop(null);
      setCommissionInput("");
    } else {
      alert("Failed to update commission rate.");
    }
  };

  return (
    <div className="admin-view">
      <div className="admin-pagehead">
        <div>
          <h1>Kitchens &amp; Commission Control</h1>
          <p>Directory of all food partners, live availability, and custom commission rates.</p>
        </div>
        <div className="admin-pagehead__actions">
          <span className="hh-badge hh-badge--info">
            Default Commission: {settings.defaultCommissionPercent}%
          </span>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div style={{ display: "flex", gap: "12px", flexWrap: "wrap", marginBottom: "20px" }}>
        <div className="shopx-search" style={{ flex: 1, minWidth: "260px" }}>
          <Icon name="search" size={16} />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search kitchen name, phone, email..."
            aria-label="Search kitchens"
          />
          {search && (
            <button type="button" className="shopx-search__clear" onClick={() => setSearch("")}>
              <Icon name="close" size={14} />
            </button>
          )}
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as never)}
          className="hh-select"
          style={{ padding: "8px 14px", borderRadius: "8px", border: "1px solid #cbd5e1" }}
        >
          <option value="all">All Verification Statuses</option>
          <option value="approved">Approved &amp; Live</option>
          <option value="pending">Pending Review</option>
          <option value="suspended">Suspended</option>
        </select>

        <select
          value={localityFilter}
          onChange={(e) => setLocalityFilter(e.target.value)}
          className="hh-select"
          style={{ padding: "8px 14px", borderRadius: "8px", border: "1px solid #cbd5e1" }}
        >
          <option value="all">All Localities ({localities.length})</option>
          {localities.map((loc) => (
            <option key={loc} value={loc}>
              {loc}
            </option>
          ))}
        </select>
      </div>

      {/* Kitchens Table */}
      <div className="shopx-card" style={{ padding: 0 }}>
        {filteredShops.length === 0 ? (
          <div style={{ padding: "48px 24px", textAlign: "center", color: "#64748b" }}>
            <p>No kitchens found matching your filter criteria.</p>
          </div>
        ) : (
          <div className="shopx-table-wrap overflow-x-auto px-5 py-4" style={{ padding: "16px 20px" }}>
            <table className="shopx-table">
              <thead>
                <tr>
                  <th>Kitchen Name</th>
                  <th>Locality</th>
                  <th>Live Status</th>
                  <th>Total Orders</th>
                  <th>Completed GMV</th>
                  <th>Commission Rate</th>
                  <th style={{ textAlign: "right", paddingRight: "16px" }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {filteredShops.map((shop) => {
                  const m = shopMetrics.get(shop.id) || { totalOrders: 0, gmv: 0 };
                  const isOnline = shop.availabilityStatus === "open" && !shop.temporarilyClosed;
                  const effectiveCommission = shop.commissionPercent ?? settings.defaultCommissionPercent;

                  return (
                    <tr key={shop.id}>
                      <td>
                        <strong>{shop.name}</strong>
                        <small style={{ display: "block", color: "#64748b" }}>
                          {shop.phone} · Min {formatINR(shop.minOrderAmount)}
                        </small>
                      </td>
                      <td>
                        {shop.locality}
                        <small style={{ display: "block", color: "#94a3b8" }}>{shop.pincode || "—"}</small>
                      </td>
                      <td>
                        <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                          <span
                            style={{
                              width: "8px",
                              height: "8px",
                              borderRadius: "50%",
                              background: isOnline ? "#10b981" : "#94a3b8",
                            }}
                          />
                          <span style={{ fontSize: "12px", color: isOnline ? "#065f46" : "#64748b" }}>
                            {isOnline ? "Online" : "Offline"}
                          </span>
                        </div>
                      </td>
                      <td>
                        <strong>{m.totalOrders}</strong>
                      </td>
                      <td>
                        <strong>{formatINR(m.gmv)}</strong>
                      </td>
                      <td>
                        <span
                          className={`hh-badge ${shop.commissionPercent != null ? "hh-badge--warning" : "hh-badge--neutral"}`}
                          title={shop.commissionPercent != null ? "Custom shop override" : "Platform default"}
                        >
                          {effectiveCommission}% {shop.commissionPercent != null ? "(Custom)" : "(Default)"}
                        </span>
                      </td>
                      <td style={{ textAlign: "right", paddingRight: "16px" }}>
                        <button
                          type="button"
                          className="hh-btn hh-btn--xs hh-btn--ghost"
                          onClick={() => {
                            setEditingCommissionShop(shop);
                            setCommissionInput(shop.commissionPercent != null ? String(shop.commissionPercent) : "");
                          }}
                        >
                          Edit Rate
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

      {/* Edit Commission Modal */}
      {editingCommissionShop && (
        <div className="admin-modal-layer">
          <div className="admin-modal-box">
            <div className="admin-modal-head">
              <h3>Custom Commission Rate: {editingCommissionShop.name}</h3>
              <button
                type="button"
                className="hh-icon-btn"
                onClick={() => setEditingCommissionShop(null)}
              >
                <Icon name="close" size={16} />
              </button>
            </div>
            <div className="admin-modal-body">
              <p style={{ margin: "0 0 16px", fontSize: "13px", color: "#64748b" }}>
                Platform default rate is <strong>{settings.defaultCommissionPercent}%</strong>. Leave blank to inherit the platform default rate, or specify a custom percentage for this partner.
              </p>
              <label style={{ display: "block", marginBottom: "8px", fontSize: "13px", fontWeight: 600 }}>
                Commission Percentage (%):
              </label>
              <input
                type="number"
                step="0.5"
                min="0"
                max="100"
                value={commissionInput}
                onChange={(e) => setCommissionInput(e.target.value)}
                placeholder={`Leave empty for default (${settings.defaultCommissionPercent}%)`}
                style={{
                  width: "100%",
                  padding: "10px 14px",
                  borderRadius: "8px",
                  border: "1px solid #cbd5e1",
                  fontSize: "14px",
                }}
              />
            </div>
            <div className="admin-modal-foot">
              <button
                type="button"
                className="hh-btn hh-btn--ghost"
                onClick={() => setEditingCommissionShop(null)}
                disabled={saving}
              >
                Cancel
              </button>
              <button
                type="button"
                className="hh-btn hh-btn--primary"
                onClick={() => void handleCommissionSave()}
                disabled={saving}
              >
                {saving ? "Saving…" : "Save Commission Rate"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
