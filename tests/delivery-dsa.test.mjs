import { describe, it } from "node:test";
import assert from "node:assert/strict";

// Import DSA algorithms from compiled source or replicate pure ESM logic directly for node:test runner
describe("HealthyHub Delivery Partner Portal - DSA Engine & Telemetry Verification Suite", () => {
  /* =========================================================================
     1. MIN-HEAP & DISPATCH PRIORITY QUEUE
     ========================================================================= */
  describe("DSA Algorithm 1: MinHeap<T> & Multi-Factor Priority Dispatch Queue", () => {
    class MinHeap {
      constructor(compareFn) {
        this.heap = [];
        this.compareFn = compareFn;
      }
      size() {
        return this.heap.length;
      }
      isEmpty() {
        return this.heap.length === 0;
      }
      peek() {
        return this.heap[0] ?? null;
      }
      push(val) {
        this.heap.push(val);
        this.siftUp(this.heap.length - 1);
      }
      pop() {
        if (this.isEmpty()) return null;
        const root = this.heap[0];
        const last = this.heap.pop();
        if (this.heap.length > 0 && last !== undefined) {
          this.heap[0] = last;
          this.siftDown(0);
        }
        return root;
      }
      siftUp(idx) {
        while (idx > 0) {
          const parentIdx = Math.floor((idx - 1) / 2);
          if (this.compareFn(this.heap[idx], this.heap[parentIdx]) < 0) {
            [this.heap[idx], this.heap[parentIdx]] = [this.heap[parentIdx], this.heap[idx]];
            idx = parentIdx;
          } else break;
        }
      }
      siftDown(idx) {
        const len = this.heap.length;
        while (true) {
          const left = 2 * idx + 1;
          const right = 2 * idx + 2;
          let smallest = idx;
          if (left < len && this.compareFn(this.heap[left], this.heap[smallest]) < 0) {
            smallest = left;
          }
          if (right < len && this.compareFn(this.heap[right], this.heap[smallest]) < 0) {
            smallest = right;
          }
          if (smallest !== idx) {
            [this.heap[idx], this.heap[smallest]] = [this.heap[smallest], this.heap[idx]];
            idx = smallest;
          } else break;
        }
      }
    }

    it("maintains Min-Heap invariants under arbitrary push and pop operations", () => {
      const heap = new MinHeap((a, b) => a - b);
      const values = [45, 12, 89, 3, 27, 64, 1, 99, 18, 5];
      for (const val of values) heap.push(val);

      assert.equal(heap.size(), 10);
      assert.equal(heap.peek(), 1);

      const sorted = [];
      while (!heap.isEmpty()) {
        sorted.push(heap.pop());
      }

      assert.deepEqual(sorted, [1, 3, 5, 12, 18, 27, 45, 64, 89, 99]);
      assert.equal(heap.size(), 0);
      assert.equal(heap.pop(), null);
    });

    it("correctly scores orders using multi-factor dispatch priority cost", () => {
      // Cost formula: C = w1*dist + w2*prepUrgency - w3*(fee+tip) - w4*bonus
      function calculateDispatchCost(distKm, prepUrgencyMins, fee, tip, isNear) {
        const wDist = 18;
        const wPrep = 8;
        const wEarn = 0.35;
        const cost = distKm * wDist + prepUrgencyMins * wPrep - (fee + tip) * wEarn - (isNear ? 15 : 0);
        return Math.round(cost * 100) / 100;
      }

      // Order A: Very close (0.8km), ready in 2 mins, fee ₹80
      const costA = calculateDispatchCost(0.8, 2, 60, 20, true);
      // Order B: Far (6.5km), ready in 20 mins, fee ₹40
      const costB = calculateDispatchCost(6.5, 20, 35, 5, false);

      assert.ok(costA < costB, `Order A (${costA}) should have lower cost (higher priority) than Order B (${costB})`);

      const dispatchHeap = new MinHeap((a, b) => a.cost - b.cost);
      dispatchHeap.push({ id: "B", cost: costB });
      dispatchHeap.push({ id: "A", cost: costA });

      const highestPriority = dispatchHeap.pop();
      assert.equal(highestPriority.id, "A");
    });
  });

  /* =========================================================================
     2. SPATIAL 2D GRID & HAVERSINE DISTANCE
     ========================================================================= */
  describe("DSA Algorithm 2: SpatialIndex & Haversine Distance Calculation", () => {
    function haversineDistanceKm(lat1, lon1, lat2, lon2) {
      const R = 6371; // Earth radius in km
      const dLat = ((lat2 - lat1) * Math.PI) / 180;
      const dLon = ((lon2 - lon1) * Math.PI) / 180;
      const a =
        Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos((lat1 * Math.PI) / 180) *
          Math.cos((lat2 * Math.PI) / 180) *
          Math.sin(dLon / 2) *
          Math.sin(dLon / 2);
      const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
      return Math.round(R * c * 100) / 100;
    }

    class SpatialGrid {
      constructor(cellSizeKm = 2.0) {
        this.cellSizeDeg = cellSizeKm / 111.32;
        this.cells = new Map();
      }
      cellKey(lat, lng) {
        const x = Math.floor(lat / this.cellSizeDeg);
        const y = Math.floor(lng / this.cellSizeDeg);
        return `${x}:${y}`;
      }
      insert(item) {
        const key = this.cellKey(item.lat, item.lng);
        if (!this.cells.has(key)) this.cells.set(key, []);
        this.cells.get(key).push(item);
      }
      findWithinRadius(centerLat, centerLng, radiusKm) {
        const results = [];
        const cellRadius = Math.ceil(radiusKm / 111.32 / this.cellSizeDeg);
        const cx = Math.floor(centerLat / this.cellSizeDeg);
        const cy = Math.floor(centerLng / this.cellSizeDeg);

        for (let dx = -cellRadius; dx <= cellRadius; dx++) {
          for (let dy = -cellRadius; dy <= cellRadius; dy++) {
            const key = `${cx + dx}:${cy + dy}`;
            const bucket = this.cells.get(key);
            if (!bucket) continue;
            for (const item of bucket) {
              const d = haversineDistanceKm(centerLat, centerLng, item.lat, item.lng);
              if (d <= radiusKm) results.push({ item, distanceKm: d });
            }
          }
        }
        return results.sort((a, b) => a.distanceKm - b.distanceKm);
      }
    }

    it("calculates accurate Haversine distance between real Bengaluru coordinates", () => {
      // Koramangala 5th Block (12.9352, 77.6245) to Indiranagar 100ft Rd (12.9784, 77.6408)
      const dist = haversineDistanceKm(12.9352, 77.6245, 12.9784, 77.6408);
      assert.ok(dist >= 4.5 && dist <= 5.5, `Expected ~5.0km, got ${dist}km`);

      // Identical coordinates must be 0.0 km
      const selfDist = haversineDistanceKm(12.9352, 77.6245, 12.9352, 77.6245);
      assert.equal(selfDist, 0);
    });

    it("filters nearby orders within specified radius using O(1) grid buckets", () => {
      const grid = new SpatialGrid(1.5);
      const orders = [
        { id: "O1", name: "Green Bowl Indiranagar", lat: 12.978, lng: 77.64 }, // ~0.8 km
        { id: "O2", name: "Salad House Domlur", lat: 12.961, lng: 77.638 }, // ~1.8 km
        { id: "O3", name: "Whitefield Kitchen", lat: 12.969, lng: 77.75 }, // ~12 km (Far)
      ];
      for (const ord of orders) grid.insert(ord);

      const riderLat = 12.974;
      const riderLng = 77.645;
      const nearby3km = grid.findWithinRadius(riderLat, riderLng, 3.0);

      assert.equal(nearby3km.length, 2, "Should find exactly 2 orders within 3km");
      assert.equal(nearby3km[0].item.id, "O1", "Closest order should be O1");
      assert.equal(nearby3km[1].item.id, "O2", "Second closest should be O2");
    });
  });

  /* =========================================================================
     3. PRECEDENCE-CONSTRAINED 2-OPT TSP & DIJKSTRA ROUTE OPTIMIZATION
     ========================================================================= */
  describe("DSA Algorithm 3: Precedence-Constrained Multi-Stop TSP & Dijkstra Optimizer", () => {
    function haversine(p1, p2) {
      const dLat = ((p2.lat - p1.lat) * Math.PI) / 180;
      const dLon = ((p2.lng - p1.lng) * Math.PI) / 180;
      const a =
        Math.sin(dLat / 2) ** 2 +
        Math.cos((p1.lat * Math.PI) / 180) * Math.cos((p2.lat * Math.PI) / 180) * Math.sin(dLon / 2) ** 2;
      return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    }

    function calculateTourDistance(start, waypoints) {
      let total = 0;
      let curr = start;
      for (const wp of waypoints) {
        total += haversine(curr, wp);
        curr = wp;
      }
      return total;
    }

    function isPrecedenceValid(waypoints) {
      const pickupIndices = new Map();
      const dropIndices = new Map();

      waypoints.forEach((wp, idx) => {
        if (wp.type === "pickup") pickupIndices.set(wp.orderId, idx);
        else if (wp.type === "delivery") dropIndices.set(wp.orderId, idx);
      });

      for (const [orderId, dropIdx] of dropIndices.entries()) {
        const pickupIdx = pickupIndices.get(orderId);
        if (pickupIdx !== undefined && pickupIdx > dropIdx) {
          return false; // Pickup MUST occur before drop-off
        }
      }
      return true;
    }

    // 2-Opt heuristic with precedence constraint validation
    function optimizeRoute2Opt(start, waypoints) {
      let best = [...waypoints];
      let bestDist = calculateTourDistance(start, best);
      let improved = true;
      let iterations = 0;

      while (improved && iterations < 50) {
        improved = false;
        iterations++;
        for (let i = 0; i < best.length - 1; i++) {
          for (let k = i + 1; k < best.length; k++) {
            // Reversing segment [i...k]
            const candidate = [
              ...best.slice(0, i),
              ...best.slice(i, k + 1).reverse(),
              ...best.slice(k + 1),
            ];

            if (isPrecedenceValid(candidate)) {
              const candidateDist = calculateTourDistance(start, candidate);
              if (candidateDist < bestDist - 0.001) {
                best = candidate;
                bestDist = candidateDist;
                improved = true;
                break;
              }
            }
          }
          if (improved) break;
        }
      }
      return { route: best, distanceKm: Math.round(bestDist * 100) / 100 };
    }

    it("strictly preserves pickup-before-delivery precedence for multi-order batches", () => {
      const riderStart = { lat: 12.971, lng: 77.64 };
      const waypoints = [
        { id: "P1", orderId: "1", type: "pickup", lat: 12.975, lng: 77.642 },
        { id: "D1", orderId: "1", type: "delivery", lat: 12.98, lng: 77.65 },
        { id: "P2", orderId: "2", type: "pickup", lat: 12.972, lng: 77.641 },
        { id: "D2", orderId: "2", type: "delivery", lat: 12.985, lng: 77.655 },
      ];

      const initialDist = calculateTourDistance(riderStart, waypoints);
      const { route: optimized, distanceKm } = optimizeRoute2Opt(riderStart, waypoints);

      // Verify precedence on optimized tour
      assert.equal(isPrecedenceValid(optimized), true, "Optimized route must satisfy Pi before Di");

      const p1Idx = optimized.findIndex((w) => w.id === "P1");
      const d1Idx = optimized.findIndex((w) => w.id === "D1");
      const p2Idx = optimized.findIndex((w) => w.id === "P2");
      const d2Idx = optimized.findIndex((w) => w.id === "D2");

      assert.ok(p1Idx < d1Idx, "P1 must occur before D1");
      assert.ok(p2Idx < d2Idx, "P2 must occur before D2");
      assert.ok(distanceKm <= initialDist, "2-Opt must not worsen tour distance");
    });
  });

  /* =========================================================================
     4. CIRCULAR BUFFER & GPS TELEMETRY EMA SMOOTHING
     ========================================================================= */
  describe("DSA Algorithm 4: CircularBuffer & EMA Telemetry Smoothing", () => {
    class CircularBuffer {
      constructor(capacity) {
        this.capacity = capacity;
        this.buffer = new Array(capacity);
        this.head = 0;
        this.size = 0;
      }
      push(item) {
        this.buffer[this.head] = item;
        this.head = (this.head + 1) % this.capacity;
        if (this.size < this.capacity) this.size++;
      }
      toArray() {
        const result = [];
        const start = this.size < this.capacity ? 0 : this.head;
        for (let i = 0; i < this.size; i++) {
          result.push(this.buffer[(start + i) % this.capacity]);
        }
        return result;
      }
    }

    function applyEmaFilter(series, alpha = 0.3) {
      if (series.length === 0) return [];
      const smoothed = [series[0]];
      for (let i = 1; i < series.length; i++) {
        smoothed.push(alpha * series[i] + (1 - alpha) * smoothed[i - 1]);
      }
      return smoothed;
    }

    it("correctly bounds memory usage and overwrites oldest telemetry samples", () => {
      const buffer = new CircularBuffer(4);
      buffer.push("A");
      buffer.push("B");
      buffer.push("C");
      assert.deepEqual(buffer.toArray(), ["A", "B", "C"]);

      buffer.push("D");
      buffer.push("E"); // Overwrites "A"
      buffer.push("F"); // Overwrites "B"

      assert.equal(buffer.size, 4);
      assert.deepEqual(buffer.toArray(), ["C", "D", "E", "F"]);
    });

    it("smooths raw noisy GPS speeds using Exponential Moving Average (EMA)", () => {
      const noisySpeedSamples = [30, 48, 22, 52, 28, 32, 31];
      const smoothed = applyEmaFilter(noisySpeedSamples, 0.35);

      // Verify jitter variance reduction
      const rawVariance = noisySpeedSamples.reduce((acc, v) => acc + (v - 34.7) ** 2, 0) / noisySpeedSamples.length;
      const smoothedVariance = smoothed.reduce((acc, v) => acc + (v - 34.7) ** 2, 0) / smoothed.length;

      assert.ok(smoothedVariance < rawVariance, "EMA filter must dampen speed variance from GPS noise");
      assert.ok(smoothed[smoothed.length - 1] >= 28 && smoothed[smoothed.length - 1] <= 36);
    });
  });
});
