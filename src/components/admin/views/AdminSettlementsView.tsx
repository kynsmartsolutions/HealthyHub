import { useMemo, useState } from "react";
import { formatINR } from "../../../lib/format";
import { Icon } from "../../../pages/portal/shop/ui";
import type { AdminDataState } from "../../../hooks/useAdminData";
import type { ShopSettlement } from "../../../types/portal";

export function AdminSettlementsView({ data }: { data: AdminDataState }) {
  const { settlements, shops, payoutAccounts, generateSettlement, markSettlementPaid } = data;

  const [search, setSearch] = useState("");
  const [shopFilter, setShopFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState<"all" | "pending" | "processing" | "settled" | "held">("all");

  // Cycle Generation Modal State
  const [generateModalOpen, setGenerateModalOpen] = useState(false);
  const [targetShopId, setTargetShopId] = useState("");
  const [cycleStartDate, setCycleStartDate] = useState(
    new Date(Date.now() - 7 * 86400000).toISOString().slice(0, 10)
  );
  const [cycleEndDate, setCycleEndDate] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [generating, setGenerating] = useState(false);

  // Pay Settlement Modal State
  const [payingSettlement, setPayingSettlement] = useState<ShopSettlement | null>(null);
  const [payoutRefInput, setPayoutRefInput] = useState("");
  const [paying, setPaying] = useState(false);

  const shopMap = useMemo(() => new Map(shops.map((s) => [s.id, s])), [shops]);

  const payoutMap = useMemo(() => {
    const map = new Map<string, (typeof payoutAccounts)[0]>();
    payoutAccounts.forEach((p) => {
      map.set(p.shopId, p);
    });
    return map;
  }, [payoutAccounts]);

  const filteredSettlements = useMemo(() => {
    return settlements.filter((s) => {
      if (shopFilter !== "all" && s.shopId !== shopFilter) return false;
      if (statusFilter !== "all" && s.status !== statusFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        const shopName = shopMap.get(s.shopId)?.name || "";
        return (
          s.settlementNumber.toLowerCase().includes(q) ||
          shopName.toLowerCase().includes(q) ||
          (s.utrReference && s.utrReference.toLowerCase().includes(q))
        );
      }
      return true;
    });
  }, [settlements, shopFilter, statusFilter, search, shopMap]);

  const handleGenerateSubmit = async () => {
    if (!targetShopId) {
      alert("Please select a kitchen partner.");
      return;
    }
    setGenerating(true);
    const ok = await generateSettlement(
      targetShopId,
      new Date(cycleStartDate + "T00:00:00Z").toISOString(),
      new Date(cycleEndDate + "T23:59:59Z").toISOString()
    );
    setGenerating(false);

    if (ok) {
      setGenerateModalOpen(false);
      alert("Settlement cycle generated successfully!");
    } else {
      alert("Failed to generate settlement cycle. Please check if completed orders exist in this date range.");
    }
  };

  const handleMarkPaidSubmit = async () => {
    if (!payingSettlement) return;
    if (!payoutRefInput.trim()) {
      alert("Please enter a bank UTR or gateway transaction reference.");
      return;
    }

    setPaying(true);
    const ok = await markSettlementPaid(payingSettlement.id, payoutRefInput.trim());
    setPaying(false);

    if (ok) {
      setPayingSettlement(null);
      setPayoutRefInput("");
      alert("Settlement marked as settled & partner notified!");
    } else {
      alert("Failed to record settlement payment.");
    }
  };

  const exportPayoutBatchCsv = () => {
    const pendingList = settlements.filter((s) => s.status === "pending" || s.status === "processing");
    const rows = [
      [
        "Settlement Number",
        "Shop Name",
        "Beneficiary Name",
        "Bank Name",
        "Account Number",
        "IFSC Code",
        "UPI ID",
        "Gross Sales",
        "Commission",
        "Taxes (GST)",
        "Net Payout Amount",
      ],
      ...pendingList.map((s) => {
        const shop = shopMap.get(s.shopId);
        const payout = payoutMap.get(s.shopId);
        return [
          s.settlementNumber,
          shop?.name || "Kitchen",
          payout?.accountHolderName || shop?.ownerName || "Partner",
          payout?.bankName || "Bank",
          payout?.accountNumber || "—",
          payout?.ifscCode || "—",
          payout?.upiId || "—",
          s.grossSales,
          s.commission,
          s.taxes,
          s.netPayable,
        ];
      }),
    ];

    const csvContent = "\uFEFF" + rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `healthyhub-payout-batch-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="admin-view">
      <div className="admin-pagehead">
        <div>
          <h1>Kitchen Settlements &amp; Payouts Engine</h1>
          <p>Disburse weekly net sales, review platform commission deductions, and track UTR references.</p>
        </div>
        <div className="admin-pagehead__actions">
          <button
            type="button"
            className="hh-btn hh-btn--ghost hh-btn--sm"
            onClick={exportPayoutBatchCsv}
          >
            <Icon name="download" size={15} /> Export Payout Batch CSV
          </button>
          <button
            type="button"
            className="hh-btn hh-btn--primary hh-btn--sm"
            onClick={() => setGenerateModalOpen(true)}
          >
            <Icon name="wallet" size={15} /> Generate Settlement Cycle
          </button>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", marginBottom: "20px" }}>
        <div className="shopx-search" style={{ flex: 1, minWidth: "240px" }}>
          <Icon name="search" size={16} />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search settlement #, kitchen, UTR..."
            aria-label="Search settlements"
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
          <option value="all">All Kitchen Partners ({shops.length})</option>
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
          <option value="all">All Settlement Statuses</option>
          <option value="pending">Pending Approval</option>
          <option value="settled">Settled &amp; Paid</option>
          <option value="held">Held On Hold</option>
        </select>
      </div>

      {/* Table */}
      <div className="shopx-card" style={{ padding: 0 }}>
        {filteredSettlements.length === 0 ? (
          <div style={{ padding: "48px 24px", textAlign: "center", color: "#64748b" }}>
            <p>No settlement records match your filters.</p>
          </div>
        ) : (
          <div className="shopx-table-wrap">
            <table className="shopx-table">
              <thead>
                <tr>
                  <th>Settlement #</th>
                  <th>Kitchen Partner</th>
                  <th>Gross Sales</th>
                  <th>Commission</th>
                  <th>Refunds</th>
                  <th>Net Payable</th>
                  <th>Linked Bank / UPI</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {filteredSettlements.map((s) => {
                  const shop = shopMap.get(s.shopId);
                  const payout = payoutMap.get(s.shopId);

                  return (
                    <tr key={s.id}>
                      <td>
                        <strong>{s.settlementNumber}</strong>
                        <small style={{ display: "block", color: "#94a3b8" }}>
                          {new Date(s.periodStart).toLocaleDateString("en-IN", { day: "numeric", month: "short" })} –{" "}
                          {new Date(s.periodEnd).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}
                        </small>
                      </td>
                      <td>
                        <strong>{shop?.name || "Kitchen"}</strong>
                        <small style={{ display: "block", color: "#64748b" }}>{shop?.locality}</small>
                      </td>
                      <td>{formatINR(s.grossSales)}</td>
                      <td>
                        <small style={{ color: "#b91c1c" }}>-{formatINR(s.commission)}</small>
                      </td>
                      <td>
                        <small style={{ color: "#b91c1c" }}>-{formatINR(s.refunds)}</small>
                      </td>
                      <td>
                        <strong style={{ fontSize: "15px", color: "#065f46" }}>
                          {formatINR(s.netPayable)}
                        </strong>
                      </td>
                      <td>
                        {payout ? (
                          <div>
                            <span style={{ fontSize: "12px", fontWeight: 600 }}>{payout.bankName}</span>
                            <small style={{ display: "block", color: "#64748b" }}>
                              {payout.accountNumber} · {payout.ifscCode}
                            </small>
                          </div>
                        ) : (
                          <span style={{ color: "#d97706", fontSize: "12px" }}>⚠️ Account Missing</span>
                        )}
                      </td>
                      <td>
                        <span
                          className={`hh-badge ${
                            s.status === "settled"
                              ? "hh-badge--success"
                              : s.status === "pending"
                                ? "hh-badge--warning"
                                : "hh-badge--danger"
                          }`}
                        >
                          {s.status.toUpperCase()}
                        </span>
                        {s.utrReference && (
                          <small style={{ display: "block", color: "#64748b", marginTop: "2px" }}>
                            Ref: {s.utrReference}
                          </small>
                        )}
                      </td>
                      <td>
                        {s.status !== "settled" ? (
                          <button
                            type="button"
                            className="hh-btn hh-btn--xs hh-btn--primary"
                            onClick={() => {
                              setPayingSettlement(s);
                              setPayoutRefInput("");
                            }}
                          >
                            Mark Paid
                          </button>
                        ) : (
                          <small style={{ color: "#059669", fontWeight: 600 }}>Settled</small>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Generate Settlement Cycle Modal */}
      {generateModalOpen && (
        <div className="admin-modal-layer">
          <div className="admin-modal-box">
            <div className="admin-modal-head">
              <h3>Generate Settlement Cycle</h3>
              <button
                type="button"
                className="hh-icon-btn"
                onClick={() => setGenerateModalOpen(false)}
              >
                <Icon name="close" size={16} />
              </button>
            </div>
            <div className="admin-modal-body">
              <label style={{ display: "block", marginBottom: "6px", fontSize: "13px", fontWeight: 600 }}>
                Select Kitchen Partner:
              </label>
              <select
                value={targetShopId}
                onChange={(e) => setTargetShopId(e.target.value)}
                style={{ width: "100%", padding: "10px", borderRadius: "8px", border: "1px solid #cbd5e1", marginBottom: "16px" }}
              >
                <option value="">-- Choose Partner --</option>
                {shops.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.locality})
                  </option>
                ))}
              </select>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px", marginBottom: "16px" }}>
                <div>
                  <label style={{ display: "block", marginBottom: "6px", fontSize: "13px", fontWeight: 600 }}>
                    Period Start Date:
                  </label>
                  <input
                    type="date"
                    value={cycleStartDate}
                    onChange={(e) => setCycleStartDate(e.target.value)}
                    style={{ width: "100%", padding: "8px", borderRadius: "8px", border: "1px solid #cbd5e1" }}
                  />
                </div>
                <div>
                  <label style={{ display: "block", marginBottom: "6px", fontSize: "13px", fontWeight: 600 }}>
                    Period End Date:
                  </label>
                  <input
                    type="date"
                    value={cycleEndDate}
                    onChange={(e) => setCycleEndDate(e.target.value)}
                    style={{ width: "100%", padding: "8px", borderRadius: "8px", border: "1px solid #cbd5e1" }}
                  />
                </div>
              </div>

              <p style={{ margin: 0, fontSize: "12px", color: "#64748b" }}>
                The atomic cycle calculator will aggregate completed orders, subtract platform commission and completed customer refunds, and prepare a pending disbursement row.
              </p>
            </div>
            <div className="admin-modal-foot">
              <button
                type="button"
                className="hh-btn hh-btn--ghost"
                onClick={() => setGenerateModalOpen(false)}
                disabled={generating}
              >
                Cancel
              </button>
              <button
                type="button"
                className="hh-btn hh-btn--primary"
                onClick={() => void handleGenerateSubmit()}
                disabled={generating}
              >
                {generating ? "Calculating…" : "Generate Cycle"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Mark Settlement Paid Modal */}
      {payingSettlement && (
        <div className="admin-modal-layer">
          <div className="admin-modal-box">
            <div className="admin-modal-head">
              <h3>Record Bank Disbursement</h3>
              <button
                type="button"
                className="hh-icon-btn"
                onClick={() => setPayingSettlement(null)}
              >
                <Icon name="close" size={16} />
              </button>
            </div>
            <div className="admin-modal-body">
              <div style={{ padding: "12px", background: "#f8fafc", borderRadius: "8px", marginBottom: "16px", border: "1px solid #e2e8f0" }}>
                <div>Settlement: <strong>{payingSettlement.settlementNumber}</strong></div>
                <div>Net Payable: <strong style={{ color: "#065f46", fontSize: "16px" }}>{formatINR(payingSettlement.netPayable)}</strong></div>
                <div>Kitchen: <strong>{shopMap.get(payingSettlement.shopId)?.name || "Partner"}</strong></div>
              </div>

              <label style={{ display: "block", marginBottom: "6px", fontSize: "13px", fontWeight: 600 }}>
                Bank UTR / Transaction Reference Number:
              </label>
              <input
                type="text"
                value={payoutRefInput}
                onChange={(e) => setPayoutRefInput(e.target.value)}
                placeholder="e.g. UTR123456789012 or UPI Ref"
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
                onClick={() => setPayingSettlement(null)}
                disabled={paying}
              >
                Cancel
              </button>
              <button
                type="button"
                className="hh-btn hh-btn--primary"
                onClick={() => void handleMarkPaidSubmit()}
                disabled={paying}
              >
                {paying ? "Recording…" : "Confirm Settlement Disbursed"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
