/**
 * Weighted Directed Graph + Dijkstra & Precedence-Constrained 2-Opt TSP Multi-Stop Route Optimizer.
 * Computes optimal pickup-before-dropoff routes for batched deliveries.
 */

import { haversineDistanceKm } from "./spatialIndex";

export type DeliveryStopKind = "pickup" | "dropoff";

export interface DeliveryStop {
  id: string;
  orderId: string;
  kind: DeliveryStopKind;
  name: string;
  address: string;
  lat: number;
  lng: number;
  orderNumber: string;
  contactPhone?: string;
  itemsSummary?: string;
}

export interface RiderLocation {
  lat: number;
  lng: number;
  label?: string;
}

export interface OptimizedRouteResult {
  orderedStops: DeliveryStop[];
  totalDistanceKm: number;
  naiveDistanceKm: number;
  distanceSavedKm: number;
  percentageSaved: number;
  estimatedDurationMins: number;
}

/**
 * Weighted Graph implementation with Dijkstra's Shortest Path Algorithm.
 */
export class WeightedGraph {
  private adjacencyList: Map<string, { node: string; weight: number }[]> = new Map();

  public addNode(node: string): void {
    if (!this.adjacencyList.has(node)) {
      this.adjacencyList.set(node, []);
    }
  }

  public addEdge(from: string, to: string, weight: number, bidirectional: boolean = true): void {
    this.addNode(from);
    this.addNode(to);
    this.adjacencyList.get(from)!.push({ node: to, weight });
    if (bidirectional) {
      this.adjacencyList.get(to)!.push({ node: from, weight });
    }
  }

  public getNeighbors(node: string): { node: string; weight: number }[] {
    return this.adjacencyList.get(node) || [];
  }

  /**
   * Runs Dijkstra's algorithm to compute shortest paths from startNode to all reachable nodes.
   */
  public dijkstra(startNode: string): { distances: Map<string, number>; previous: Map<string, string | null> } {
    const distances = new Map<string, number>();
    const previous = new Map<string, string | null>();
    const unvisited = new Set<string>();

    for (const node of this.adjacencyList.keys()) {
      distances.set(node, node === startNode ? 0 : Infinity);
      previous.set(node, null);
      unvisited.add(node);
    }

    while (unvisited.size > 0) {
      // Find unvisited node with minimum distance
      let current: string | null = null;
      let minDistance = Infinity;

      for (const node of unvisited) {
        const d = distances.get(node) ?? Infinity;
        if (d < minDistance) {
          minDistance = d;
          current = node;
        }
      }

      if (!current || minDistance === Infinity) break;
      unvisited.delete(current);

      for (const neighbor of this.getNeighbors(current)) {
        if (!unvisited.has(neighbor.node)) continue;
        const alt = minDistance + neighbor.weight;
        if (alt < (distances.get(neighbor.node) ?? Infinity)) {
          distances.set(neighbor.node, alt);
          previous.set(neighbor.node, current);
        }
      }
    }

    return { distances, previous };
  }
}

/**
 * Precedence-Constrained Multi-Stop Route Optimizer.
 * Guarantees that for every order, pickup occurs strictly before dropoff.
 */
export class PrecedenceRouteOptimizer {
  /**
   * Computes the total distance along a tour starting from a rider's current location.
   */
  public static calculateTourDistance(rider: RiderLocation, stops: DeliveryStop[]): number {
    if (stops.length === 0) return 0;
    let total = haversineDistanceKm(rider.lat, rider.lng, stops[0].lat, stops[0].lng);
    for (let i = 0; i < stops.length - 1; i++) {
      total += haversineDistanceKm(stops[i].lat, stops[i].lng, stops[i + 1].lat, stops[i + 1].lng);
    }
    return total;
  }

  /**
   * Validates whether a candidate stop ordering satisfies the precedence constraint:
   * for each order present, its pickup must appear before its dropoff.
   */
  public static isPrecedenceValid(stops: DeliveryStop[]): boolean {
    const pickupIndices = new Map<string, number>();
    const dropoffIndices = new Map<string, number>();

    for (let i = 0; i < stops.length; i++) {
      const stop = stops[i];
      if (stop.kind === "pickup") {
        pickupIndices.set(stop.orderId, i);
      } else if (stop.kind === "dropoff") {
        dropoffIndices.set(stop.orderId, i);
      }
    }

    for (const [orderId, dropIdx] of dropoffIndices.entries()) {
      if (pickupIndices.has(orderId)) {
        const pickIdx = pickupIndices.get(orderId)!;
        if (pickIdx > dropIdx) {
          return false;
        }
      }
    }
    return true;
  }

