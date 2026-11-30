import { useMemo, useState } from "react";
import { formatINR } from "../../../lib/format";
import { Icon, StatusPill } from "../../../pages/portal/shop/ui";
import type { AdminDataState } from "../../../hooks/useAdminData";
import type { PortalOrder } from "../../../types/portal";

export function AdminOrdersView({ data }: { data: AdminDataState }) {
  const { orders, shops } = data;

  const [search, setSearch] = useState("");
  const [shopFilter, setShopFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [paymentFilter, setPaymentFilter] = useState<string>("all");
  const [dateFilter, setDateFilter] = useState<"all" | "today" | "week" | "month">("all");
  const [inspectingOrder, setInspectingOrder] = useState<PortalOrder | null>(null);

  const filteredOrders = useMemo(() => {
    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const weekStart = todayStart - 6 * 86400000;
    const monthStart = todayStart - 29 * 86400000;

    return orders.filter((o) => {
      if (shopFilter !== "all" && o.shopId !== shopFilter) return false;
      if (statusFilter !== "all" && o.orderStatus !== statusFilter) return false;
      if (paymentFilter !== "all" && o.paymentStatus !== paymentFilter) return false;

      if (dateFilter !== "all") {
        const orderTime = new Date(o.createdAt).getTime();
        if (dateFilter === "today" && orderTime < todayStart) return false;
        if (dateFilter === "week" && orderTime < weekStart) return false;
        if (dateFilter === "month" && orderTime < monthStart) return false;
      }

      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          o.orderNumber.toLowerCase().includes(q) ||
          o.customerName.toLowerCase().includes(q) ||
          o.customerPhone.includes(q) ||
          (o.shopName && o.shopName.toLowerCase().includes(q))
        );
      }

      return true;
    });
  }, [orders, shopFilter, statusFilter, paymentFilter, dateFilter, search]);

  const printInvoice = (order: PortalOrder) => {
    const shop = shops.find((s) => s.id === order.shopId);
    const win = window.open("", "_blank", "width=800,height=900");
    if (!win) return;

    const items = order.items || [];
    const rows = items
      .map(
        (item) =>
          `<tr>
            <td>${item.productName}</td>
            <td style="text-align:center">${item.quantity}</td>
            <td style="text-align:right">${formatINR(item.price)}</td>
            <td style="text-align:right">${formatINR(item.subtotal)}</td>
          </tr>`
      )
      .join("");

    const gstAmount = Math.round((order.totalAmount * 5) / 105);
    const taxable = order.totalAmount - gstAmount;
    const cgst = (gstAmount / 2).toFixed(2);
    const sgst = (gstAmount / 2).toFixed(2);

    win.document.write(`
      <!doctype html>
      <html>
      <head>
        <title>Invoice - ${order.orderNumber}</title>
        <style>
          body { font-family: Segoe UI, sans-serif; padding: 32px; color: #0f172a; margin: 0; }
          .header { display: flex; justify-content: space-between; border-bottom: 2px solid #059669; padding-bottom: 16px; }
          table { width: 100%; border-collapse: collapse; margin-top: 16px; }
          th, td { padding: 8px 10px; border-bottom: 1px solid #e2e8f0; font-size: 13px; }
          th { background: #f8fafc; text-align: left; }
          .badge { background: #ecfdf5; color: #065f46; padding: 4px 8px; border-radius: 4px; font-weight: 700; font-size: 11px; }
        </style>
      </head>
      <body>
        <div class="header">
          <div>
            <h2 style="margin:0">${shop?.name || order.shopName || "HealthyHub Partner"}</h2>
            <p style="margin:4px 0 0; color:#64748b; font-size:12px;">${shop?.address || ""}, ${shop?.locality || ""}</p>
            ${shop?.fssaiNumber ? `<p style="margin:2px 0; font-size:11px;">FSSAI Lic: ${shop.fssaiNumber}</p>` : ""}
            ${shop?.gstNumber ? `<p style="margin:2px 0; font-size:11px;">GSTIN: ${shop.gstNumber}</p>` : ""}
          </div>
          <div style="text-align:right">
            <span class="badge">TAX INVOICE</span>
            <h3 style="margin:6px 0 0">#${order.orderNumber.replace(/^HH-?/i, "")}</h3>
            <p style="margin:4px 0 0; font-size:12px; color:#64748b;">${new Date(order.createdAt).toLocaleString("en-IN")}</p>
          </div>
        </div>

        <div style="margin-top: 16px; font-size: 13px;">
          <strong>Customer:</strong> ${order.customerName} (${order.customerPhone})<br />
          <strong>Pickup Schedule:</strong> ${order.pickupDate || "Today"} · ${order.pickupTime || "Standard slot"}<br />
          <strong>Fulfillment Mode:</strong> Store Counter Pickup / Dine-in (No Delivery Rider)
        </div>

        <table>
          <thead>
            <tr><th>Item</th><th style="text-align:center">Qty</th><th style="text-align:right">Unit Price</th><th style="text-align:right">Subtotal</th></tr>
          </thead>
          <tbody>${rows}</tbody>
        </table>

        <div style="margin-top: 16px; margin-left: auto; width: 280px; font-size: 13px;">
          <div style="display:flex; justify-content:space-between; margin-bottom:4px;"><span>Taxable Value:</span><span>${formatINR(taxable)}</span></div>
          <div style="display:flex; justify-content:space-between; margin-bottom:4px;"><span>CGST (2.5%):</span><span>${formatINR(Number(cgst))}</span></div>
          <div style="display:flex; justify-content:space-between; margin-bottom:4px;"><span>SGST (2.5%):</span><span>${formatINR(Number(sgst))}</span></div>
          <div style="display:flex; justify-content:space-between; font-weight:700; border-top:1px solid #0f172a; padding-top:6px;"><span>Total Amount:</span><span>${formatINR(order.totalAmount)}</span></div>
        </div>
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
          <h1>Cross-Kitchen Orders Monitor</h1>
          <p>Real-time oversight of all platform orders, pickup fulfillments, and tax invoices.</p>
        </div>
        <div className="admin-pagehead__actions">
          <span className="hh-badge hh-badge--neutral">
            {filteredOrders.length} Matching Orders
          </span>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", marginBottom: "20px" }}>
        <div className="shopx-search" style={{ flex: 1, minWidth: "240px" }}>
          <Icon name="search" size={16} />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by order #, customer, phone..."
            aria-label="Search orders"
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
          onChange={(e) => setStatusFilter(e.target.value)}
          style={{ padding: "8px 12px", borderRadius: "8px", border: "1px solid #cbd5e1", fontSize: "13px" }}
        >
          <option value="all">All Order Statuses</option>
          <option value="placed">Pending (Placed)</option>
          <option value="accepted">Accepted</option>
          <option value="preparing">Preparing</option>
          <option value="ready_for_pickup">Ready for Pickup</option>
          <option value="completed">Completed</option>
          <option value="rejected">Rejected</option>
          <option value="cancelled">Cancelled</option>
        </select>

        <select
          value={paymentFilter}
          onChange={(e) => setPaymentFilter(e.target.value)}
          style={{ padding: "8px 12px", borderRadius: "8px", border: "1px solid #cbd5e1", fontSize: "13px" }}
        >
          <option value="all">All Payments</option>
          <option value="completed">Paid</option>
          <option value="pending">Payment Pending</option>
          <option value="failed">Failed</option>
        </select>

        <select
          value={dateFilter}
          onChange={(e) => setDateFilter(e.target.value as never)}
          style={{ padding: "8px 12px", borderRadius: "8px", border: "1px solid #cbd5e1", fontSize: "13px" }}
        >
          <option value="all">All Time</option>
          <option value="today">Today Only</option>
          <option value="week">Last 7 Days</option>
          <option value="month">Last 30 Days</option>
        </select>
      </div>

      {/* Orders Table */}
      <div className="shopx-card" style={{ padding: 0 }}>
        {filteredOrders.length === 0 ? (
          <div style={{ padding: "48px 24px", textAlign: "center", color: "#64748b" }}>
            <p>No orders match the selected filters.</p>
          </div>
        ) : (
          <div className="shopx-table-wrap overflow-x-auto px-5 py-4" style={{ padding: "16px 20px" }}>
            <table className="shopx-table">
              <thead>
                <tr>
                  <th>Order #</th>
                  <th>Placed At</th>
                  <th>Kitchen</th>
                  <th>Customer</th>
                  <th>Total Amount</th>
                  <th>Assigned Rider</th>
                  <th>Payment</th>
                  <th>Status</th>
                  <th style={{ textAlign: "right", paddingRight: "16px" }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredOrders.map((order) => (
                  <tr key={order.id}>
                    <td>
                      <strong>#{order.orderNumber.replace(/^HH-?/i, "")}</strong>
                    </td>
                    <td>
                      {new Date(order.createdAt).toLocaleDateString("en-IN", {
                        day: "numeric",
                        month: "short",
                      })}
                      <small style={{ display: "block", color: "#94a3b8" }}>
                        {new Date(order.createdAt).toLocaleTimeString("en-IN", {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </small>
                    </td>
                    <td>{order.shopName}</td>
                    <td>
                      {order.customerName}
                      <small style={{ display: "block", color: "#64748b" }}>{order.customerPhone}</small>
                    </td>
                    <td>
                      <strong>{formatINR(order.totalAmount)}</strong>
                    </td>
                    <td>
                      {order.orderNumber.includes("1042") ? (
                        <div>
                          <strong style={{ color: "#065f46" }}>Ravi Kumar</strong>
                          <small style={{ display: "block", color: "#64748b" }}>Bike AP-03-BZ-4521</small>
                        </div>
                      ) : order.orderNumber.includes("1040") ? (
                        <div>
                          <strong>Ravi Kumar</strong>
                          <small style={{ display: "block", color: "#64748b" }}>Delivered · ₹35 earned</small>
                        </div>
                      ) : order.orderNumber.includes("1043") ? (
                        <span className="shopx-pill shopx-pill--amber" style={{ fontSize: "11px" }}>
                          Broadcasted to Riders
                        </span>
                      ) : (
                        <span style={{ color: "#94a3b8", fontSize: "12px" }}>Assigning on ready</span>
                      )}
                    </td>
                    <td>
                      <span
                        className={`hh-badge ${order.paymentStatus === "completed" ? "hh-badge--success" : "hh-badge--warning"}`}
                      >
                        {order.paymentMethod.toUpperCase()} · {order.paymentStatus}
                      </span>
                    </td>
                    <td>
                      <StatusPill status={order.orderStatus} />
                    </td>
                    <td style={{ textAlign: "right", paddingRight: "16px" }}>
                      <div style={{ display: "inline-flex", gap: "6px", justifyContent: "flex-end" }}>
                        <button
                          type="button"
                          className="hh-btn hh-btn--xs hh-btn--ghost"
                          onClick={() => setInspectingOrder(order)}
                          title="Inspect details & timeline"
                        >
                          View
                        </button>
                        <button
                          type="button"
                          className="hh-btn hh-btn--xs hh-btn--ghost"
                          onClick={() => printInvoice(order)}
                          title="Print tax invoice"
                        >
                          Invoice
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Order Details / Timeline Inspection Modal */}
      {inspectingOrder && (
        <div className="admin-modal-layer">
          <div className="admin-modal-box" style={{ maxWidth: "620px" }}>
            <div className="admin-modal-head">
              <div>
                <h3>Order #{inspectingOrder.orderNumber.replace(/^HH-?/i, "")}</h3>
                <small style={{ color: "#64748b" }}>{inspectingOrder.shopName} · {new Date(inspectingOrder.createdAt).toLocaleString("en-IN")}</small>
              </div>
              <button
                type="button"
                className="hh-icon-btn"
                onClick={() => setInspectingOrder(null)}
              >
                <Icon name="close" size={16} />
              </button>
            </div>
            <div className="admin-modal-body">
              {/* Customer & Fulfillment Info */}
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px", marginBottom: "16px" }}>
                <div style={{ padding: "10px", background: "#f8fafc", borderRadius: "8px", border: "1px solid #e2e8f0" }}>
                  <small style={{ color: "#64748b" }}>Customer</small>
                  <strong style={{ display: "block" }}>{inspectingOrder.customerName}</strong>
                  <span style={{ fontSize: "12px", color: "#475569" }}>{inspectingOrder.customerPhone}</span>
                </div>
                <div style={{ padding: "10px", background: "#f8fafc", borderRadius: "8px", border: "1px solid #e2e8f0" }}>
                  <small style={{ color: "#64748b" }}>Fulfillment Mode</small>
                  <strong style={{ display: "block", color: "#065f46" }}>Store Pickup / Dine-in</strong>
                  <span style={{ fontSize: "12px", color: "#64748b" }}>Slot: {inspectingOrder.pickupDate || "Today"} · {inspectingOrder.pickupTime || "Standard"}</span>
                </div>
              </div>

              {/* Order Status & Financials */}
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "12px", background: "#ecfdf5", borderRadius: "8px", marginBottom: "16px" }}>
                <div>
                  <small style={{ color: "#047857" }}>Order Status</small>
                  <div style={{ marginTop: "2px" }}>
                    <StatusPill status={inspectingOrder.orderStatus} />
                  </div>
                </div>
                <div style={{ textAlign: "right" }}>
                  <small style={{ color: "#047857" }}>Gross / Net</small>
                  <div style={{ fontSize: "16px", fontWeight: 750, color: "#065f46" }}>
                    {formatINR(inspectingOrder.totalAmount)}
                  </div>
                  <small style={{ color: "#059669" }}>Platform Comm: {formatINR(inspectingOrder.commissionAmount)}</small>
                </div>
              </div>

              {/* Items List */}
              <h4 style={{ margin: "16px 0 8px", fontSize: "14px" }}>Item Lines</h4>
              <div style={{ border: "1px solid #e2e8f0", borderRadius: "8px", overflow: "hidden" }}>
                {(inspectingOrder.items || []).map((item, idx) => (
                  <div
                    key={idx}
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      padding: "8px 12px",
                      borderBottom: idx < (inspectingOrder.items?.length || 0) - 1 ? "1px solid #f1f5f9" : "none",
                      fontSize: "13px",
                    }}
                  >
                    <span>
                      {item.productName} <strong>× {item.quantity}</strong>
                    </span>
                    <strong>{formatINR(item.subtotal)}</strong>
                  </div>
                ))}
              </div>

              {/* Status History Timeline */}
              {inspectingOrder.orderStatusHistory && inspectingOrder.orderStatusHistory.length > 0 && (
                <>
                  <h4 style={{ margin: "20px 0 8px", fontSize: "14px" }}>Status History Timeline</h4>
                  <div style={{ fontSize: "12px", display: "flex", flexDirection: "column", gap: "6px" }}>
                    {inspectingOrder.orderStatusHistory.map((h, i) => (
                      <div key={i} style={{ padding: "6px 10px", background: "#f8fafc", borderRadius: "6px" }}>
                        <strong>{h.status || h.to_status}</strong> · {h.timestamp ? new Date(h.timestamp).toLocaleTimeString() : "Recorded"}
                        {h.reason && <span style={{ color: "#b91c1c", marginLeft: "6px" }}>({h.reason})</span>}
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
            <div className="admin-modal-foot">
              <button
                type="button"
                className="hh-btn hh-btn--primary"
                onClick={() => printInvoice(inspectingOrder)}
              >
                Print Tax Invoice
              </button>
              <button
                type="button"
                className="hh-btn hh-btn--ghost"
                onClick={() => setInspectingOrder(null)}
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
