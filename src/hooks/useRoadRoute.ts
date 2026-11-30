import { useEffect, useState } from "react";
import { fetchRoadRoute, type RoadRoute, type RoutePoint } from "../lib/osrm";

export interface UseRoadRouteResult {
  route: RoadRoute | null;
  loading: boolean;
}

export function useRoadRoute(points: RoutePoint[]): UseRoadRouteResult {
  const signature = points
    .map((point) => `${point.lat.toFixed(5)},${point.lng.toFixed(5)}`)
    .join(";");
  const [route, setRoute] = useState<RoadRoute | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!signature) {
      setRoute(null);
      setLoading(false);
      return;
    }

    const controller = new AbortController();
    setLoading(true);
    fetchRoadRoute(points, controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) setRoute(result);
      })
      .catch(() => {
        if (!controller.signal.aborted) setRoute(null);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [signature]);

  return { route, loading };
}
