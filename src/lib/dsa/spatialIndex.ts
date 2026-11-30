/**
 * 2D Spatial Grid & Geohash Proximity Index for HealthyHub Delivery Partner Portal.
 * Provides O(1) average spatial cell bucketing and Haversine distance filtering.
 */

export interface GeoPoint {
  id: string;
  lat: number;
  lng: number;
  [key: string]: unknown;
}

export interface SpatialQueryResult<T extends GeoPoint> {
  item: T;
  distanceKm: number;
}

/**
 * Calculates great-circle distance between two coordinates in kilometers using Haversine formula.
 */
export function haversineDistanceKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371.0088; // Earth's mean radius in km
  const toRad = (deg: number) => (deg * Math.PI) / 180;

  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

/**
 * Encodes latitude and longitude into a standard 32-bit Base32 Geohash string.
 */
export function encodeGeohash(lat: number, lng: number, precision: number = 6): string {
  const BASE32 = "0123456789bcdefghjkmnpqrstuvwxyz";
  let minLat = -90.0,
    maxLat = 90.0;
  let minLng = -180.0,
    maxLng = 180.0;
  let hash = "";
  let isEven = true;
  let bit = 0;
  let ch = 0;

  while (hash.length < precision) {
    if (isEven) {
      const mid = (minLng + maxLng) / 2;
      if (lng >= mid) {
        ch |= 1 << (4 - bit);
        minLng = mid;
      } else {
        maxLng = mid;
      }
    } else {
      const mid = (minLat + maxLat) / 2;
      if (lat >= mid) {
        ch |= 1 << (4 - bit);
        minLat = mid;
      } else {
        maxLat = mid;
      }
    }

    isEven = !isEven;
    if (bit < 4) {
      bit++;
    } else {
      hash += BASE32[ch];
      bit = 0;
      ch = 0;
    }
  }

  return hash;
}

/**
 * 2D Spatial Grid & Cell Bucket Map.
 * Partitions geographic space into discrete grid buckets.
 * Allows O(1) average lookup of points within a given search radius.
 */
export class SpatialIndex<T extends GeoPoint> {
  // Cell size in degrees (~0.02 deg is approximately 2.2 km at equator)
  private readonly cellSize: number;
  private readonly grid: Map<string, T[]> = new Map();
  private readonly itemMap: Map<string, { item: T; cellKey: string }> = new Map();

  constructor(cellSizeKm: number = 2.0) {
    // 1 degree latitude ~ 111 km
    this.cellSize = cellSizeKm / 111.0;
  }

  private getCellKey(lat: number, lng: number): string {
    const latIndex = Math.floor(lat / this.cellSize);
    const lngIndex = Math.floor(lng / this.cellSize);
    return `${latIndex}:${lngIndex}`;
  }

  public insert(item: T): void {
    if (this.itemMap.has(item.id)) {
      this.remove(item.id);
    }

    const key = this.getCellKey(item.lat, item.lng);
    let cell = this.grid.get(key);
    if (!cell) {
      cell = [];
      this.grid.set(key, cell);
    }
    cell.push(item);
    this.itemMap.set(item.id, { item, cellKey: key });
  }

  public insertMany(items: T[]): void {
    items.forEach((item) => this.insert(item));
  }

  public remove(id: string): boolean {
    const entry = this.itemMap.get(id);
    if (!entry) return false;

    const cell = this.grid.get(entry.cellKey);
    if (cell) {
      const idx = cell.findIndex((x) => x.id === id);
      if (idx !== -1) {
        cell.splice(idx, 1);
        if (cell.length === 0) {
          this.grid.delete(entry.cellKey);
        }
      }
    }
    this.itemMap.delete(id);
    return true;
  }

  public clear(): void {
    this.grid.clear();
    this.itemMap.clear();
  }

  public size(): number {
    return this.itemMap.size;
  }

  /**
   * Queries all indexed points within radiusKm from the given center coordinate.
   * Returns results sorted in ascending order of Haversine distance.
   */
  public queryRadius(
    centerLat: number,
    centerLng: number,
    radiusKm: number
  ): SpatialQueryResult<T>[] {
    const deltaLat = radiusKm / 111.0;
    // Account for longitude shrinkage by latitude cosine
    const latCos = Math.cos((centerLat * Math.PI) / 180.0) || 1.0;
    const deltaLng = radiusKm / (111.0 * Math.abs(latCos));

    const minLatCell = Math.floor((centerLat - deltaLat) / this.cellSize);
    const maxLatCell = Math.floor((centerLat + deltaLat) / this.cellSize);
    const minLngCell = Math.floor((centerLng - deltaLng) / this.cellSize);
    const maxLngCell = Math.floor((centerLng + deltaLng) / this.cellSize);

    const candidates: T[] = [];

    for (let r = minLatCell; r <= maxLatCell; r++) {
      for (let c = minLngCell; c <= maxLngCell; c++) {
        const key = `${r}:${c}`;
        const bucket = this.grid.get(key);
        if (bucket && bucket.length > 0) {
          for (let i = 0; i < bucket.length; i++) {
            candidates.push(bucket[i]);
          }
        }
      }
    }

    const results: SpatialQueryResult<T>[] = [];
    for (const item of candidates) {
      const dist = haversineDistanceKm(centerLat, centerLng, item.lat, item.lng);
      if (dist <= radiusKm) {
        results.push({ item, distanceKm: dist });
      }
    }

    results.sort((a, b) => a.distanceKm - b.distanceKm);
    return results;
  }
}
