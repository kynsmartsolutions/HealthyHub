import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { RoutePoint } from "../../lib/osrm";

interface LeafletRouteMapProps {
  rider: RoutePoint;
  pickup: RoutePoint;
  drop: RoutePoint;
  path: RoutePoint[];
  className?: string;
}

type MarkerKind = "rider" | "store" | "customer";

function makeIcon(kind: MarkerKind): L.DivIcon {
  const emoji = kind === "rider" ? "🛵" : kind === "store" ? "🏪" : "📍";
  return L.divIcon({
    className: `hh-map-icon hh-map-icon--${kind}`,
    html: `<span class="hh-map-icon__dot">${emoji}</span>`,
    iconSize: [38, 38],
    iconAnchor: [19, 19],
    popupAnchor: [0, -18],
  });
}

function popupNode(title: string, subtitle: string): HTMLElement {
  const wrapper = document.createElement("div");
  const heading = document.createElement("strong");
  heading.textContent = title;
  const detail = document.createElement("div");
  detail.textContent = subtitle;
  wrapper.append(heading, detail);
  return wrapper;
}

export function LeafletRouteMap({
  rider,
  pickup,
  drop,
  path,
  className,
}: LeafletRouteMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersRef = useRef<Partial<Record<MarkerKind, L.Marker>>>({});
  const polylineRef = useRef<L.Polyline | null>(null);
  const fitSignatureRef = useRef("");

  const pathSignature = path
    .map((point) => `${point.lat.toFixed(5)},${point.lng.toFixed(5)}`)
    .join(";");
  const pointSignature = [rider, pickup, drop]
    .map((point) => `${point.lat.toFixed(5)},${point.lng.toFixed(5)}`)
    .join(";");

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      zoomControl: false,
      attributionControl: true,
      scrollWheelZoom: false,
    }).setView([rider.lat, rider.lng], 14);

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      maxZoom: 19,
    }).addTo(map);

    mapRef.current = map;
    const observer = new ResizeObserver(() => map.invalidateSize());
    observer.observe(containerRef.current);

    return () => {
      observer.disconnect();
      map.remove();
      mapRef.current = null;
      markersRef.current = {};
      polylineRef.current = null;
      fitSignatureRef.current = "";
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const definitions: Array<{
      kind: MarkerKind;
      position: RoutePoint;
      title: string;
      subtitle: string;
    }> = [
      { kind: "rider", position: rider, title: "You are here", subtitle: "Delivery partner" },
      { kind: "store", position: pickup, title: "Pickup store", subtitle: "Collect the order here" },
      { kind: "customer", position: drop, title: "Customer drop", subtitle: "Deliver the order here" },
    ];

    definitions.forEach((definition) => {
      let marker = markersRef.current[definition.kind];
      if (!marker) {
        marker = L.marker([definition.position.lat, definition.position.lng], {
          icon: makeIcon(definition.kind),
          zIndexOffset: definition.kind === "rider" ? 1000 : 0,
        }).addTo(map);
        markersRef.current[definition.kind] = marker;
      }
      marker.setLatLng([definition.position.lat, definition.position.lng]);
      marker.setPopupContent(
        popupNode(definition.title, definition.subtitle)
      );
    });
  }, [rider.lat, rider.lng, pickup.lat, pickup.lng, drop.lat, drop.lng]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const latLngs = path.map((point) => [point.lat, point.lng] as [number, number]);
    if (!polylineRef.current) {
      polylineRef.current = L.polyline(latLngs, {
        color: "#10b981",
        weight: 5,
        opacity: 0.92,
        lineCap: "round",
        lineJoin: "round",
      }).addTo(map);
    } else {
      polylineRef.current.setLatLngs(latLngs);
    }

    const fitSignature = `${pathSignature}|${pointSignature}`;
    if (fitSignature !== fitSignatureRef.current && latLngs.length > 0) {
      fitSignatureRef.current = fitSignature;
      const bounds = L.latLngBounds([
        ...latLngs,
        [rider.lat, rider.lng],
        [pickup.lat, pickup.lng],
        [drop.lat, drop.lng],
      ]);
      map.fitBounds(bounds, { padding: [48, 48], maxZoom: 15 });
      window.setTimeout(() => map.invalidateSize(), 0);
    }
  }, [pathSignature, pointSignature, rider.lat, rider.lng, pickup.lat, pickup.lng, drop.lat, drop.lng]);

  return <div ref={containerRef} className={className} style={{ width: "100%", height: "100%" }} />;
}
