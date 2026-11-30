import { useDeliveryPortal } from "../../../context/DeliveryPortalContext";
import type { DeliveryOrder } from "../../../types/delivery";

function statusLabel(order: DeliveryOrder): string {
  switch (order.deliveryStatus) {
    case "reached_kitchen":
      return "At Store";
    case "picked_up":
    case "out_for_delivery":
      return "Out for Delivery";
    case "delivered":
      return "Delivered";
    case "delivery_failed":
      return "Failed";
    default:
      return "Heading to Store";
  }
}

function payout(order: DeliveryOrder): string {
  return `₹${(order.riderBaseFee + order.riderTip + order.riderBonus).toFixed(0)}`;
}

export function DeliveryOrdersView() {
  const portal = useDeliveryPortal();
  const order = portal.activeOrder;

  return (
    <main className="delivery-main-content">
      {portal.celebration && (
        <div className="delivery-success-banner">
          <div className="delivery-success-icon">✓</div>
          <strong>Delivery Completed!</strong>
          <span>₹{portal.celebrationAmount.toFixed(0)} added to your earnings.</span>
        </div>
      )}

      {portal.error && <div className="delivery-error-banner">{portal.error}</div>}

      {/* KPI Summary Cards on both Laptop and Mobile */}
      <div className="delivery-kpi-row">
        <div className="delivery-kpi-card">
          <span className="delivery-kpi-label">Today's Earnings</span>
          <strong className="delivery-kpi-val">₹{portal.stats.todayEarnings.toFixed(0)}</strong>
          <small className="delivery-kpi-sub">Weekly: ₹{portal.stats.weeklyEarnings.toFixed(0)}</small>
        </div>
        <div className="delivery-kpi-card">
          <span className="delivery-kpi-label">Completed Trips</span>
          <strong className="delivery-kpi-val">{portal.stats.todayDeliveries} Orders</strong>
          <small className="delivery-kpi-sub">Target: 15 / day</small>
        </div>
        <div className="delivery-kpi-card">
          <span className="delivery-kpi-label">On-Time Score</span>
          <strong className="delivery-kpi-val">{portal.stats.onTimeRate}%</strong>
          <small className="delivery-kpi-sub">★ Top 5% Fleet</small>
        </div>
        <div className="delivery-kpi-card">
          <span className="delivery-kpi-label">Partner Rating</span>
          <strong className="delivery-kpi-val">★ {portal.stats.ratingAvg}</strong>
          <small className="delivery-kpi-sub">5.0 Star Target</small>
        </div>
      </div>

      <div className="delivery-laptop-grid">
        {/* Main Dispatch Column */}
        <div className="delivery-dispatch-col">
          {!portal.isOnline ? (
            <div className="delivery-card delivery-offline-card">
              <div className="delivery-card-header">
                <div>
                  <span className="delivery-eyebrow">Duty Controller</span>
                  <h3 style={{ margin: "4px 0", fontSize: "18px", color: "#0f172a" }}>You Are Currently Offline</h3>
                </div>
                <span className="shopx-badge shopx-badge--muted">OFF-DUTY</span>
              </div>
              <p style={{ color: "#64748b", fontSize: "14px", lineHeight: "1.5", margin: "10px 0 20px" }}>
                Switch your status to <strong>Online</strong> to start receiving real-time order dispatches from nearby HealthyHub kitchen hubs in your zone.
              </p>
              <button
                type="button"
                className="touch-btn touch-btn-lg btn-emerald"
                onClick={() => void portal.toggleOnline()}
                disabled={portal.busy}
                style={{ width: "100%", justifyContent: "center", fontSize: "15px", padding: "14px" }}
              >
                🟢 Go Online to Receive Orders
              </button>
              <div className="delivery-offline-features">
                <div className="delivery-offline-feature">
                  <span>⚡</span> <div><strong>Instant Dispatch</strong><br/><small>Auto-routed via Dijkstra &amp; Min-Heap optimization</small></div>
                </div>
                <div className="delivery-offline-feature">
                  <span>💵</span> <div><strong>Transparent Payouts</strong><br/><small>Guaranteed base fee + 100% customer tip payout</small></div>
                </div>
                <div className="delivery-offline-feature">
                  <span>🛡️</span> <div><strong>Transit Protection</strong><br/><small>Comprehensive health and roadside insurance active</small></div>
                </div>
              </div>
            </div>
          ) : (
            <>
              {portal.nextOrderRequest && (
                <section className="delivery-card delivery-request-card">
                  <div className="delivery-card-header">
                    <span className="delivery-eyebrow">🔔 New Order Request</span>
                    <strong className="delivery-payout">{payout(portal.nextOrderRequest)}</strong>
                  </div>

                  <div className="delivery-route-row">
                    <span className="delivery-route-icon">🏪</span>
                    <div>
                      <span className="delivery-label">Pickup Store</span>
                      <div className="delivery-route-title">{portal.nextOrderRequest.shopName}</div>
                      <div className="delivery-route-subtitle">{portal.nextOrderRequest.shopAddress}</div>
                    </div>
                  </div>
                  <div className="delivery-route-row">
                    <span className="delivery-route-icon">📍</span>
                    <div>
                      <span className="delivery-label">Drop Area</span>
                      <div className="delivery-route-title">{portal.nextOrderRequest.customerAddress}</div>
                      <div className="delivery-route-subtitle">
                        Est. {portal.nextOrderRequest.distanceKm} km • {portal.nextOrderRequest.itemsSummary}
                      </div>
                    </div>
                  </div>

                  <div className="delivery-action-row">
                    <button
                      type="button"
                      className="touch-btn btn-danger-soft"
                      onClick={() => portal.rejectRequest(portal.nextOrderRequest!.id)}
                      disabled={portal.busy}
                    >
                      Reject
                    </button>
                    <button
                      type="button"
                      className="touch-btn btn-emerald"
                      onClick={() => void portal.acceptRequest(portal.nextOrderRequest!)}
                      disabled={portal.busy}
                    >
                      Accept Order
                    </button>
                  </div>
                </section>
              )}

              {order && (
                <section className="delivery-card delivery-active-card">
                  <div className="delivery-card-header">
                    <div>
                      <span className="delivery-label">Active Assignment</span>
                      <div className="delivery-order-number">Order #{order.orderNumber}</div>
                    </div>
                    <span className={`delivery-status-chip delivery-status-${order.deliveryStatus}`}>
                      {statusLabel(order)}
                    </span>
                  </div>

                  <ol className="delivery-step-list">
                    <li className={order.deliveryStatus !== "assigned" ? "is-done" : ""}>
                      <span>1</span>
                      <div>
                        <strong>Pickup Store</strong>
                        <div>{order.shopName}</div>
                        <small>{order.shopAddress}</small>
                      </div>
                    </li>
                    <li className={order.deliveryStatus === "out_for_delivery" || order.deliveryStatus === "picked_up" ? "is-done" : ""}>
                      <span>2</span>
                      <div>
                        <strong>Customer Drop</strong>
                        <div>{order.customerName}</div>
                        <small>{order.customerAddress}</small>
                      </div>
                    </li>
                  </ol>

                  <div className="delivery-payment-note">
                    {order.paymentMethod === "cod"
                      ? "⚠️ Collect Cash on Delivery"
                      : "✓ Paid Online"}
                    <span>{payout(order)} payout</span>
                  </div>

                  <a className="touch-btn btn-neutral" href={`tel:${order.customerPhone}`}>
                    📞 Call Customer ({order.customerPhone})
                  </a>

                  <button
                    type="button"
                    className="touch-btn touch-btn-lg btn-emerald"
                    onClick={() => {
                      if (order.deliveryStatus === "assigned" || order.deliveryStatus === "unassigned" || order.deliveryStatus === "reached_kitchen") {
                        void portal.advanceActiveOrder();
                      } else {
                        portal.switchTab("map");
                      }
                    }}
                    disabled={portal.busy}
                  >
                    {order.deliveryStatus === "assigned" || order.deliveryStatus === "unassigned"
                      ? "🏪 Arrived at Store"
                      : order.deliveryStatus === "reached_kitchen"
                      ? "📦 Confirm Pickup"
                      : "🧭 Open Live Map Navigation"}
                  </button>
                </section>
              )}

              {!order && (
                <div className="delivery-empty-card delivery-waiting-card">
                  <div className="delivery-empty-icon">📡</div>
                  <strong>Searching for nearby orders…</strong>
                  <p>You are in the Gudipalli / Kuppam priority dispatch zone. Incoming requests will alert here instantly.</p>
                </div>
              )}
            </>
          )}
        </div>

        {/* Sidebar Column: Rider Details & Safety */}
        <div className="delivery-sidebar-cards">
          <div className="delivery-card">
            <div className="delivery-card-header">
              <span className="delivery-eyebrow">Partner Profile</span>
              <span className={`shopx-badge ${portal.rider?.verificationStatus === "Approved" ? "shopx-badge--success" : "shopx-badge--warning"}`}>
                {portal.rider?.verificationStatus || "Pending Admin Approval"}
              </span>
            </div>
            <div className="delivery-profile-brief">
              <strong>{portal.rider?.fullName || "Delivery Partner"}</strong>
              <small>{portal.rider?.email || "partner@healthyhub.in"}</small>
            </div>
            <div className="delivery-profile-specs">
              <div className="delivery-spec-row">
                <span>Vehicle</span>
                <strong>{portal.rider?.vehicleType?.toUpperCase() || "BIKE"}</strong>
              </div>
              <div className="delivery-spec-row">
                <span>Registration</span>
                <strong>{portal.rider?.vehicleNumber || "Verified"}</strong>
              </div>
              <div className="delivery-spec-row">
                <span>Assigned Zone</span>
                <strong>{portal.rider?.preferredZone || "Gudipalli / Kuppam"}</strong>
              </div>
              <div className="delivery-spec-row">
                <span>Driver License</span>
                <strong>{portal.rider?.drivingLicenseNumber || "On File"}</strong>
              </div>
            </div>
          </div>

          <div className="delivery-card">
            <div className="delivery-card-header">
              <span className="delivery-eyebrow">Fleet Support &amp; Safety</span>
            </div>
            <p style={{ fontSize: "13px", color: "#64748b", margin: "6px 0 14px", lineHeight: 1.4 }}>
              Need assistance with store pickup, customer directions, or emergency breakdown?
            </p>
            <div style={{ display: "flex", gap: "10px" }}>
              <button
                type="button"
                className="touch-btn btn-danger-soft"
                style={{ flex: 1, justifyContent: "center" }}
                onClick={() => portal.setSosOpen(true)}
              >
                🚨 SOS Emergency
              </button>
              <a
                className="touch-btn btn-neutral"
                style={{ flex: 1, justifyContent: "center", textDecoration: "none" }}
                href="tel:+919800011111"
              >
                📞 Help Desk
              </a>
            </div>
          </div>
        </div>
      </div>

      {portal.mode === "demo" && (
        <div className="delivery-demo-note">
          Demo mode • No rider account signed in. Changes are saved on this device.
        </div>
      )}
    </main>
  );
}
