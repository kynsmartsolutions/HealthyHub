import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import type { CSSProperties } from "react";
import {
  GoogleMapsError,
  DEFAULT_MAP_CENTER,
  isGoogleMapsConfigured,
  loadGoogleMaps,
  onGoogleMapsAuthFailure,
  type LatLngLiteral,
} from "../../lib/googleMaps";

export interface GoogleMapMarker {
  id: string;
  position: LatLngLiteral;
  title?: string;
  subtitle?: string;
  color?: string;
  kind?: "shop" | "rider" | "customer" | "partner" | "default";
  selected?: boolean;
  draggable?: boolean;
}

export interface GoogleMapPolyline {
  id: string;
  path: LatLngLiteral[];
  color?: string;
  opacity?: number;
  weight?: number;
  dashed?: boolean;
}

export interface GoogleMapHandle {
  fitBounds: (padding?: number) => void;
  panTo: (point: LatLngLiteral) => void;
  setCenter: (point: LatLngLiteral, zoom?: number) => void;
  getMap: () => google.maps.Map | null;
}

export interface GoogleMapProps {
  center?: LatLngLiteral;
  zoom?: number;
  markers?: GoogleMapMarker[];
  polylines?: GoogleMapPolyline[];
  height?: number | string;
  style?: CSSProperties;
  className?: string;
  fitToMarkers?: boolean;
  fitPadding?: number;
  selectedMarkerId?: string | null;
  onMarkerClick?: (marker: GoogleMapMarker) => void;
  onMapClick?: (point: LatLngLiteral) => void;
  onMarkerDragEnd?: (marker: GoogleMapMarker, point: LatLngLiteral) => void;
  interactive?: boolean;
  showControls?: boolean;
  loadingMessage?: string;
  emptyMessage?: string;
}

const MARKER_COLORS: Record<NonNullable<GoogleMapMarker["kind"]>, string> = {
  shop: "#047857",
  rider: "#2563eb",
  customer: "#ea580c",
  partner: "#7c3aed",
  default: "#475569",
};

