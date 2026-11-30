import { useMemo, useState } from "react";
import type { DeliveryDataState } from "../../../hooks/useDeliveryData";
import type { DeliveryOrder } from "../../../types/delivery";
import { formatINR } from "../../../lib/format";
import { Icon } from "../../../pages/portal/shop/ui";

export function DeliveryHistoryView({ data }: { data: DeliveryDataState }) {
  const { historyOrders } = data;

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [inspectingTrip, setInspectingTrip] = useState<DeliveryOrder | null>(null);

  const filteredHistory = useMemo(() => {
    return historyOrders.filter((trip) => {
      if (statusFilter !== "all" && trip.deliveryStatus !== statusFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          trip.orderNumber.toLowerCase().includes(q) ||
          trip.shopName.toLowerCase().includes(q) ||
          trip.customerName.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [historyOrders, statusFilter, search]);

  return (
    <div className="admin-view">
      <div className="admin-pagehead">
        <div>
          <h1>Delivery History &amp; Trip Audit Logs</h1>
          <p>Past fulfilled delivery orders, proof-of-delivery timestamps, and fee breakdowns.</p>
        </div>
        <div className="admin-pagehead__actions">
          <span className="hh-badge hh-badge--neutral">
            {filteredHistory.length} Trips Recorded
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
            placeholder="Search order #, kitchen, customer..."
            aria-label="Search trip history"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          style={{ padding: "8px 12px", borderRadius: "8px", border: "1px solid #cbd5e1", fontSize: "13px" }}
        >
          <option value="all">All Statuses</option>
          <option value="delivered">Delivered Successfully</option>
          <option value="delivery_failed">Delivery Failed</option>
        </select>
      </div>

      {/* History Table */}
      <div className="shopx-card" style={{ padding: 0 }}>
        {filteredHistory.length === 0 ? (
          <div style={{ padding: "48px 24px", textAlign: "center", color: "#64748b" }}>
            <p>No trip records found matching your filters.</p>
          </div>
        ) : (
          <div className="shopx-table-wrap overflow-x-auto px-5 py-4" style={{ padding: "16px 20px" }}>
            <table className="shopx-table">
              <thead>
                <tr>
                  <th>Order #</th>
                  <th>Delivered At</th>
                  <th>Kitchen Partner</th>
                  <th>Customer Drop</th>
                  <th>Distance</th>
                  <th>Fee + Tip</th>
                  <th>Status</th>
                  <th style={{ textAlign: "right", paddingRight: "16px" }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {filteredHistory.map((trip) => {
                  const totalPayout = trip.riderBaseFee + trip.riderTip + trip.riderBonus;
                  return (
                    <tr key={trip.id}>
                      <td>
                        <strong>#{trip.orderNumber.replace(/^HH-?/i, "")}</strong>
                      </td>
                      <td>
                        {new Date(trip.deliveredAt || trip.createdAt).toLocaleDateString("en-IN", {
                          day: "numeric",
                          month: "short",
                        })}
                        <small style={{ display: "block", color: "#94a3b8" }}>
                          {new Date(trip.deliveredAt || trip.createdAt).toLocaleTimeString([], {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </small>
                      </td>
                      <td>{trip.shopName}</td>
                      <td>{trip.customerName}</td>
                      <td>{trip.distanceKm.toFixed(1)} km</td>
                      <td>
                        <strong style={{ color: "#059669" }}>{formatINR(totalPayout)}</strong>
                        <small style={{ display: "block", color: "#64748b" }}>
                          Fee: {formatINR(trip.riderBaseFee)} · Tip: {formatINR(trip.riderTip)}
                        </small>
                      </td>
                      <td>
                        <span
                          className={`hh-badge ${
                            trip.deliveryStatus === "delivered" ? "hh-badge--success" : "hh-badge--danger"
                          }`}
                        >
                          {trip.deliveryStatus === "delivered" ? "Delivered" : "Failed"}
                        </span>
                      </td>
                      <td style={{ textAlign: "right", paddingRight: "16px" }}>
                        <button
                          type="button"
                          className="hh-btn hh-btn--xs hh-btn--ghost"
                          onClick={() => setInspectingTrip(trip)}
                        >
                          Audit Details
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

      {/* Trip Details Modal */}
      {inspectingTrip && (
        <div className="admin-modal-layer">
          <div className="admin-modal-box" style={{ maxWidth: "540px" }}>
            <div className="admin-modal-head">
              <div>
                <h3>Trip Audit: #{inspectingTrip.orderNumber.replace(/^HH-?/i, "")}</h3>
                <small style={{ color: "#64748b" }}>Proof-of-delivery timeline</small>
              </div>
              <button type="button" className="hh-icon-btn" onClick={() => setInspectingTrip(null)}>
                <Icon name="close" size={16} />
              </button>
            </div>
            <div className="admin-modal-body">
              <div style={{ display: "flex", flexDirection: "column", gap: "10px", fontSize: "13px" }}>
                <div style={{ display: "flex", justifyContent: "space-between", padding: "8px 0", borderBottom: "1px solid #f1f5f9" }}>
                  <span style={{ color: "#64748b" }}>Kitchen Pickup:</span>
                  <strong>{inspectingTrip.shopName}</strong>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", padding: "8px 0", borderBottom: "1px solid #f1f5f9" }}>
                  <span style={{ color: "#64748b" }}>Customer Destination:</span>
                  <strong>{inspectingTrip.customerName} ({inspectingTrip.customerAddress})</strong>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", padding: "8px 0", borderBottom: "1px solid #f1f5f9" }}>
                  <span style={{ color: "#64748b" }}>Delivery Distance:</span>
                  <strong>{inspectingTrip.distanceKm.toFixed(1)} km</strong>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", padding: "8px 0", borderBottom: "1px solid #f1f5f9" }}>
                  <span style={{ color: "#64748b" }}>Pickup OTP Verified:</span>
                  <span className="hh-badge hh-badge--success">Verified ({inspectingTrip.pickupOtp || "Not recorded"})</span>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", padding: "8px 0", borderBottom: "1px solid #f1f5f9" }}>
                  <span style={{ color: "#64748b" }}>Delivery OTP Verified:</span>
                  <span className="hh-badge hh-badge--success">Verified ({inspectingTrip.deliveryOtp || "Not recorded"})</span>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", padding: "8px 0" }}>
                  <span style={{ color: "#64748b" }}>Total Payout:</span>
                  <strong style={{ color: "#059669", fontSize: "16px" }}>
                    {formatINR(inspectingTrip.riderBaseFee + inspectingTrip.riderTip + inspectingTrip.riderBonus)}
                  </strong>
                </div>
              </div>
            </div>
            <div className="admin-modal-foot">
              <button type="button" className="hh-btn hh-btn--ghost" onClick={() => setInspectingTrip(null)}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
