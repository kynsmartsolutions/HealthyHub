export interface RoutePoint {
  lat: number;
  lng: number;
}

export interface RoadRoute {
  path: RoutePoint[];
  distanceKm: number;
  durationMins: number;
  source: "osrm" | "fallback";
}

interface OsrmResponse {
  code?: string;
  routes?: Array<{
    distance?: number;
    duration?: number;
    geometry?: { coordinates?: number[][] };
  }>;
}

const routeCache = new Map<string, RoadRoute>();
const OSRM_BASE_URL =
  (import.meta.env.VITE_OSRM_URL as string | undefined)?.replace(/\/$/, "") ||
  "https://router.project-osrm.org";

function routeKey(points: RoutePoint[]): string {
  return points.map((point) => `${point.lat.toFixed(5)},${point.lng.toFixed(5)}`).join(";");
}

function haversineKm(a: RoutePoint, b: RoutePoint): number {
  const rad = (value: number) => (value * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const lat1 = rad(a.lat);
  const lat2 = rad(b.lat);
  const value =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 6371.0088 * 2 * Math.atan2(Math.sqrt(value), Math.sqrt(1 - value));
}

function fallbackRoute(points: RoutePoint[]): RoadRoute {
  let distanceKm = 0;
  for (let index = 1; index < points.length; index += 1) {
    distanceKm += haversineKm(points[index - 1], points[index]);
  }
  const roadDistanceKm = distanceKm * 1.22;
  return {
    path: points,
    distanceKm: Number(roadDistanceKm.toFixed(1)),
    durationMins: Math.max(3, Math.round(roadDistanceKm * 4.5)),
    source: "fallback",
  };
}

export async function fetchRoadRoute(
  points: RoutePoint[],
  signal?: AbortSignal
): Promise<RoadRoute> {
  if (points.length < 2) {
    return { path: points, distanceKm: 0, durationMins: 0, source: "fallback" };
  }

  const key = routeKey(points);
  const cached = routeCache.get(key);
  if (cached) return cached;

  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 12000);
  const abort = () => controller.abort();
  signal?.addEventListener("abort", abort, { once: true });

  try {
    const coordinates = points
      .map((point) => `${point.lng.toFixed(6)},${point.lat.toFixed(6)}`)
      .join(";");
    const url = `${OSRM_BASE_URL}/route/v1/driving/${coordinates}?overview=full&geometries=geojson&steps=false&alternatives=false`;
    const response = await fetch(url, { signal: controller.signal });
    if (!response.ok) throw new Error(`OSRM request failed (${response.status})`);
    const body = (await response.json()) as OsrmResponse;
    const route = body.code === "Ok" ? body.routes?.[0] : undefined;
    if (!route?.geometry?.coordinates?.length) throw new Error("No OSRM route found");

    const path = route.geometry.coordinates
      .filter((pair) => pair.length >= 2)
      .map((pair) => ({ lat: pair[1], lng: pair[0] }));
    const result: RoadRoute = {
      path,
      distanceKm: Number(((route.distance || 0) / 1000).toFixed(1)),
      durationMins: Math.max(2, Math.round((route.duration || 0) / 60)),
      source: "osrm",
    };
    routeCache.set(key, result);
    return result;
  } catch (error) {
    if (signal?.aborted) throw error;
    return fallbackRoute(points);
  } finally {
    window.clearTimeout(timeout);
    signal?.removeEventListener("abort", abort);
  }
}