function markerIcon(color: string, selected: boolean) {
  const size = selected ? 44 : 36;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 48 48">
    <path d="M24 2C14.6 2 7 9.6 7 19c0 12.4 17 27 17 27s17-14.6 17-27C41 9.6 33.4 2 24 2z" fill="${color}" stroke="#ffffff" stroke-width="3"/>
    <circle cx="24" cy="19" r="7" fill="#ffffff"/>
  </svg>`;
  return {
    url: `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`,
    scaledSize: new google.maps.Size(size, size),
    anchor: new google.maps.Point(size / 2, size),
  };
}

function toLiteral(point: google.maps.LatLng | google.maps.LatLngLiteral): LatLngLiteral {
  if (point instanceof google.maps.LatLng) return { lat: point.lat(), lng: point.lng() };
  return { lat: point.lat, lng: point.lng };
}

const GoogleMapInner = forwardRef<GoogleMapHandle, GoogleMapProps>(function GoogleMapInner(
  {
    center = DEFAULT_MAP_CENTER,
    zoom = 13,
    markers = [],
    polylines = [],
    height = 420,
    style,
    className,
    fitToMarkers = false,
    fitPadding = 56,
    selectedMarkerId,
    onMarkerClick,
    onMapClick,
    onMarkerDragEnd,
    interactive = true,
    showControls = true,
    loadingMessage = "Loading Google Maps…",
    emptyMessage = "No mappable locations yet.",
  },
  ref,
) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<google.maps.Map | null>(null);
  const markerRefs = useRef<Map<string, google.maps.Marker>>(new Map());
  const polylineRefs = useRef<Map<string, google.maps.Polyline>>(new Map());
  const fittedMarkerIdsRef = useRef("");
  const fittedPolylineIdsRef = useRef("");
  const initialCenterRef = useRef(center);
  const initialZoomRef = useRef(zoom);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const onMarkerClickRef = useRef(onMarkerClick);
  const onMapClickRef = useRef(onMapClick);
  const onMarkerDragEndRef = useRef(onMarkerDragEnd);

  onMarkerClickRef.current = onMarkerClick;
  onMapClickRef.current = onMapClick;
  onMarkerDragEndRef.current = onMarkerDragEnd;

  useEffect(() => {
    if (!isGoogleMapsConfigured()) {
      setStatus("error");
      setErrorMessage(
        "Google Maps is not configured. Add VITE_GOOGLE_MAPS_API_KEY to your environment and restart the dev server.",
      );
      return;
    }

    let alive = true;
    const unsubscribe = onGoogleMapsAuthFailure((message) => {
      if (alive) {
        setStatus("error");
        setErrorMessage(message);
      }
    });

    loadGoogleMaps()
      .then((googleMaps) => {
        if (!alive || !containerRef.current) return;
        const map = new googleMaps.maps.Map(containerRef.current, {
          center: initialCenterRef.current,
          zoom: initialZoomRef.current,
          disableDefaultUI: !showControls,
          zoomControl: showControls,
          mapTypeControl: false,
          streetViewControl: false,
          fullscreenControl: showControls,
          clickableIcons: false,
          gestureHandling: interactive ? "auto" : "none",
          draggable: interactive,
          scrollwheel: interactive,
          disableDoubleClickZoom: !interactive,
          styles: [
            { featureType: "poi", elementType: "labels", stylers: [{ visibility: "off" }] },
            { featureType: "transit", elementType: "labels", stylers: [{ visibility: "off" }] },
          ],
        });
        mapRef.current = map;
        map.addListener("click", (event: google.maps.MapMouseEvent) => {
          if (event.latLng) onMapClickRef.current?.(toLiteral(event.latLng));
        });
        setStatus("ready");
      })
      .catch((error) => {
        if (!alive) return;
        setStatus("error");
        setErrorMessage(
          error instanceof GoogleMapsError ? error.message : "Google Maps could not be loaded.",
        );
      });

    return () => {
      alive = false;
      unsubscribe();
      markerRefs.current.forEach((marker) => marker.setMap(null));
      markerRefs.current.clear();
      polylineRefs.current.forEach((polyline) => polyline.setMap(null));
      polylineRefs.current.clear();
      mapRef.current = null;
    };
  }, [interactive, showControls]);

  useEffect(() => {
    if (!mapRef.current || status !== "ready" || fitToMarkers) return;
    mapRef.current.setCenter(center);
    mapRef.current.setZoom(zoom);
  }, [center.lat, center.lng, zoom, status, fitToMarkers]);

  useEffect(() => {
    if (!mapRef.current || status !== "ready") return;
    const observer = new ResizeObserver(() => {
      if (!mapRef.current || !containerRef.current) return;
      google.maps.event.trigger(mapRef.current, "resize");
      if (fitToMarkers) fitMapToContent();
    });
    if (containerRef.current) observer.observe(containerRef.current);
    return () => observer.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, fitToMarkers]);

  const fitMapToContent = () => {
    const map = mapRef.current;
    if (!map) return;
    const points: LatLngLiteral[] = [];
    markers.forEach((marker) => points.push(marker.position));
    polylines.forEach((polyline) => points.push(...polyline.path));
    if (points.length === 0) return;
    if (points.length === 1) {
      map.setCenter(points[0]);
      map.setZoom(Math.max(map.getZoom() || 13, 15));
      return;
    }
    const bounds = new google.maps.LatLngBounds();
    points.forEach((point) => bounds.extend(point));
    map.fitBounds(bounds, fitPadding);
  };

  useEffect(() => {
    if (!mapRef.current || status !== "ready") return;
    const nextIds = new Set(markers.map((marker) => marker.id));

    markerRefs.current.forEach((marker, id) => {
      if (!nextIds.has(id)) {
        marker.setMap(null);
        markerRefs.current.delete(id);
      }
    });

    markers.forEach((marker) => {
      const selected = marker.selected || selectedMarkerId === marker.id;
      const color = marker.color || MARKER_COLORS[marker.kind || "default"];
      const existing = markerRefs.current.get(marker.id);
      if (existing) {
        existing.setPosition(marker.position);
        existing.setIcon(markerIcon(color, selected));
        existing.setTitle(marker.title || "");
        existing.setDraggable(Boolean(marker.draggable));
        return;
      }
      const created = new google.maps.Marker({
        map: mapRef.current,
        position: marker.position,
        title: marker.title || "",
        icon: markerIcon(color, selected),
        draggable: Boolean(marker.draggable),
        animation: google.maps.Animation.DROP,
        zIndex: selected ? 1000 : marker.kind === "rider" ? 500 : 100,
      });
      created.addListener("click", () => onMarkerClickRef.current?.(marker));
      created.addListener("dragend", (event: google.maps.MapMouseEvent) => {
        if (event.latLng) onMarkerDragEndRef.current?.(marker, toLiteral(event.latLng));
      });
      markerRefs.current.set(marker.id, created);
    });

    if (fitToMarkers) {
      const signature = markers.map((marker) => marker.id).sort().join("|");
      if (signature !== fittedMarkerIdsRef.current) {
        fittedMarkerIdsRef.current = signature;
        fitMapToContent();
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [markers, selectedMarkerId, status, fitToMarkers, fitPadding]);

  useEffect(() => {
    if (!mapRef.current || status !== "ready") return;
    const nextIds = new Set(polylines.map((polyline) => polyline.id));
    polylineRefs.current.forEach((polyline, id) => {
      if (!nextIds.has(id)) {
        polyline.setMap(null);
        polylineRefs.current.delete(id);
      }
    });

    polylines.forEach((polyline) => {
      const options: google.maps.PolylineOptions = {
        path: polyline.path,
        strokeColor: polyline.color || "#2563eb",
        strokeOpacity: polyline.opacity ?? 0.9,
        strokeWeight: polyline.weight ?? 5,
        zIndex: 50,
      };
      if (polyline.dashed) {
        options.icons = [
          {
            icon: { path: "M 0,-1 0,1", strokeOpacity: 1, scale: 4 },
            offset: "0",
            repeat: "14px",
          },
        ];
      }
      const existing = polylineRefs.current.get(polyline.id);
      if (existing) {
        existing.setOptions(options);
        return;
      }
      polylineRefs.current.set(polyline.id, new google.maps.Polyline({ ...options, map: mapRef.current }));
    });

    if (fitToMarkers) {
      const signature = polylines.map((polyline) => polyline.id).sort().join("|");
      if (signature !== fittedPolylineIdsRef.current) {
        fittedPolylineIdsRef.current = signature;
        fitMapToContent();
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [polylines, status, fitToMarkers, fitPadding]);

  useImperativeHandle(
    ref,
    () => ({
      fitBounds: (padding = 56) => {
        const map = mapRef.current;
        if (!map) return;
        const points = markers.map((marker) => marker.position);
        if (points.length === 0) return;
        if (points.length === 1) {
          map.setCenter(points[0]);
          map.setZoom(15);
          return;
        }
        const bounds = new google.maps.LatLngBounds();
        points.forEach((point) => bounds.extend(point));
        map.fitBounds(bounds, padding);
      },
      panTo: (point) => mapRef.current?.panTo(point),
      setCenter: (point, nextZoom) => {
        mapRef.current?.setCenter(point);
        if (nextZoom != null) mapRef.current?.setZoom(nextZoom);
      },
      getMap: () => mapRef.current,
    }),
    [markers],
  );

  return (
    <div
      className={className}
      style={{
        position: "relative",
        width: "100%",
        height,
        borderRadius: 16,
        overflow: "hidden",
        background: "#e2e8f0",
        ...style,
      }}
    >
      <div ref={containerRef} style={{ position: "absolute", inset: 0 }} />
      {status !== "ready" && (
        <div
          style={{
            position: "absolute",
            inset: 0,
            display: "grid",
            placeItems: "center",
            padding: "1.25rem",
            background: status === "error" ? "#fff7ed" : "#f8fafc",
            textAlign: "center",
          }}
        >
          <div style={{ maxWidth: 420 }}>
            <strong style={{ display: "block", color: status === "error" ? "#9a3412" : "#0f172a", marginBottom: 6 }}>
              {status === "error" ? "Map unavailable" : loadingMessage}
            </strong>
            <p style={{ margin: 0, color: "#64748b", fontSize: "0.82rem", lineHeight: 1.5 }}>
              {status === "error" ? errorMessage : "Preparing the live map and markers."}
            </p>
          </div>
        </div>
      )}
      {status === "ready" && markers.length === 0 && polylines.length === 0 && (
        <div
          style={{
            position: "absolute",
            left: 12,
            right: 12,
            bottom: 12,
            padding: "0.6rem 0.8rem",
            borderRadius: 10,
            background: "rgba(15, 23, 42, 0.82)",
            color: "#e2e8f0",
            fontSize: "0.75rem",
            textAlign: "center",
          }}
        >
          {emptyMessage}
        </div>
      )}
    </div>
  );
});

export const GoogleMap = GoogleMapInner;
