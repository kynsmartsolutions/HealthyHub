/**
 * Fixed-Capacity Circular Buffer for GPS Telemetry & Exponential Moving Average (EMA) Speed/ETA Smoothing.
 * HealthyHub Delivery Partner Portal DSA Engine.
 */

import { haversineDistanceKm } from "./spatialIndex";

export interface GpsSample {
  lat: number;
  lng: number;
  speedKmh?: number;
  timestamp: number; // epoch ms
}

/**
 * Generic Fixed-Capacity FIFO Circular Buffer.
 * Overwrites the oldest element once maximum capacity is reached.
 */
export class CircularBuffer<T> {
  private readonly buffer: (T | undefined)[];
  private readonly capacity: number;
  private head: number = 0; // insertion pointer
  private count: number = 0;

  constructor(capacity: number = 10) {
    if (capacity <= 0) {
      throw new Error("Capacity must be greater than zero.");
    }
    this.capacity = capacity;
    this.buffer = new Array(capacity);
  }

  public getCapacity(): number {
    return this.capacity;
  }

  public size(): number {
    return this.count;
  }

  public isEmpty(): boolean {
    return this.count === 0;
  }

  public isFull(): boolean {
    return this.count === this.capacity;
  }

  public push(item: T): void {
    this.buffer[this.head] = item;
    this.head = (this.head + 1) % this.capacity;
    if (this.count < this.capacity) {
      this.count++;
    }
  }

  /**
   * Returns item at chronological index (0 = oldest recorded item).
   */
  public get(index: number): T | undefined {
    if (index < 0 || index >= this.count) return undefined;
    const start = this.count < this.capacity ? 0 : this.head;
    const actualIndex = (start + index) % this.capacity;
    return this.buffer[actualIndex];
  }

  /**
   * Returns items in chronological order from oldest to newest.
   */
  public toArray(): T[] {
    const result: T[] = [];
    for (let i = 0; i < this.count; i++) {
      const item = this.get(i);
      if (item !== undefined) {
        result.push(item);
      }
    }
    return result;
  }

  public clear(): void {
    this.buffer.fill(undefined);
    this.head = 0;
    this.count = 0;
  }
}

/**
 * GPS Telemetry Tracker & Smoother.
 * Employs a sliding-window circular buffer and Exponential Moving Average (EMA) to:
 * 1. Filter out GPS sensor jitter and anomalous location teleportation (>120 km/h).
 * 2. Smooth delivery rider speed.
 * 3. Provide realistic arrival ETAs for customer delivery screens.
 */
export class GpsTelemetryTracker {
  private readonly buffer: CircularBuffer<GpsSample>;
  private smoothedSpeedKmh: number = 0;
  private readonly emaAlpha: number; // Smoothing factor (0.35)

  constructor(capacity: number = 10, emaAlpha: number = 0.35) {
    this.buffer = new CircularBuffer<GpsSample>(capacity);
    this.emaAlpha = emaAlpha;
  }

  /**
   * Records a new raw GPS sample and updates smoothed speed.
   */
  public recordSample(lat: number, lng: number, timestamp: number = Date.now()): {
    filteredSpeedKmh: number;
    smoothedSpeedKmh: number;
    isJitterFiltered: boolean;
  } {
    const samples = this.buffer.toArray();
    let instantSpeed = 0;
    let isJitterFiltered = false;

    if (samples.length > 0) {
      const last = samples[samples.length - 1];
      const deltaSec = Math.max(1, (timestamp - last.timestamp) / 1000);
      const distKm = haversineDistanceKm(last.lat, last.lng, lat, lng);

      // Distance less than 1.5 meters is sensor stationary noise
      if (distKm * 1000 < 1.5) {
        instantSpeed = 0;
        isJitterFiltered = true;
      } else {
        const rawSpeed = (distKm / (deltaSec / 3600)); // km/h
        // Discard teleportation / anomalous jumps above 120 km/h in urban delivery
        if (rawSpeed > 120) {
          instantSpeed = this.smoothedSpeedKmh || 20;
          isJitterFiltered = true;
        } else {
          instantSpeed = rawSpeed;
        }
      }
    }

    // Update Exponential Moving Average (EMA)
    if (this.buffer.isEmpty()) {
      this.smoothedSpeedKmh = instantSpeed;
    } else {
      this.smoothedSpeedKmh =
        this.emaAlpha * instantSpeed + (1 - this.emaAlpha) * this.smoothedSpeedKmh;
    }

    this.buffer.push({
      lat,
      lng,
      speedKmh: instantSpeed,
      timestamp,
    });

    return {
      filteredSpeedKmh: Number(instantSpeed.toFixed(1)),
      smoothedSpeedKmh: Number(this.smoothedSpeedKmh.toFixed(1)),
      isJitterFiltered,
    };
  }

  public getSmoothedSpeed(): number {
    return Number(this.smoothedSpeedKmh.toFixed(1));
  }

  public getRecentSamples(): GpsSample[] {
    return this.buffer.toArray();
  }

  /**
   * Computes a smoothed ETA in minutes for a given distance in kilometers.
   * Falls back to urban city average speed (22 km/h) if the rider is currently stopped at signals.
   */
  public calculateSmoothedEta(
    remainingDistanceKm: number,
    fallbackSpeedKmh: number = 22
  ): { etaMins: number; smoothedSpeedKmh: number } {
    const effectiveSpeed =
      this.smoothedSpeedKmh >= 6 ? this.smoothedSpeedKmh : fallbackSpeedKmh;

    const rawEtaMins = (remainingDistanceKm / effectiveSpeed) * 60;
    // Add small 2-minute buffer for parking/traffic lights
    const etaMins = Math.max(2, Math.round(rawEtaMins + 2));

    return {
      etaMins,
      smoothedSpeedKmh: Number(effectiveSpeed.toFixed(1)),
    };
  }
}