  /**
   * Generates a greedy Nearest-Neighbor initial tour satisfying precedence constraints.
   */
  public static generateGreedyTour(rider: RiderLocation, stops: DeliveryStop[]): DeliveryStop[] {
    const unvisited = [...stops];
    const visited: DeliveryStop[] = [];
    const completedPickups = new Set<string>();

    let currentLat = rider.lat;
    let currentLng = rider.lng;

    while (unvisited.length > 0) {
      // Find candidate next stops:
      // A pickup is always eligible.
      // A dropoff is eligible only if its pickup is already in completedPickups (or was not in unvisited stops).
      const candidates = unvisited.filter((stop) => {
        if (stop.kind === "pickup") return true;
        const hasPickupInRemaining = unvisited.some(
          (s) => s.orderId === stop.orderId && s.kind === "pickup"
        );
        return !hasPickupInRemaining || completedPickups.has(stop.orderId);
      });

      if (candidates.length === 0) {
        // Fallback: pick any remaining stop to prevent deadlocks
        const fallback = unvisited[0];
        visited.push(fallback);
        if (fallback.kind === "pickup") completedPickups.add(fallback.orderId);
        unvisited.splice(0, 1);
        currentLat = fallback.lat;
        currentLng = fallback.lng;
        continue;
      }

      // Pick nearest candidate to current location
      let bestIdx = 0;
      let bestDist = Infinity;
      for (let i = 0; i < candidates.length; i++) {
        const d = haversineDistanceKm(currentLat, currentLng, candidates[i].lat, candidates[i].lng);
        if (d < bestDist) {
          bestDist = d;
          bestIdx = i;
        }
      }

      const chosen = candidates[bestIdx];
      visited.push(chosen);
      if (chosen.kind === "pickup") {
        completedPickups.add(chosen.orderId);
      }

      // Remove from unvisited
      const removeIdx = unvisited.findIndex((s) => s.id === chosen.id);
      if (removeIdx !== -1) unvisited.splice(removeIdx, 1);

      currentLat = chosen.lat;
      currentLng = chosen.lng;
    }

    return visited;
  }

  /**
   * Performs 2-Opt local search heuristics on the initial tour while strictly enforcing precedence.
   */
  public static optimizeMultiStopRoute(
    rider: RiderLocation,
    stops: DeliveryStop[]
  ): OptimizedRouteResult {
    if (stops.length <= 1) {
      const dist = this.calculateTourDistance(rider, stops);
      return {
        orderedStops: [...stops],
        totalDistanceKm: Number(dist.toFixed(2)),
        naiveDistanceKm: Number(dist.toFixed(2)),
        distanceSavedKm: 0,
        percentageSaved: 0,
        estimatedDurationMins: Math.max(5, Math.round((dist / 25) * 60 + stops.length * 3)),
      };
    }

    // Baseline naive distance (all pickups in order, then all dropoffs, or raw order)
    const naiveTour = [...stops];
    // Sort naive: pickups first, then dropoffs
    naiveTour.sort((a, b) => {
      if (a.kind === "pickup" && b.kind === "dropoff") return -1;
      if (a.kind === "dropoff" && b.kind === "pickup") return 1;
      return 0;
    });
    const naiveDistance = this.calculateTourDistance(rider, naiveTour);

    // Initial Greedy Tour
    let currentTour = this.generateGreedyTour(rider, stops);
    let currentDistance = this.calculateTourDistance(rider, currentTour);

    // 2-Opt Improvement Loop
    let improved = true;
    let iterations = 0;
    const maxIterations = 200;

    while (improved && iterations < maxIterations) {
      improved = false;
      iterations++;

      const n = currentTour.length;
      for (let i = 0; i < n - 1; i++) {
        for (let j = i + 1; j < n; j++) {
          // 2-opt swap: reverse segment between i and j
          const candidateTour = [
            ...currentTour.slice(0, i),
            ...currentTour.slice(i, j + 1).reverse(),
            ...currentTour.slice(j + 1),
          ];

          // Check precedence constraint
          if (this.isPrecedenceValid(candidateTour)) {
            const candidateDist = this.calculateTourDistance(rider, candidateTour);
            if (candidateDist < currentDistance - 0.001) {
              currentTour = candidateTour;
              currentDistance = candidateDist;
              improved = true;
              break;
            }
          }
        }
        if (improved) break;
      }
    }

    const savedKm = Math.max(0, naiveDistance - currentDistance);
    const pctSaved = naiveDistance > 0 ? (savedKm / naiveDistance) * 100 : 0;
    const durationMins = Math.max(5, Math.round((currentDistance / 25) * 60 + currentTour.length * 3));

    return {
      orderedStops: currentTour,
      totalDistanceKm: Number(currentDistance.toFixed(2)),
      naiveDistanceKm: Number(naiveDistance.toFixed(2)),
      distanceSavedKm: Number(savedKm.toFixed(2)),
      percentageSaved: Number(pctSaved.toFixed(1)),
      estimatedDurationMins: durationMins,
    };
  }
}
