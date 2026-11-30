import { useEffect, useState, useCallback, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { shopSupabase as supabase } from "../../../lib/supabase";
import { messageFromError } from "../../../lib/portalAuth";
import { useToast } from "../../../context/ToastContext";
import { formatINR } from "../../../lib/format";
import { downloadCsv } from "../../../lib/shopowner";
import type { PortalShop, PortalOrder, PortalShopPayoutAccount } from "../../../types/portal";
import type { ShopSettlement } from "../../../types/database";
import { Icon } from "./ui";

interface Props {
  shop: PortalShop;
  orders: PortalOrder[];
  payoutAccount: PortalShopPayoutAccount | null;
}

export function SettlementsView({ shop, orders, payoutAccount }: Props) {
  const { notify } = useToast();
  const navigate = useNavigate();
  const [settlements, setSettlements] = useState<ShopSettlement[]>([]);
  const [loading, setLoading] = useState(true);

  const loadSettlements = useCallback(async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from("shop_settlements")
        .select("*")
        .eq("shop_id", shop.id)
        .order("created_at", { ascending: false });

      if (error) throw error;
      if (data) {
        setSettlements(
          data.map((row) => ({
            id: row.id,
            shopId: row.shop_id,
            settlementNumber: row.settlement_number,
            periodStart: row.period_start,
            periodEnd: row.period_end,
            grossSales: Number(row.gross_sales || 0),
            discounts: Number(row.discounts || 0),
            refunds: Number(row.refunds || 0),
            commission: Number(row.commission || 0),
            taxes: Number(row.taxes || 0),
            netPayable: Number(row.net_payable || 0),
            status: row.status as ShopSettlement["status"],
            payoutAccountId: row.payout_account_id,
            utrReference: row.utr_reference,
            settledAt: row.settled_at,
            createdAt: row.created_at,
          }))
        );
      }
    } catch (err: unknown) {
      notify(messageFromError(err, "Failed to load settlement statements."), "warning");
    } finally {
      setLoading(false);
    }
  }, [shop.id, notify]);

  useEffect(() => {
    void loadSettlements();
  }, [loadSettlements]);

  // Financial aggregates from completed orders
  const completedOrders = useMemo(
    () => orders.filter((o) => o.orderStatus === "completed"),
    [orders]
  );

  const totalGross = useMemo(
    () => completedOrders.reduce((sum, o) => sum + (o.grossAmount || o.totalAmount), 0),
    [completedOrders]
  );
  const totalCommission = useMemo(
    () => completedOrders.reduce((sum, o) => sum + (o.commissionAmount || 0), 0),
    [completedOrders]
  );
  const totalNet = useMemo(
    () => completedOrders.reduce((sum, o) => sum + (o.netAmount || o.totalAmount - (o.commissionAmount || 0)), 0),
    [completedOrders]
  );

  const settledTotal = useMemo(
    () => settlements.filter((s) => s.status === "settled").reduce((sum, s) => sum + s.netPayable, 0),
    [settlements]
  );

  const pendingSettlement = Math.max(0, totalNet - settledTotal);

  const exportStatementsCsv = () => {
    if (settlements.length === 0) {
      notify("No settlement records to export.", "info");
      return;
    }
    const headers = [
      "Settlement #",
      "Period Start",
      "Period End",
      "Gross Sales (INR)",
      "Discounts (INR)",
      "Refunds (INR)",
      "Commission (INR)",
      "Net Payable (INR)",
      "Status",
      "UTR / Reference",
      "Settled Date",
    ];
    const rows = settlements.map((s) => [
      s.settlementNumber,
      s.periodStart.slice(0, 10),
      s.periodEnd.slice(0, 10),
      s.grossSales,
      s.discounts,
      s.refunds,
      s.commission,
      s.netPayable,
      s.status,
      s.utrReference || "N/A",
      s.settledAt ? s.settledAt.slice(0, 10) : "Pending",
    ]);

    downloadCsv(`settlements-${shop.slug}-${new Date().toISOString().slice(0, 10)}.csv`, [
      headers,
      ...rows,
    ]);
    notify("Settlement statement exported.", "success");
  };

  return (
    <div className="shopx-settlements">
      {/* Payout Account summary banner */}
      <div
        style={{
          background: "#f8fafc",
          border: "1px solid #e2e8f0",
          borderRadius: "12px",
          padding: "1.25rem 1.5rem",
          marginBottom: "1.5rem",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: "1rem",
        }}
      >
        <div>
          <span style={{ fontSize: "0.8rem", textTransform: "uppercase", letterSpacing: "0.05em", color: "#64748b", fontWeight: 600 }}>
            Active Settlement Account
          </span>
          {payoutAccount ? (
            <div style={{ marginTop: "0.25rem" }}>
              <strong style={{ fontSize: "1.05rem", color: "#0f172a" }}>
                {payoutAccount.bankName || "Bank Account"} · {payoutAccount.accountHolderName || shop.name}
              </strong>
              <p style={{ margin: "0.15rem 0 0", color: "#475569", fontSize: "0.85rem" }}>
                {payoutAccount.accountNumber ? `A/C: •••• ${payoutAccount.accountNumber.slice(-4)}` : ""}
                {payoutAccount.ifscCode ? ` · IFSC: ${payoutAccount.ifscCode}` : ""}
                {payoutAccount.upiId ? ` · UPI: ${payoutAccount.upiId}` : ""}
              </p>
            </div>
          ) : (
            <div style={{ marginTop: "0.25rem" }}>
              <strong style={{ color: "#d97706" }}>⚠️ Bank / UPI account not linked</strong>
              <p style={{ margin: "0.15rem 0 0", color: "#64748b", fontSize: "0.85rem" }}>
                Configure your verified bank account in Settings to receive automatic weekly payouts.
              </p>
              <button
                type="button"
                className="shopx-btn shopx-btn--primary"
                style={{ marginTop: "0.6rem", padding: "6px 14px", fontSize: "0.85rem" }}
                onClick={() => navigate("/shop-owner/settings?tab=bank")}
              >
                Configure Bank / UPI Account &rarr;
              </button>
            </div>
          )}
        </div>
        <div style={{ textAlign: "right" }}>
          <span className="shopx-pill shopx-pill--green">
            Schedule: {payoutAccount ? "Weekly (Every Monday)" : "Standard"}
          </span>
        </div>
      </div>

      <div className="shopx-kpis" style={{ marginBottom: "1.5rem" }}>
        <article className="shopx-kpi shopx-kpi--green">
          <span className="shopx-kpi__icon"><Icon name="wallet" size={21} /></span>
          <div>
            <span>Total Gross Sales</span>
            <strong>{formatINR(totalGross)}</strong>
            <small>{completedOrders.length} completed orders</small>
          </div>
        </article>
        <article className="shopx-kpi shopx-kpi--amber">
          <span className="shopx-kpi__icon"><Icon name="clock" size={21} /></span>
          <div>
            <span>Pending Payout</span>
            <strong>{formatINR(pendingSettlement)}</strong>
            <small>Next cycle settlement</small>
          </div>
        </article>
        <article className="shopx-kpi shopx-kpi--violet">
          <span className="shopx-kpi__icon"><Icon name="check" size={21} /></span>
          <div>
            <span>Settled Payouts</span>
            <strong>{formatINR(settledTotal)}</strong>
            <small>Audited and transferred</small>
          </div>
        </article>
        <article className="shopx-kpi shopx-kpi--blue">
          <span className="shopx-kpi__icon"><Icon name="analytics" size={21} /></span>
          <div>
            <span>Platform Commission</span>
            <strong>{formatINR(totalCommission)}</strong>
            <small>{shop.commissionRate || 10}% contractual rate</small>
          </div>
        </article>
      </div>

      <div className="shopx-card">
        <div className="shopx-card__head" style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div>
            <h2>Settlement Statements &amp; Audit Trail</h2>
            <p>Official bank transfer records with verified UTR numbers. Confirmed records are permanently locked.</p>
          </div>
          <button type="button" className="so-btn so-btn--ghost" onClick={exportStatementsCsv}>
            <Icon name="document" size={15} /> Export Statement CSV
          </button>
        </div>

        {loading ? (
          <p className="shopx-tablefoot">Loading settlements…</p>
        ) : settlements.length === 0 ? (
          <div className="shopx-empty">
            <span><Icon name="wallet" size={24} /></span>
            <div>
              <strong>No settlement cycles finalized yet</strong>
              <p>Your current accumulated earnings of {formatINR(pendingSettlement)} will appear in the next automated settlement run.</p>
            </div>
          </div>
        ) : (
          <div className="shopx-table-wrap">
            <table className="shopx-table">
              <thead>
                <tr>
                  <th>Settlement #</th>
                  <th>Billing Cycle</th>
                  <th>Gross Sales</th>
                  <th>Commission</th>
                  <th>Net Paid</th>
                  <th>UTR / Bank Ref</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {settlements.map((s) => (
                  <tr key={s.id}>
                    <td><strong>#{s.settlementNumber}</strong></td>
                    <td>
                      {new Date(s.periodStart).toLocaleDateString("en-IN", { day: "numeric", month: "short" })} –{" "}
                      {new Date(s.periodEnd).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}
                    </td>
                    <td>{formatINR(s.grossSales)}</td>
                    <td style={{ color: "#b91c1c" }}>−{formatINR(s.commission)}</td>
                    <td><strong className="is-money">{formatINR(s.netPayable)}</strong></td>
                    <td>
                      {s.utrReference ? (
                        <code>{s.utrReference}</code>
                      ) : (
                        <small style={{ color: "#d97706" }}>Processing transfer</small>
                      )}
                    </td>
                    <td>
                      <span
                        className={`shopx-pill ${
                          s.status === "settled"
                            ? "shopx-pill--green"
                            : s.status === "processing"
                            ? "shopx-pill--blue"
                            : s.status === "held"
                            ? "shopx-pill--red"
                            : "shopx-pill--amber"
                        }`}
                      >
                        {s.status === "settled" ? "Transferred" : s.status}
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
  );
}
