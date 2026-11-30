import { useMemo } from "react";
import { useDeliveryPortal } from "../../../context/DeliveryPortalContext";
import { LeafletRouteMap } from "../../../components/maps/LeafletRouteMap";
import { useRoadRoute } from "../../../hooks/useRoadRoute";
import type { RoutePoint } from "../../../lib/osrm";

export function DeliveryMapView() {
  const portal = useDeliveryPortal();
  const order = portal.activeOrder;

  const points = useMemo<RoutePoint[]>(() => {
    if (!order) return [];
    return [
      { lat: portal.currentLat, lng: portal.currentLng },
      { lat: order.shopLat, lng: order.shopLng },
      { lat: order.customerLat, lng: order.customerLng },
    ];
  }, [order, portal.currentLat, portal.currentLng]);

  const { route, loading } = useRoadRoute(points);

  const mapsUrl = useMemo(() => {
    if (!order) return "https://www.google.com/maps/";
    const origin = `${portal.currentLat},${portal.currentLng}`;
    const destination = `${order.customerLat},${order.customerLng}`;
    const waypoints = `${order.shopLat},${order.shopLng}`;
    return `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(origin)}&destination=${encodeURIComponent(destination)}&waypoints=${encodeURIComponent(waypoints)}&travelmode=two_wheeler`;
  }, [order, portal.currentLat, portal.currentLng]);

  if (!order) {
    return (
      <main className="delivery-main-content">
        <div className="delivery-empty-card">
          <div className="delivery-empty-icon">🧭</div>
          <h2>No Active Delivery</h2>
          <p>Accept an order in the Orders tab to see your live route with pickup and drop markers.</p>
          <button type="button" className="touch-btn btn-emerald" onClick={() => portal.switchTab("orders")}>
            Go to Orders
          </button>
        </div>
      </main>
    );
  }

  const etaMins = route?.durationMins || order.estimatedEtaMins;
  const distanceKm = route?.distanceKm || order.distanceKm;

  return (
    <div className="delivery-map-content">
      <div className="delivery-map-canvas">
        <LeafletRouteMap
          rider={{ lat: portal.currentLat, lng: portal.currentLng }}
          pickup={{ lat: order.shopLat, lng: order.shopLng }}
          drop={{ lat: order.customerLat, lng: order.customerLng }}
          path={route?.path || points}
        />
      </div>

      <div className="map-top-pill">
        <span className="map-eta-text">⏱️ ETA: {etaMins} mins • {distanceKm} km</span>
        <a className="map-external-link" href={mapsUrl} target="_blank" rel="noopener noreferrer">
          Google Maps ↗
        </a>
      </div>

      {loading && <div className="delivery-map-loading">Loading road route…</div>}

      <div className="map-bottom-sheet">
        <div className="delivery-map-customer-row">
          <div className="delivery-map-customer-copy">
            <span className="delivery-label">Deliver to</span>
            <strong>{order.customerName}</strong>
            <small>{order.customerAddress}</small>
          </div>
          <a className="delivery-map-call" href={`tel:${order.customerPhone}`} aria-label="Call Customer" title="Call Customer">
            📞
          </a>
        </div>

        <div className="delivery-step-chips">
          <span className={order.deliveryStatus === "assigned" ? "is-current" : "is-done"}>1 Arrived</span>
          <span className={order.deliveryStatus === "reached_kitchen" ? "is-current" : order.deliveryStatus === "assigned" ? "" : "is-done"}>2 Picked Up</span>
          <span className={order.deliveryStatus === "out_for_delivery" || order.deliveryStatus === "picked_up" ? "is-current" : ""}>3 Delivered</span>
        </div>

        <button
          type="button"
          className="touch-btn touch-btn-lg btn-emerald delivery-map-primary"
          onClick={() => void portal.advanceActiveOrder()}
          disabled={portal.busy}
        >
          {order.deliveryStatus === "assigned" || order.deliveryStatus === "unassigned"
            ? "🏪 Arrived at Store"
            : order.deliveryStatus === "reached_kitchen"
            ? "📦 Confirm Pickup"
            : "✓ Verify OTP & Mark Delivered"}
        </button>
      </div>
    </div>
  );
}
