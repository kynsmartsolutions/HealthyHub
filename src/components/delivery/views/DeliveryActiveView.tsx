import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import type { DeliveryDataState } from "../../../hooks/useDeliveryData";
import { formatINR } from "../../../lib/format";
import { PrecedenceRouteOptimizer, type DeliveryStop } from "../../../lib/dsa/routeOptimizer";
import { GpsTelemetryTracker } from "../../../lib/dsa/telemetryBuffer";
import { InteractiveRouteMap } from "../InteractiveRouteMap";
import { Icon } from "../../../pages/portal/shop/ui";

export function DeliveryActiveView({ data }: { data: DeliveryDataState }) {
  const { activeOrders, advanceStatus, currentLat, currentLng } = data;
  const navigate = useNavigate();

  const [otpModalOpen, setOtpModalOpen] = useState(false);
  const [targetOrderId, setTargetOrderId] = useState<string | null>(null);
  const [enteredOtp, setEnteredOtp] = useState("");
  const [otpError, setOtpError] = useState("");
  const [busy, setBusy] = useState(false);

  // Active selected order
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(
    activeOrders[0]?.id || null
  );

  const activeOrder = useMemo(
    () => activeOrders.find((o) => o.id === selectedOrderId) || activeOrders[0] || null,
    [activeOrders, selectedOrderId]
  );

  // DSA Multi-Order Batching Route Optimizer
  const routeOptimization = useMemo(() => {
    if (activeOrders.length === 0) return null;

    const stops: DeliveryStop[] = [];
    activeOrders.forEach((order) => {
      // If order not yet picked up, add pickup stop
      if (order.deliveryStatus === "assigned" || order.deliveryStatus === "reached_kitchen") {
        stops.push({
          id: `pickup-${order.id}`,
          orderId: order.id,
          kind: "pickup",
          name: order.shopName,
          address: order.shopAddress,
          lat: order.shopLat,
          lng: order.shopLng,
          orderNumber: order.orderNumber,
          contactPhone: order.shopPhone,
          itemsSummary: order.itemsSummary,
        });
      }

      // Add customer dropoff stop
      if (order.deliveryStatus !== "delivered" && order.deliveryStatus !== "delivery_failed") {
        stops.push({
          id: `drop-${order.id}`,
          orderId: order.id,
          kind: "dropoff",
          name: order.customerName,
          address: order.customerAddress,
          lat: order.customerLat,
          lng: order.customerLng,
          orderNumber: order.orderNumber,
          contactPhone: order.customerPhone,
        });
      }
    });

    const riderLocation = { lat: currentLat, lng: currentLng };
    return PrecedenceRouteOptimizer.optimizeMultiStopRoute(riderLocation, stops);
  }, [activeOrders, currentLat, currentLng]);

  // Telemetry buffer for smoothed speed & ETA
  const telemetry = useMemo(() => {
    const tracker = new GpsTelemetryTracker();
    tracker.recordSample(currentLat, currentLng, Date.now() - 60000);
    tracker.recordSample(currentLat + 0.001, currentLng + 0.001, Date.now());
    return tracker.calculateSmoothedEta(activeOrder?.distanceKm || 2.5);
  }, [currentLat, currentLng, activeOrder?.distanceKm]);

  // Status Action Handlers
  const handleAdvance = async (newStatus: "reached_kitchen" | "picked_up" | "out_for_delivery") => {
    if (!activeOrder) return;
    setBusy(true);
    const res = await advanceStatus(activeOrder.id, newStatus);
    setBusy(false);
    if (!res.success) {
      alert(res.error || "Failed to update delivery status.");
    }
  };

  const handleOpenDeliveryOtp = (orderId: string) => {
    setTargetOrderId(orderId);
    setEnteredOtp("");
    setOtpError("");
    setOtpModalOpen(true);
  };

  const handleVerifyDeliveryOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetOrderId || !enteredOtp.trim()) return;

    setBusy(true);
    setOtpError("");
    const res = await advanceStatus(targetOrderId, "delivered", enteredOtp.trim());
    setBusy(false);

    if (res.success) {
      setOtpModalOpen(false);
      setTargetOrderId(null);
    } else {
      setOtpError(res.error || "Invalid OTP code. Please check with customer.");
    }
  };

  if (activeOrders.length === 0) {
    return (
      <div className="admin-view">
        <div className="admin-pagehead">
          <div>
            <h1>Active Delivery Console</h1>
            <p>Live execution, OTP proof-of-delivery, and turn-by-turn routing.</p>
          </div>
        </div>

        <div className="shopx-card" style={{ padding: "80px 24px", textAlign: "center", color: "#64748b" }}>
          <Icon name="orders" size={44} />
          <h2 style={{ margin: "16px 0 6px", fontSize: "18px", color: "#0f172a" }}>
            No Active Deliveries Right Now
          </h2>
          <p style={{ margin: "0 0 20px", fontSize: "13.5px" }}>
            You are ready to accept fresh pickup orders from nearby kitchens.
          </p>
          <button type="button" className="hh-btn hh-btn--primary" onClick={() => navigate("/delivery/available")}>
            <Icon name="search" size={16} /> Browse Real-Time Dispatch Feed &rarr;
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="admin-view">
      <div className="admin-pagehead">
        <div>
          <h1>Active Delivery Execution</h1>
          <p>
            Handling <strong>{activeOrders.length} active {activeOrders.length === 1 ? "order" : "orders"}</strong>. Verify OTPs at each stage of the handover.
          </p>
        </div>

        {/* If multi-order, show tab switcher */}
        {activeOrders.length > 1 && (
          <div className="shopx-segmented">
            {activeOrders.map((o) => (
              <button
                key={o.id}
                type="button"
                className={activeOrder?.id === o.id ? "is-active" : ""}
                onClick={() => setSelectedOrderId(o.id)}
              >
                #{o.orderNumber.replace(/^HH-?/i, "")} ({o.shopName.split(" ")[0]})
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Module 7: Multi-Order DSA 2-Opt Route Sequence Widget */}
      {routeOptimization && routeOptimization.orderedStops.length > 1 && (
        <section
          className="shopx-card"
          style={{
            background: "#f0fdf4",
            border: "1px solid #bbf7d0",
            marginBottom: "20px",
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "10px", flexWrap: "wrap", gap: "10px" }}>
            <div>
              <span style={{ fontSize: "11px", fontWeight: 700, color: "#047857", textTransform: "uppercase" }}>
                DSA Precedence-Constrained 2-Opt Optimizer
              </span>
              <h3 style={{ margin: "2px 0 0", fontSize: "15px", color: "#065f46" }}>
                Optimal Multi-Stop Delivery Sequence
              </h3>
            </div>
            <div style={{ display: "flex", gap: "8px" }}>
              <span className="hh-badge hh-badge--success">
                ⚡ Saves {routeOptimization.distanceSavedKm} km ({routeOptimization.percentageSaved}%)
              </span>
              <span className="hh-badge hh-badge--neutral">
                Total ~{routeOptimization.estimatedDurationMins} mins
              </span>
            </div>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "8px", overflowX: "auto", paddingBottom: "4px" }}>
            {routeOptimization.orderedStops.map((stop, sIdx) => (
              <div
                key={stop.id}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "6px",
                  padding: "6px 12px",
                  borderRadius: "8px",
                  background: stop.kind === "pickup" ? "#dcfce7" : "#ffedd5",
                  border: stop.kind === "pickup" ? "1px solid #86efac" : "1px solid #fed7aa",
                  fontSize: "12px",
                  whiteSpace: "nowrap",
                }}
              >
                <span
                  style={{
                    width: "18px",
                    height: "18px",
                    borderRadius: "50%",
                    background: stop.kind === "pickup" ? "#059669" : "#ea580c",
                    color: "#fff",
                    display: "grid",
                    placeItems: "center",
                    fontSize: "10px",
                    fontWeight: 800,
                  }}
                >
                  {sIdx + 1}
                </span>
                <strong>{stop.kind === "pickup" ? `Pickup: ${stop.name}` : `Drop: ${stop.name}`}</strong>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Main Execution Split: Left Details & Right Map */}
      <div style={{ display: "grid", gridTemplateColumns: "1.2fr 1fr", gap: "20px", alignItems: "flex-start" }}>
        {/* Left: Active Order Details & Step-by-Step Handover Actions */}
        {activeOrder && (
          <section className="shopx-card">
            <div className="shopx-card__head">
              <div>
                <span className="hh-badge hh-badge--success" style={{ marginBottom: "4px" }}>
                  Status: {activeOrder.deliveryStatus.toUpperCase().replace(/_/g, " ")}
                </span>
                <h2 style={{ fontSize: "18px", margin: "4px 0 0" }}>
                  #{activeOrder.orderNumber.replace(/^HH-?/i, "")}
                </h2>
              </div>
              <div style={{ textAlign: "right" }}>
                <span style={{ fontSize: "18px", fontWeight: 800, color: "#059669" }}>
                  {formatINR(activeOrder.riderBaseFee + activeOrder.riderTip + activeOrder.riderBonus)}
                </span>
                <small style={{ display: "block", color: "#64748b" }}>Your Trip Payout</small>
              </div>
            </div>

            <div style={{ padding: "16px 0 0" }}>
              {/* Pickup Stage Card */}
              <div
                style={{
                  padding: "14px",
                  background: activeOrder.deliveryStatus === "assigned" || activeOrder.deliveryStatus === "reached_kitchen" ? "#f0fdf4" : "#f8fafc",
                  border: "1px solid #e2e8f0",
                  borderRadius: "10px",
                  marginBottom: "14px",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "6px" }}>
                  <div>
                    <span style={{ fontSize: "11px", fontWeight: 700, color: "#059669", textTransform: "uppercase" }}>
                      1. Kitchen Pickup
                    </span>
                    <h4 style={{ margin: "2px 0 0", fontSize: "15px", color: "#0f172a" }}>
                      {activeOrder.shopName}
                    </h4>
                    <p style={{ margin: 0, fontSize: "12.5px", color: "#64748b" }}>{activeOrder.shopAddress}</p>
                  </div>
                  {activeOrder.shopPhone && (
                    <a
                      href={`tel:${activeOrder.shopPhone}`}
                      className="hh-btn hh-btn--xs hh-btn--ghost"
                      style={{ textDecoration: "none" }}
                    >
                      📞 Call Kitchen
                    </a>
                  )}
                </div>

                {/* Pickup OTP Display for Kitchen Verification */}
                <div
                  style={{
                    padding: "8px 12px",
                    background: "#ffffff",
                    borderRadius: "8px",
                    border: "1px dashed #059669",
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    marginTop: "10px",
                  }}
                >
                  <span style={{ fontSize: "12px", color: "#065f46", fontWeight: 600 }}>
                    Pickup Verification OTP (Show to Kitchen):
                  </span>
                  <strong style={{ fontSize: "18px", letterSpacing: "0.15em", color: "#059669" }}>
                    {activeOrder.pickupOtp || "Not available"}
                  </strong>
                </div>

                {/* Pickup Actions */}
                <div style={{ marginTop: "12px", display: "flex", gap: "8px" }}>
                  {activeOrder.deliveryStatus === "assigned" && (
                    <button
                      type="button"
                      className="hh-btn hh-btn--primary"
                      style={{ flex: 1 }}
                      disabled={busy}
                      onClick={() => void handleAdvance("reached_kitchen")}
                    >
                      Reached Kitchen
                    </button>
                  )}
                  {activeOrder.deliveryStatus === "reached_kitchen" && (
                    <button
                      type="button"
                      className="hh-btn hh-btn--primary"
                      style={{ flex: 1 }}
                      disabled={busy}
                      onClick={() => void handleAdvance("picked_up")}
                    >
                      Confirm Pickup (Order in Hand)
                    </button>
                  )}
                </div>
              </div>

              {/* Customer Drop-off Stage Card */}
              <div
                style={{
                  padding: "14px",
                  background: activeOrder.deliveryStatus === "picked_up" || activeOrder.deliveryStatus === "out_for_delivery" ? "#eff6ff" : "#f8fafc",
                  border: "1px solid #e2e8f0",
                  borderRadius: "10px",
                  marginBottom: "16px",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "6px" }}>
                  <div>
                    <span style={{ fontSize: "11px", fontWeight: 700, color: "#2563eb", textTransform: "uppercase" }}>
                      2. Customer Drop-off
                    </span>
                    <h4 style={{ margin: "2px 0 0", fontSize: "15px", color: "#0f172a" }}>
                      {activeOrder.customerName}
                    </h4>
                    <p style={{ margin: 0, fontSize: "12.5px", color: "#64748b" }}>{activeOrder.customerAddress}</p>
                  </div>
                  {activeOrder.customerPhone && (
                    <a
                      href={`tel:${activeOrder.customerPhone}`}
                      className="hh-btn hh-btn--xs hh-btn--ghost"
                      style={{ textDecoration: "none" }}
                    >
                      📞 Call Customer
                    </a>
                  )}
                </div>

                <div style={{ fontSize: "12.5px", color: "#334155", margin: "8px 0" }}>
                  <strong>Items:</strong> {activeOrder.itemsSummary}
                </div>

                {activeOrder.specialInstructions && (
                  <div style={{ fontSize: "12px", color: "#b45309", background: "#fffbeb", padding: "6px 10px", borderRadius: "6px", marginBottom: "10px" }}>
                    <strong>Note:</strong> {activeOrder.specialInstructions}
                  </div>
                )}

                {/* Drop-off Actions */}
                <div style={{ marginTop: "12px", display: "flex", gap: "8px" }}>
                  {activeOrder.deliveryStatus === "picked_up" && (
                    <button
                      type="button"
                      className="hh-btn hh-btn--primary"
                      style={{ flex: 1 }}
                      disabled={busy}
                      onClick={() => void handleAdvance("out_for_delivery")}
                    >
                      Start Out for Delivery &rarr;
                    </button>
                  )}
                  {activeOrder.deliveryStatus === "out_for_delivery" && (
                    <button
                      type="button"
                      className="hh-btn hh-btn--success"
                      style={{ flex: 1, padding: "12px", fontWeight: 700 }}
                      disabled={busy}
                      onClick={() => handleOpenDeliveryOtp(activeOrder.id)}
                    >
                      Complete Delivery (Verify 4-Digit OTP)
                    </button>
                  )}
                </div>
              </div>
            </div>
          </section>
        )}

        {/* Right: Interactive Route Map with ETA and smoothed Speed */}
        {activeOrder && (
          <section className="shopx-card" style={{ padding: 0, overflow: "hidden" }}>
            <InteractiveRouteMap
              riderLat={currentLat}
              riderLng={currentLng}
              kitchenLat={activeOrder.shopLat}
              kitchenLng={activeOrder.shopLng}
              kitchenName={activeOrder.shopName}
              customerLat={activeOrder.customerLat}
              customerLng={activeOrder.customerLng}
              customerName={activeOrder.customerName}
              smoothedEtaMins={telemetry.etaMins}
              remainingDistanceKm={activeOrder.distanceKm}
              speedKmh={telemetry.smoothedSpeedKmh}
              height={440}
            />
          </section>
        )}
      </div>

      {/* Customer 4-Digit OTP Proof-of-Delivery Modal */}
      {otpModalOpen && (
        <div className="admin-modal-layer">
          <div className="admin-modal-box" style={{ maxWidth: "420px" }}>
            <div className="admin-modal-head">
              <h3>Customer Delivery Verification</h3>
              <button type="button" className="hh-icon-btn" onClick={() => setOtpModalOpen(false)}>
                <Icon name="close" size={16} />
              </button>
            </div>
            <form onSubmit={handleVerifyDeliveryOtp}>
              <div className="admin-modal-body" style={{ textAlign: "center" }}>
                <p style={{ margin: "0 0 16px", fontSize: "13px", color: "#64748b" }}>
                  Ask the customer for the 4-digit Delivery OTP sent to their phone to complete this order.
                </p>

                <input
                  type="text"
                  maxLength={4}
                  autoFocus
                  required
                  placeholder="• • • •"
                  value={enteredOtp}
                  onChange={(e) => setEnteredOtp(e.target.value.replace(/\D/g, ""))}
                  style={{
                    width: "160px",
                    margin: "0 auto 12px",
                    textAlign: "center",
                    fontSize: "28px",
                    letterSpacing: "0.3em",
                    padding: "8px 12px",
                    borderRadius: "10px",
                    border: "2px solid #059669",
                  }}
                />

                {otpError && (
                  <div style={{ color: "#dc2626", fontSize: "12.5px", fontWeight: 600, marginBottom: "12px" }}>
                    {otpError}
                  </div>
                )}
              </div>
              <div className="admin-modal-foot">
                <button type="button" className="hh-btn hh-btn--ghost" onClick={() => setOtpModalOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="hh-btn hh-btn--primary" disabled={busy || enteredOtp.length !== 4}>
                  {busy ? "Verifying..." : "Verify & Complete Delivery"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
