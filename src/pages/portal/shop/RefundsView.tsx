import { useEffect, useState, useCallback, useMemo } from "react";
import { shopSupabase as supabase } from "../../../lib/supabase";
import { messageFromError } from "../../../lib/portalAuth";
import { useToast } from "../../../context/ToastContext";
import { formatINR } from "../../../lib/format";
import type { PortalShop, PortalOrder } from "../../../types/portal";
import type { ShopRefund } from "../../../types/database";
import { Icon } from "./ui";

interface Props {
  shop: PortalShop;
  orders: PortalOrder[];
}

export function RefundsView({ shop, orders }: Props) {
  const { notify } = useToast();
  const [refunds, setRefunds] = useState<ShopRefund[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState<PortalOrder | null>(null);
  const [processing, setProcessing] = useState(false);

  const [form, setForm] = useState({
    amount: 0,
    reason: "",
    transactionRef: "",
    status: "processing" as "processing" | "completed",
  });

  const loadRefunds = useCallback(async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from("shop_refunds")
        .select("*")
        .eq("shop_id", shop.id)
        .order("created_at", { ascending: false });

      if (error) throw error;
      if (data) {
        setRefunds(
          data.map((row) => ({
            id: row.id,
            shopId: row.shop_id,
            orderId: row.order_id,
            customerName: row.customer_name,
            customerPhone: row.customer_phone,
            amount: Number(row.amount || 0),
            reason: row.reason || "",
            status: row.status as ShopRefund["status"],
            transactionRef: row.transaction_ref,
            createdAt: row.created_at,
            updatedAt: row.updated_at,
          }))
        );
      }
    } catch (err: unknown) {
      notify(messageFromError(err, "Failed to load refund history."), "warning");
    } finally {
      setLoading(false);
    }
  }, [shop.id, notify]);

  useEffect(() => {
    void loadRefunds();
  }, [loadRefunds]);

  const cancelledOrders = useMemo(
    () => orders.filter((o) => o.orderStatus === "cancelled" || o.orderStatus === "rejected"),
    [orders]
  );

  const openProcessModal = (order: PortalOrder) => {
    setSelectedOrder(order);
    setForm({
      amount: order.totalAmount,
      reason: order.cancellationReason || order.rejectionReason || "Customer cancellation refund",
      transactionRef: "",
      status: "processing",
    });
    setModalOpen(true);
  };

  const handleProcessRefund = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedOrder) return;
    if (form.amount <= 0) {
      notify("Refund amount must be greater than zero.", "info");
      return;
    }
    if (form.status === "completed" && !form.transactionRef.trim()) {
      notify("Transaction reference is required before marking refund as completed.", "warning");
      return;
    }

    setProcessing(true);
    try {
      const { error } = await supabase.from("shop_refunds").insert({
        shop_id: shop.id,
        order_id: selectedOrder.id,
        customer_name: selectedOrder.customerName,
        customer_phone: selectedOrder.customerPhone,
        amount: form.amount,
        reason: form.reason.trim(),
        status: form.status,
        transaction_ref: form.transactionRef.trim() || null,
      });

      if (error) throw error;

      const { error: notificationError } = await supabase.from("shop_notifications").insert({
        shop_id: shop.id,
        type: "order",
        title: `Refund Initiated for Order #${selectedOrder.orderNumber}`,
        message: `Refund of ${formatINR(form.amount)} has been recorded (${form.status}).`,
        order_id: selectedOrder.id,
      });

      if (notificationError) {
        notify(messageFromError(notificationError, "Refund saved, but the notification could not be created."), "warning");
      }

      notify(
        form.status === "completed"
          ? "Refund confirmed and completed."
          : "Refund recorded in processing state.",
        "success"
      );
      setModalOpen(false);
      void loadRefunds();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Could not record refund.";
      notify(msg, "warning");
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="shopx-refunds">
      <div className="shopx-kpis" style={{ marginBottom: "1.5rem" }}>
        <article className="shopx-kpi shopx-kpi--amber">
          <span className="shopx-kpi__icon"><Icon name="refresh" size={21} /></span>
          <div>
            <span>Cancelled Orders</span>
            <strong>{cancelledOrders.length}</strong>
            <small>Orders rejected or cancelled</small>
          </div>
        </article>
        <article className="shopx-kpi shopx-kpi--green">
          <span className="shopx-kpi__icon"><Icon name="wallet" size={21} /></span>
          <div>
            <span>Total Refunded</span>
            <strong>
              {formatINR(
                refunds.filter((r) => r.status === "completed").reduce((sum, r) => sum + r.amount, 0)
              )}
            </strong>
            <small>{refunds.filter((r) => r.status === "completed").length} confirmed payouts</small>
          </div>
        </article>
        <article className="shopx-kpi shopx-kpi--blue">
          <span className="shopx-kpi__icon"><Icon name="clock" size={21} /></span>
          <div>
            <span>Pending Processing</span>
            <strong>
              {refunds.filter((r) => r.status === "pending" || r.status === "processing").length}
            </strong>
            <small>Awaiting bank confirmation</small>
          </div>
        </article>
      </div>

      <div className="shopx-card">
        <div className="shopx-card__head">
          <div>
            <h2>Cancelled Orders &amp; Eligible Refunds</h2>
            <p>Orders that were cancelled or rejected and may require refund processing.</p>
          </div>
        </div>

        {cancelledOrders.length === 0 ? (
          <div className="shopx-empty">
            <span><Icon name="check" size={24} /></span>
            <div>
              <strong>No cancelled orders</strong>
              <p>Great job! All customer orders have been successfully fulfilled.</p>
            </div>
          </div>
        ) : (
          <div className="shopx-table-wrap">
            <table className="shopx-table">
              <thead>
                <tr>
                  <th>Order #</th>
                  <th>Customer</th>
                  <th>Reason</th>
                  <th>Paid Amount</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {cancelledOrders.map((ord) => {
                  const existingRefund = refunds.find((r) => r.orderId === ord.id);
                  return (
                    <tr key={ord.id}>
                      <td><strong>#{ord.orderNumber.replace(/^HH-?/i, "")}</strong></td>
                      <td>
                        <strong>{ord.customerName}</strong>
                        <small>{ord.customerPhone}</small>
                      </td>
                      <td>
                        <span style={{ color: "#b91c1c" }}>
                          {ord.rejectionReason || ord.cancellationReason || "No reason given"}
                        </span>
                      </td>
                      <td><strong>{formatINR(ord.totalAmount)}</strong></td>
                      <td>
                        {existingRefund ? (
                          <span
                            className={`shopx-pill ${
                              existingRefund.status === "completed"
                                ? "shopx-pill--green"
                                : "shopx-pill--amber"
                            }`}
                          >
                            Refund: {existingRefund.status}
                          </span>
                        ) : (
                          <span className="shopx-pill shopx-pill--grey">Not initiated</span>
                        )}
                      </td>
                      <td>
                        {existingRefund ? (
                          <small>Ref: {existingRefund.transactionRef || "In progress"}</small>
                        ) : (
                          <button
                            type="button"
                            className="shopx-minibtn"
                            onClick={() => openProcessModal(ord)}
                          >
                            Issue Refund
                          </button>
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

      <div className="shopx-card" style={{ marginTop: "1.5rem" }}>
        <div className="shopx-card__head">
          <div>
            <h2>Refund History &amp; Audited Payouts</h2>
            <p>All recorded customer refund transactions with banking references.</p>
          </div>
        </div>

        {loading ? (
          <p className="shopx-tablefoot">Loading refund logs…</p>
        ) : refunds.length === 0 ? (
          <div className="shopx-empty">
            <span><Icon name="document" size={24} /></span>
            <div>
              <strong>No refunds recorded</strong>
              <p>Refund logs will appear here whenever a cancellation refund is logged.</p>
            </div>
          </div>
        ) : (
          <div className="shopx-table-wrap">
            <table className="shopx-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Customer</th>
                  <th>Refund Amount</th>
                  <th>Reason</th>
                  <th>Bank / UTR Reference</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {refunds.map((r) => (
                  <tr key={r.id}>
                    <td>{new Date(r.createdAt).toLocaleDateString("en-IN")}</td>
                    <td>
                      <strong>{r.customerName || "Customer"}</strong>
                      <small>{r.customerPhone || "—"}</small>
                    </td>
                    <td><strong className="is-money">{formatINR(r.amount)}</strong></td>
                    <td>{r.reason}</td>
                    <td>
                      {r.transactionRef ? (
                        <code>{r.transactionRef}</code>
                      ) : (
                        <small style={{ color: "#d97706" }}>Pending gateway confirm</small>
                      )}
                    </td>
                    <td>
                      <span
                        className={`shopx-pill ${
                          r.status === "completed"
                            ? "shopx-pill--green"
                            : r.status === "processing"
                            ? "shopx-pill--blue"
                            : r.status === "rejected"
                            ? "shopx-pill--red"
                            : "shopx-pill--amber"
                        }`}
                      >
                        {r.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {modalOpen && selectedOrder && (
        <div className="so-modal-backdrop" onClick={() => setModalOpen(false)}>
          <div className="so-modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 460 }}>
            <div className="so-modal__head">
              <h3>Issue Refund for Order #{selectedOrder.orderNumber}</h3>
              <button type="button" className="shopx-icon-btn" onClick={() => setModalOpen(false)}>
                ✕
              </button>
            </div>
            <form onSubmit={handleProcessRefund} className="so-modal__body">
              <label className="so-field">
                <span>Customer</span>
                <input
                  type="text"
                  disabled
                  value={`${selectedOrder.customerName} (${selectedOrder.customerPhone})`}
                />
              </label>

              <label className="so-field">
                <span>Refund Amount (₹) *</span>
                <input
                  type="number"
                  step="0.01"
                  min="1"
                  max={selectedOrder.totalAmount}
                  required
                  value={form.amount}
                  onChange={(e) => setForm({ ...form, amount: Number(e.target.value) })}
                />
                <small>Original Order Total: {formatINR(selectedOrder.totalAmount)}</small>
              </label>

              <label className="so-field">
                <span>Reason *</span>
                <input
                  type="text"
                  required
                  value={form.reason}
                  onChange={(e) => setForm({ ...form, reason: e.target.value })}
                  placeholder="e.g. Out of stock item refund"
                />
              </label>

              <label className="so-field">
                <span>Status</span>
                <select
                  value={form.status}
                  onChange={(e) =>
                    setForm({ ...form, status: e.target.value as "processing" | "completed" })
                  }
                >
                  <option value="processing">Processing (Awaiting gateway/bank transfer)</option>
                  <option value="completed">Completed (Confirmed with bank UTR)</option>
                </select>
              </label>

              <label className="so-field">
                <span>UTR / Transaction Reference {form.status === "completed" ? "*" : "(Optional)"}</span>
                <input
                  type="text"
                  value={form.transactionRef}
                  onChange={(e) => setForm({ ...form, transactionRef: e.target.value })}
                  placeholder="e.g. UTR1234567890 or Gateway Ref"
                  required={form.status === "completed"}
                />
                <small>Payment confirmation reference number from bank/UPI/gateway.</small>
              </label>

              <div
                className="so-modal__actions"
                style={{ display: "flex", justifyContent: "flex-end", gap: "8px", marginTop: "1rem" }}
              >
                <button type="button" className="so-btn so-btn--ghost" onClick={() => setModalOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="so-btn so-btn--primary" disabled={processing}>
                  {processing ? "Recording…" : "Save Refund Record"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
