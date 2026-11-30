import { useMemo, useState } from "react";
import { GoogleMap, type GoogleMapMarker, type GoogleMapPolyline } from "../maps/GoogleMap";
import { isGoogleMapsConfigured, type LatLngLiteral } from "../../lib/googleMaps";
import { Icon } from "../../pages/portal/shop/ui";

export interface InteractiveRouteMapProps {
  riderLat: number;
  riderLng: number;
  riderName?: string;
  kitchenLat?: number;
  kitchenLng?: number;
  kitchenName?: string;
  customerLat?: number;
  customerLng?: number;
  customerName?: string;
  waypoints?: Array<{ lat: number; lng: number; label: string; kind: "pickup" | "dropoff" }>;
  height?: number | string;
  smoothedEtaMins?: number;
  remainingDistanceKm?: number;
  speedKmh?: number;
}

export function InteractiveRouteMap({
  riderLat,
  riderLng,
  riderName = "Rider (You)",
  kitchenLat,
  kitchenLng,
  kitchenName = "Kitchen Pickup",
  customerLat,
  customerLng,
  customerName = "Customer Drop-off",
  waypoints = [],
  height = 380,
  smoothedEtaMins,
  remainingDistanceKm,
  speedKmh,
}: InteractiveRouteMapProps) {
  const hasGoogleMaps = isGoogleMapsConfigured();
  const [zoomLevel, setZoomLevel] = useState(1);

  // External Google Maps Navigation Deep-Link
  const externalNavUrl = useMemo(() => {
    const origin = `${riderLat},${riderLng}`;
    const dest = customerLat && customerLng ? `${customerLat},${customerLng}` : `${kitchenLat || riderLat},${kitchenLng || riderLng}`;
    let url = `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(origin)}&destination=${encodeURIComponent(dest)}&travelmode=two_wheeler`;
    if (kitchenLat && kitchenLng && customerLat && customerLng) {
      url += `&waypoints=${encodeURIComponent(`${kitchenLat},${kitchenLng}`)}`;
    }
    return url;
  }, [riderLat, riderLng, kitchenLat, kitchenLng, customerLat, customerLng]);

  // Google Maps Markers & Polylines
  const googleMarkers = useMemo<GoogleMapMarker[]>(() => {
    const list: GoogleMapMarker[] = [
      {
        id: "rider",
        position: { lat: riderLat, lng: riderLng },
        title: riderName,
        subtitle: speedKmh ? `${speedKmh} km/h` : "Current GPS location",
        kind: "rider",
        selected: true,
      },
    ];

    if (kitchenLat && kitchenLng) {
      list.push({
        id: "kitchen",
        position: { lat: kitchenLat, lng: kitchenLng },
        title: kitchenName,
        kind: "shop",
      });
    }

    if (customerLat && customerLng) {
      list.push({
        id: "customer",
        position: { lat: customerLat, lng: customerLng },
        title: customerName,
        kind: "customer",
      });
    }

    waypoints.forEach((wp, idx) => {
      list.push({
        id: `wp-${idx}`,
        position: { lat: wp.lat, lng: wp.lng },
        title: wp.label,
        kind: wp.kind === "pickup" ? "shop" : "customer",
      });
    });

    return list;
  }, [riderLat, riderLng, riderName, kitchenLat, kitchenLng, kitchenName, customerLat, customerLng, customerName, waypoints, speedKmh]);

  const googlePolylines = useMemo<GoogleMapPolyline[]>(() => {
    const path: LatLngLiteral[] = [{ lat: riderLat, lng: riderLng }];
    if (kitchenLat && kitchenLng) path.push({ lat: kitchenLat, lng: kitchenLng });
    waypoints.forEach((wp) => path.push({ lat: wp.lat, lng: wp.lng }));
    if (customerLat && customerLng) path.push({ lat: customerLat, lng: customerLng });

    return [
      {
        id: "active-route",
        path,
        color: "#059669",
        weight: 4,
        opacity: 0.9,
      },
    ];
  }, [riderLat, riderLng, kitchenLat, kitchenLng, waypoints, customerLat, customerLng]);

  // SVG Fallback Coordinate Projection
  const svgProjection = useMemo(() => {
    const allPoints = [
      { lat: riderLat, lng: riderLng },
      ...(kitchenLat && kitchenLng ? [{ lat: kitchenLat, lng: kitchenLng }] : []),
      ...(customerLat && customerLng ? [{ lat: customerLat, lng: customerLng }] : []),
      ...waypoints.map((w) => ({ lat: w.lat, lng: w.lng })),
    ];

    let minLat = Math.min(...allPoints.map((p) => p.lat));
    let maxLat = Math.max(...allPoints.map((p) => p.lat));
    let minLng = Math.min(...allPoints.map((p) => p.lng));
    let maxLng = Math.max(...allPoints.map((p) => p.lng));

    // Pad bounding box
    const padLat = Math.max(0.005, (maxLat - minLat) * 0.2);
    const padLng = Math.max(0.005, (maxLng - minLng) * 0.2);
    minLat -= padLat;
    maxLat += padLat;
    minLng -= padLng;
    maxLng += padLng;

    const width = 640;
    const height = 340;

    const project = (lat: number, lng: number) => {
      const x = ((lng - minLng) / (maxLng - minLng || 0.01)) * width;
      const y = height - ((lat - minLat) / (maxLat - minLat || 0.01)) * height;
      return { x, y };
    };

    const riderPt = project(riderLat, riderLng);
    const kitchenPt = kitchenLat && kitchenLng ? project(kitchenLat, kitchenLng) : null;
    const customerPt = customerLat && customerLng ? project(customerLat, customerLng) : null;

    let polyPath = `M ${riderPt.x} ${riderPt.y}`;
    if (kitchenPt) polyPath += ` L ${kitchenPt.x} ${kitchenPt.y}`;
    waypoints.forEach((wp) => {
      const p = project(wp.lat, wp.lng);
      polyPath += ` L ${p.x} ${p.y}`;
    });
    if (customerPt) polyPath += ` L ${customerPt.x} ${customerPt.y}`;

    return { width, height, riderPt, kitchenPt, customerPt, polyPath };
  }, [riderLat, riderLng, kitchenLat, kitchenLng, customerLat, customerLng, waypoints]);

  return (
    <div
      className="interactive-route-map-container"
      style={{
        position: "relative",
        borderRadius: "14px",
        overflow: "hidden",
        border: "1px solid #cbd5e1",
        background: "#0f172a",
        height: typeof height === "number" ? `${height}px` : height,
      }}
    >
      {/* HUD Telemetry Overlay */}
      <div
        style={{
          position: "absolute",
          top: "12px",
          left: "12px",
          zIndex: 10,
          background: "rgba(15, 23, 42, 0.88)",
          backdropFilter: "blur(8px)",
          border: "1px solid rgba(255, 255, 255, 0.12)",
          borderRadius: "10px",
          padding: "8px 14px",
          display: "flex",
          gap: "14px",
          alignItems: "center",
          color: "#fff",
        }}
      >
        <div>
          <span style={{ fontSize: "10px", color: "#94a3b8", display: "block", textTransform: "uppercase", fontWeight: 700 }}>
            Live ETA
          </span>
          <strong style={{ fontSize: "15px", color: "#10b981" }}>
            {smoothedEtaMins ? `~${smoothedEtaMins} mins` : "14 mins"}
          </strong>
        </div>

        {remainingDistanceKm != null && (
          <div style={{ borderLeft: "1px solid rgba(255,255,255,0.15)", paddingLeft: "12px" }}>
            <span style={{ fontSize: "10px", color: "#94a3b8", display: "block", textTransform: "uppercase", fontWeight: 700 }}>
              Distance
            </span>
            <strong style={{ fontSize: "14px", color: "#38bdf8" }}>
              {remainingDistanceKm.toFixed(1)} km
            </strong>
          </div>
        )}

        {speedKmh != null && (
          <div style={{ borderLeft: "1px solid rgba(255,255,255,0.15)", paddingLeft: "12px" }}>
            <span style={{ fontSize: "10px", color: "#94a3b8", display: "block", textTransform: "uppercase", fontWeight: 700 }}>
              GPS Speed
            </span>
            <strong style={{ fontSize: "14px", color: "#facc15" }}>
              {speedKmh} km/h
            </strong>
          </div>
        )}
      </div>

      {/* Top Right Quick Actions: Open in Google Maps Navigation */}
      <div
        style={{
          position: "absolute",
          top: "12px",
          right: "12px",
          zIndex: 10,
          display: "flex",
          gap: "8px",
        }}
      >
        <a
          href={externalNavUrl}
          target="_blank"
          rel="noopener noreferrer"
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "6px",
            background: "#059669",
            color: "#ffffff",
            padding: "8px 12px",
            borderRadius: "8px",
            fontSize: "12px",
            fontWeight: 700,
            textDecoration: "none",
            boxShadow: "0 4px 12px rgba(5, 150, 105, 0.4)",
          }}
          title="Open directions in official Google Maps app"
        >
          <Icon name="location" size={14} /> Open in Google Maps
        </a>
      </div>

      {/* Primary Google Maps Tile Rendering or SVG Fallback */}
      {hasGoogleMaps ? (
        <GoogleMap
          center={{ lat: riderLat, lng: riderLng }}
          markers={googleMarkers}
          polylines={googlePolylines}
          fitToMarkers={true}
          height="100%"
          style={{ height: "100%", width: "100%" }}
        />
      ) : (
        /* Standalone Vector SVG Map Fallback */
        <div style={{ width: "100%", height: "100%", position: "relative", background: "radial-gradient(circle at 50% 50%, #1e293b 0%, #0f172a 100%)" }}>
          <svg
            viewBox={`0 0 ${svgProjection.width} ${svgProjection.height}`}
            style={{ width: "100%", height: "100%", transform: `scale(${zoomLevel})`, transition: "transform 0.2s" }}
          >
            {/* Grid Lines */}
            <defs>
              <pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse">
                <path d="M 40 0 L 0 0 0 40" fill="none" stroke="rgba(255,255,255,0.04)" strokeWidth="1" />
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill="url(#grid)" />

            {/* Route Polyline with subtle glow */}
            <path
              d={svgProjection.polyPath}
              fill="none"
              stroke="#059669"
              strokeWidth="5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d={svgProjection.polyPath}
              fill="none"
              stroke="#34d399"
              strokeWidth="2"
              strokeDasharray="6 6"
              strokeLinecap="round"
            />

            {/* Kitchen Landmark */}
            {svgProjection.kitchenPt && (
              <g transform={`translate(${svgProjection.kitchenPt.x}, ${svgProjection.kitchenPt.y})`}>
                <circle r="14" fill="#047857" stroke="#fff" strokeWidth="2.5" />
                <text textAnchor="middle" dy="4" fill="#fff" fontSize="10" fontWeight="bold">🍳</text>
                <text x="0" y="24" fill="#6ee7b7" fontSize="10" fontWeight="bold" textAnchor="middle">
                  {kitchenName}
                </text>
              </g>
            )}

            {/* Customer Drop-off */}
            {svgProjection.customerPt && (
              <g transform={`translate(${svgProjection.customerPt.x}, ${svgProjection.customerPt.y})`}>
                <circle r="14" fill="#ea580c" stroke="#fff" strokeWidth="2.5" />
                <text textAnchor="middle" dy="4" fill="#fff" fontSize="10" fontWeight="bold">🏠</text>
                <text x="0" y="24" fill="#fdba74" fontSize="10" fontWeight="bold" textAnchor="middle">
                  {customerName}
                </text>
              </g>
            )}

            {/* Rider Pin with Radar Pulse */}
            <g transform={`translate(${svgProjection.riderPt.x}, ${svgProjection.riderPt.y})`}>
              <circle r="22" fill="none" stroke="#38bdf8" strokeWidth="2" opacity="0.4">
                <animate attributeName="r" values="12;26;12" dur="2s" repeatCount="indefinite" />
                <animate attributeName="opacity" values="0.8;0.1;0.8" dur="2s" repeatCount="indefinite" />
              </circle>
              <circle r="14" fill="#2563eb" stroke="#ffffff" strokeWidth="3" />
              <text textAnchor="middle" dy="4" fill="#fff" fontSize="11" fontWeight="bold">🛵</text>
              <text x="0" y="-18" fill="#93c5fd" fontSize="10" fontWeight="bold" textAnchor="middle">
                {riderName}
              </text>
            </g>
          </svg>

          {/* Zoom controls */}
          <div style={{ position: "absolute", bottom: "14px", right: "14px", display: "flex", flexDirection: "column", gap: "6px" }}>
            <button
              type="button"
              onClick={() => setZoomLevel((z) => Math.min(2, z + 0.2))}
              style={{ width: "32px", height: "32px", borderRadius: "8px", background: "rgba(15,23,42,0.85)", color: "#fff", border: "1px solid rgba(255,255,255,0.2)", cursor: "pointer", fontWeight: "bold" }}
            >
              +
            </button>
            <button
              type="button"
              onClick={() => setZoomLevel((z) => Math.max(0.8, z - 0.2))}
              style={{ width: "32px", height: "32px", borderRadius: "8px", background: "rgba(15,23,42,0.85)", color: "#fff", border: "1px solid rgba(255,255,255,0.2)", cursor: "pointer", fontWeight: "bold" }}
            >
              -
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
