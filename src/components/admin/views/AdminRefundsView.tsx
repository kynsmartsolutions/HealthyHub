import { useMemo, useState } from "react";
import { formatINR } from "../../../lib/format";
import { Icon } from "../../../pages/portal/shop/ui";
import type { AdminDataState } from "../../../hooks/useAdminData";
import type { ShopRefund } from "../../../types/portal";

export function AdminRefundsView({ data }: { data: AdminDataState }) {
  const { refunds, shops, processRefund } = data;

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "pending" | "processing" | "completed" | "rejected">("all");
  const [activeRefund, setActiveRefund] = useState<{
    refund: ShopRefund;
    nextStatus: "completed" | "rejected";
  } | null>(null);
  const [gatewayRef, setGatewayRef] = useState("");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const shopMap = useMemo(() => new Map(shops.map((s) => [s.id, s.name])), [shops]);

  const filteredRefunds = useMemo(() => {
    return refunds.filter((r) => {
      if (statusFilter !== "all" && r.status !== statusFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        const shopName = shopMap.get(r.shopId)?.toLowerCase() || "";
        return (
          (r.customerName && r.customerName.toLowerCase().includes(q)) ||
          (r.customerPhone && r.customerPhone.includes(q)) ||
          r.reason.toLowerCase().includes(q) ||
          shopName.includes(q) ||
          (r.transactionRef && r.transactionRef.toLowerCase().includes(q))
        );
      }
      return true;
    });
  }, [refunds, statusFilter, search, shopMap]);

  const totalRefunded = useMemo(() => {
    return refunds
      .filter((r) => r.status === "completed")
      .reduce((sum, r) => sum + r.amount, 0);
  }, [refunds]);

  const pendingRefundAmount = useMemo(() => {
    return refunds
      .filter((r) => r.status === "pending" || r.status === "processing")
      .reduce((sum, r) => sum + r.amount, 0);
  }, [refunds]);

  const handleRefundSubmit = async () => {
    if (!activeRefund) return;
    setSubmitting(true);
    const ok = await processRefund(
      activeRefund.refund.id,
      activeRefund.nextStatus,
      gatewayRef.trim() || undefined,
      notes.trim() || undefined
    );
    setSubmitting(false);

    if (ok) {
      setActiveRefund(null);
      setGatewayRef("");
      setNotes("");
      alert(`Refund marked as ${activeRefund.nextStatus} successfully!`);
    } else {
      alert("Failed to process refund. Check admin credentials.");
    }
  };

  const exportRefundsCsv = () => {
    const rows = [
      ["Refund ID", "Kitchen", "Customer", "Phone", "Amount", "Reason", "Status", "Gateway Ref", "Date"],
      ...refunds.map((r) => [
        r.id,
        shopMap.get(r.shopId) || "Kitchen",
        r.customerName || "Customer",
        r.customerPhone || "—",
        r.amount,
        r.reason,
        r.status,
        r.transactionRef || "—",
        new Date(r.createdAt).toISOString(),
      ]),
    ];
    const csvContent = "\uFEFF" + rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `healthyhub-refunds-log-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="admin-view">
      <div className="admin-pagehead">
        <div>
          <h1>Refunds &amp; Disputes Management</h1>
          <p>Supervise customer cancellations, approve gateway refunds, and audit settlement deductions.</p>
        </div>
        <div className="admin-pagehead__actions">
          <button type="button" className="hh-btn hh-btn--ghost hh-btn--sm" onClick={exportRefundsCsv}>
            <Icon name="download" size={15} /> Export Refunds CSV
          </button>
        </div>
      </div>

      {/* KPI Counters */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "12px", marginBottom: "20px" }}>
        <div style={{ padding: "14px 18px", background: "#ffffff", borderRadius: "10px", border: "1px solid #e2e8f0" }}>
          <small style={{ color: "#d97706", fontWeight: 600 }}>Pending Refund Queue</small>
          <strong style={{ display: "block", fontSize: "20px", color: "#b45309", marginTop: "2px" }}>
            {formatINR(pendingRefundAmount)}
          </strong>
          <span style={{ fontSize: "11px", color: "#64748b" }}>
            {refunds.filter((r) => r.status === "pending" || r.status === "processing").length} claims awaiting gateway transfer
          </span>
        </div>

        <div style={{ padding: "14px 18px", background: "#ffffff", borderRadius: "10px", border: "1px solid #e2e8f0" }}>
          <small style={{ color: "#059669", fontWeight: 600 }}>Total Completed Refunds</small>
          <strong style={{ display: "block", fontSize: "20px", color: "#065f46", marginTop: "2px" }}>
            {formatINR(totalRefunded)}
          </strong>
          <span style={{ fontSize: "11px", color: "#64748b" }}>
            {refunds.filter((r) => r.status === "completed").length} claims processed
          </span>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", marginBottom: "20px" }}>
        <div className="shopx-search" style={{ flex: 1, minWidth: "240px" }}>
          <Icon name="search" size={16} />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search refund claim by customer, phone, kitchen, ref..."
            aria-label="Search refunds"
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
          style={{ padding: "8px 12px", borderRadius: "8px", border: "1px solid #cbd5e1", fontSize: "13px" }}
        >
          <option value="all">All Refund Statuses</option>
          <option value="pending">Pending</option>
          <option value="completed">Completed</option>
          <option value="rejected">Rejected</option>
        </select>
      </div>

      {/* Refunds Table */}
      <div className="shopx-card" style={{ padding: 0 }}>
        {filteredRefunds.length === 0 ? (
          <div style={{ padding: "48px 24px", textAlign: "center", color: "#64748b" }}>
            <p>No refund claims match your filter criteria.</p>
          </div>
        ) : (
          <div className="shopx-table-wrap">
            <table className="shopx-table">
              <thead>
                <tr>
                  <th>Customer</th>
                  <th>Kitchen Partner</th>
                  <th>Refund Amount</th>
                  <th>Reason / Dispute</th>
                  <th>Claim Date</th>
                  <th>Gateway Ref</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {filteredRefunds.map((r) => (
                  <tr key={r.id}>
                    <td>
                      <strong>{r.customerName || "Customer"}</strong>
                      <small style={{ display: "block", color: "#64748b" }}>{r.customerPhone || "—"}</small>
                    </td>
                    <td>{shopMap.get(r.shopId) || "Kitchen"}</td>
                    <td>
                      <strong style={{ fontSize: "15px", color: "#b91c1c" }}>{formatINR(r.amount)}</strong>
                    </td>
                    <td>
                      <span style={{ fontSize: "13px" }}>{r.reason}</span>
                    </td>
                    <td>
                      <small style={{ color: "#64748b" }}>
                        {new Date(r.createdAt).toLocaleDateString("en-IN", {
                          day: "numeric",
                          month: "short",
                        })}
                      </small>
                    </td>
                    <td>
                      {r.transactionRef ? (
                        <code>{r.transactionRef}</code>
                      ) : (
                        <span style={{ color: "#94a3b8", fontSize: "12px" }}>—</span>
                      )}
                    </td>
                    <td>
                      <span
                        className={`hh-badge ${
                          r.status === "completed"
                            ? "hh-badge--success"
                            : r.status === "pending"
                              ? "hh-badge--warning"
                              : "hh-badge--danger"
                        }`}
                      >
                        {r.status.toUpperCase()}
                      </span>
                    </td>
                    <td>
                      {r.status !== "completed" && (
                        <div style={{ display: "flex", gap: "6px" }}>
                          <button
                            type="button"
                            className="hh-btn hh-btn--xs hh-btn--primary"
                            onClick={() => {
                              setActiveRefund({ refund: r, nextStatus: "completed" });
                              setGatewayRef("");
                              setNotes("");
                            }}
                          >
                            Mark Refunded
                          </button>
                          <button
                            type="button"
                            className="hh-btn hh-btn--xs hh-btn--danger"
                            onClick={() => {
                              setActiveRefund({ refund: r, nextStatus: "rejected" });
                              setGatewayRef("");
                              setNotes("");
                            }}
                          >
                            Reject
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Refund Process Modal */}
      {activeRefund && (
        <div className="admin-modal-layer">
          <div className="admin-modal-box">
            <div className="admin-modal-head">
              <h3>
                {activeRefund.nextStatus === "completed" ? "Confirm Customer Refund" : "Reject Refund Claim"}
              </h3>
              <button
                type="button"
                className="hh-icon-btn"
                onClick={() => setActiveRefund(null)}
              >
                <Icon name="close" size={16} />
              </button>
            </div>
            <div className="admin-modal-body">
              <div style={{ padding: "12px", background: "#f8fafc", borderRadius: "8px", border: "1px solid #e2e8f0", marginBottom: "16px" }}>
                <div>Amount: <strong style={{ color: "#b91c1c", fontSize: "16px" }}>{formatINR(activeRefund.refund.amount)}</strong></div>
                <div>Customer: <strong>{activeRefund.refund.customerName}</strong> ({activeRefund.refund.customerPhone})</div>
                <div>Reason: <span>{activeRefund.refund.reason}</span></div>
              </div>

              {activeRefund.nextStatus === "completed" && (
                <div style={{ marginBottom: "16px" }}>
                  <label style={{ display: "block", marginBottom: "6px", fontSize: "13px", fontWeight: 600 }}>
                    Payment Gateway Refund Reference / RRN:
                  </label>
                  <input
                    type="text"
                    value={gatewayRef}
                    onChange={(e) => setGatewayRef(e.target.value)}
                    placeholder="e.g. RFND_12345678 or Bank RRN"
                    style={{ width: "100%", padding: "8px 12px", borderRadius: "8px", border: "1px solid #cbd5e1" }}
                  />
                </div>
              )}

              <div>
                <label style={{ display: "block", marginBottom: "6px", fontSize: "13px", fontWeight: 600 }}>
                  Administrative Note:
                </label>
                <textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  rows={3}
                  placeholder="Optional audit justification or policy note..."
                  style={{ width: "100%", padding: "8px 12px", borderRadius: "8px", border: "1px solid #cbd5e1", fontFamily: "inherit" }}
                />
              </div>
            </div>
            <div className="admin-modal-foot">
              <button
                type="button"
                className="hh-btn hh-btn--ghost"
                onClick={() => setActiveRefund(null)}
                disabled={submitting}
              >
                Cancel
              </button>
              <button
                type="button"
                className={`hh-btn ${activeRefund.nextStatus === "completed" ? "hh-btn--primary" : "hh-btn--danger"}`}
                onClick={() => void handleRefundSubmit()}
                disabled={submitting}
              >
                {submitting ? "Processing…" : "Confirm Decision"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
