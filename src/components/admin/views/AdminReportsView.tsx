import { useMemo, useState } from "react";
import { formatINR } from "../../../lib/format";
import { ORDER_STATUS_LABELS } from "../../../lib/shopowner";
import { Icon, KpiCard } from "../../../pages/portal/shop/ui";
import type { AdminDataState } from "../../../hooks/useAdminData";

export function AdminReportsView({ data }: { data: AdminDataState }) {
  const { orders, shops, settings } = data;

  const [range, setRange] = useState<"7d" | "30d" | "all">("30d");

  const shopMap = useMemo(() => new Map(shops.map((s) => [s.id, s.name])), [shops]);

  const filteredOrders = useMemo(() => {
    if (range === "all") return orders;
    const days = range === "7d" ? 7 : 30;
    const start = Date.now() - days * 86400000;
    return orders.filter((o) => new Date(o.createdAt).getTime() >= start);
  }, [orders, range]);

  const completed = useMemo(
    () => filteredOrders.filter((o) => o.orderStatus === "completed"),
    [filteredOrders]
  );
  const gross = useMemo(() => completed.reduce((sum, o) => sum + o.totalAmount, 0), [completed]);
  const commission = useMemo(() => completed.reduce((sum, o) => sum + o.commissionAmount, 0), [completed]);
  const netPartnerPayout = useMemo(() => completed.reduce((sum, o) => sum + o.netAmount, 0), [completed]);
  const taxableSales = Math.round((gross * 100) / 105);
  const gstComponent = gross - taxableSales;

  // Downloads
  const downloadOrderCsv = () => {
    const rows = [
      ["Order #", "Placed At", "Kitchen", "Customer", "Phone", "Status", "Gross", "Commission", "Net Partner"],
      ...filteredOrders.map((o) => [
        o.orderNumber,
        new Date(o.createdAt).toISOString(),
        o.shopName || shopMap.get(o.shopId) || "Kitchen",
        o.customerName,
        o.customerPhone,
        ORDER_STATUS_LABELS[o.orderStatus],
        o.totalAmount,
        o.commissionAmount,
        o.netAmount,
      ]),
    ];
    downloadCsv(`healthyhub-orders-report-${range}.csv`, rows);
  };

  const downloadShopRevenueCsv = () => {
    const map = new Map<string, { name: string; orders: number; gross: number; commission: number; net: number }>();
    completed.forEach((o) => {
      const name = o.shopName || shopMap.get(o.shopId) || "Kitchen";
      const entry = map.get(o.shopId) || { name, orders: 0, gross: 0, commission: 0, net: 0 };
      entry.orders += 1;
      entry.gross += o.totalAmount;
      entry.commission += o.commissionAmount;
      entry.net += o.netAmount;
      map.set(o.shopId, entry);
    });

    const rows = [
      ["Kitchen ID", "Kitchen Name", "Completed Orders", "Gross GMV", "Commission Retained", "Net Disbursed"],
      ...Array.from(map.entries()).map(([id, s]) => [id, s.name, s.orders, s.gross, s.commission, s.net]),
    ];
    downloadCsv(`healthyhub-kitchen-revenue-${range}.csv`, rows);
  };

  const downloadCommissionLedgerCsv = () => {
    const rows = [
      ["Order #", "Date", "Kitchen", "Gross Sale", "Default Rate %", "Commission Earned", "Tax (GST 5%)"],
      ...completed.map((o) => [
        o.orderNumber,
        new Date(o.createdAt).toISOString().slice(0, 10),
        o.shopName || shopMap.get(o.shopId) || "Kitchen",
        o.totalAmount,
        settings.defaultCommissionPercent,
        o.commissionAmount,
        Math.round((o.totalAmount * 5) / 105),
      ]),
    ];
    downloadCsv(`healthyhub-commission-ledger-${range}.csv`, rows);
  };

  const downloadCsv = (filename: string, rows: (string | number)[][]) => {
    const csv = "\uFEFF" + rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    link.click();
    URL.revokeObjectURL(url);
  };

  const printStatement = () => {
    const win = window.open("", "_blank", "width=850,height=900");
    if (!win) return;

    win.document.write(`
      <!doctype html>
      <html>
      <head>
        <title>HealthyHub Platform Financial Statement</title>
        <style>
          body { font-family: Segoe UI, sans-serif; padding: 36px; color: #0f172a; margin: 0; }
          .header { display: flex; justify-content: space-between; border-bottom: 2px solid #059669; padding-bottom: 16px; }
          table { width: 100%; border-collapse: collapse; margin-top: 20px; }
          th, td { padding: 10px 12px; border-bottom: 1px solid #e2e8f0; font-size: 13px; text-align: left; }
          th { background: #f8fafc; font-size: 11px; text-transform: uppercase; color: #64748b; }
          .right { text-align: right; }
          .total { font-weight: 700; background: #f1f5f9; }
        </style>
      </head>
      <body>
        <div class="header">
          <div>
            <h1 style="margin:0 0 4px; font-size:22px;">HealthyHub Technologies</h1>
            <p style="margin:0; color:#64748b; font-size:13px;">Platform Accounting &amp; GST Tax Summary</p>
          </div>
          <div class="right">
            <h2 style="margin:0; font-size:16px;">PERIOD: ${range === "7d" ? "LAST 7 DAYS" : range === "30d" ? "LAST 30 DAYS" : "ALL TIME"}</h2>
            <p style="margin:4px 0 0; color:#64748b; font-size:12px;">Generated ${new Date().toLocaleDateString("en-IN")}</p>
          </div>
        </div>

        <table>
          <thead>
            <tr><th>Metric / Line Item</th><th class="right">Amount (INR)</th></tr>
          </thead>
          <tbody>
            <tr><td>Total Completed Orders</td><td class="right">${completed.length}</td></tr>
            <tr><td>Gross Merchandise Value (GMV)</td><td class="right">${formatINR(gross)}</td></tr>
            <tr><td>Taxable Base (Net of 5% GST)</td><td class="right">${formatINR(taxableSales)}</td></tr>
            <tr><td>Estimated GST Component (5%)</td><td class="right">${formatINR(gstComponent)}</td></tr>
            <tr><td>Net Partner Payout Accrual</td><td class="right">${formatINR(netPartnerPayout)}</td></tr>
            <tr class="total"><td>Platform Retained Commission</td><td class="right"><strong>${formatINR(commission)}</strong></td></tr>
          </tbody>
        </table>
        <p style="margin-top:24px; font-size:12px; color:#94a3b8; border-top:1px dashed #cbd5e1; padding-top:12px;">Computer generated official financial statement. HealthyHub Operations.</p>
      </body>
      </html>
    `);
    win.document.close();
    win.focus();
    win.print();
  };

  return (
    <div className="admin-view">
      <div className="admin-pagehead">
        <div>
          <h1>Financial Reports &amp; Tax Statements</h1>
          <p>Exportable accounting ledgers, platform commission audits, and GST breakdowns.</p>
        </div>
        <div className="admin-pagehead__actions">
          <div className="shopx-segmented">
            {(["7d", "30d", "all"] as const).map((r) => (
              <button
                key={r}
                type="button"
                className={range === r ? "is-active" : ""}
                onClick={() => setRange(r)}
              >
                {r === "7d" ? "Last 7 Days" : r === "30d" ? "Last 30 Days" : "All Time"}
              </button>
            ))}
          </div>
          <button type="button" className="hh-btn hh-btn--primary hh-btn--sm" onClick={printStatement}>
            <Icon name="document" size={15} /> Print Statement
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <section className="shopx-kpis" style={{ marginBottom: "24px" }}>
        <KpiCard
          icon="earnings"
          label="Gross Platform GMV"
          value={formatINR(gross)}
          hint={`From ${completed.length} completed pickups`}
          tone="green"
        />
        <KpiCard
          icon="trend"
          label="Retained Commission"
          value={formatINR(commission)}
          hint="Net platform earnings"
          tone="blue"
        />
        <KpiCard
          icon="wallet"
          label="Partner Disbursements"
          value={formatINR(netPartnerPayout)}
          hint="Net payable to kitchens"
          tone="green"
        />
        <KpiCard
          icon="document"
          label="GST Base (5%)"
          value={formatINR(gstComponent)}
          hint={`On ${formatINR(taxableSales)} taxable sales`}
          tone="orange"
        />
      </section>

      {/* Export Cards */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: "16px" }}>
        <div className="shopx-card">
          <div className="shopx-card__head">
            <div>
              <h2>Order Activity Ledger</h2>
              <p>Full breakdown of every customer order, items, and tax lines</p>
            </div>
          </div>
          <button
            type="button"
            className="hh-btn hh-btn--primary"
            style={{ width: "100%", justifyContent: "center" }}
            onClick={downloadOrderCsv}
          >
            <Icon name="download" size={15} /> Download Orders CSV ({filteredOrders.length})
          </button>
        </div>

        <div className="shopx-card">
          <div className="shopx-card__head">
            <div>
              <h2>Kitchen Revenue Ledger</h2>
              <p>Aggregated GMV, commission, and net earnings per kitchen</p>
            </div>
          </div>
          <button
            type="button"
            className="hh-btn hh-btn--primary"
            style={{ width: "100%", justifyContent: "center" }}
            onClick={downloadShopRevenueCsv}
          >
            <Icon name="download" size={15} /> Download Kitchen Revenue CSV
          </button>
        </div>

        <div className="shopx-card">
          <div className="shopx-card__head">
            <div>
              <h2>Platform Commission Audit</h2>
              <p>Detailed commission withholding ledger for corporate tax filing</p>
            </div>
          </div>
          <button
            type="button"
            className="hh-btn hh-btn--primary"
            style={{ width: "100%", justifyContent: "center" }}
            onClick={downloadCommissionLedgerCsv}
          >
            <Icon name="download" size={15} /> Download Commission Ledger CSV
          </button>
        </div>
      </div>
    </div>
  );
}
