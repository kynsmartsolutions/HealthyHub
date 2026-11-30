/**
 * Binary Min-Heap & Priority Dispatch Queue for HealthyHub Delivery Partner Portal.
 * Zero-dependency, strongly typed DSA module.
 */

export interface RankedDispatchOrder {
  id: string;
  orderNumber: string;
  shopId: string;
  shopName: string;
  shopAddress: string;
  shopLat: number;
  shopLng: number;
  customerName: string;
  customerPhone: string;
  customerAddress: string;
  customerLat: number;
  customerLng: number;
  pickupDistanceKm: number;
  dropDistanceKm: number;
  prepUrgencyMins: number;
  estimatedPayout: number;
  priorityScore: number;
  matchBadge: string;
  itemsSummary: string;
  paymentMethod: "cod" | "online" | "upi";
  createdAt: string;
}

export type Comparator<T> = (a: T, b: T) => number;

/**
 * Generic Binary Min-Heap.
 * Maintains the minimum element at the root (index 0).
 */
export class MinHeap<T> {
  private heap: T[] = [];
  private readonly comparator: Comparator<T>;

  constructor(comparator: Comparator<T>) {
    this.comparator = comparator;
  }

  public size(): number {
    return this.heap.length;
  }

  public isEmpty(): boolean {
    return this.heap.length === 0;
  }

  public peek(): T | undefined {
    return this.heap[0];
  }

  public insert(item: T): void {
    this.heap.push(item);
    this.bubbleUp(this.heap.length - 1);
  }

  public extractMin(): T | undefined {
    if (this.heap.length === 0) return undefined;
    if (this.heap.length === 1) return this.heap.pop();

    const min = this.heap[0];
    const last = this.heap.pop()!;
    this.heap[0] = last;
    this.sinkDown(0);
    return min;
  }

  public toArray(): T[] {
    return [...this.heap];
  }

  public toSortedArray(): T[] {
    const clone = new MinHeap<T>(this.comparator);
    clone.heap = [...this.heap];
    const sorted: T[] = [];
    while (!clone.isEmpty()) {
      const item = clone.extractMin();
      if (item !== undefined) sorted.push(item);
    }
    return sorted;
  }

  public clear(): void {
    this.heap = [];
  }

  private bubbleUp(index: number): void {
    let current = index;
    while (current > 0) {
      const parent = Math.floor((current - 1) / 2);
      if (this.comparator(this.heap[current], this.heap[parent]) < 0) {
        this.swap(current, parent);
        current = parent;
      } else {
        break;
      }
    }
  }

  private sinkDown(index: number): void {
    let current = index;
    const length = this.heap.length;

    while (true) {
      let smallest = current;
      const leftChild = 2 * current + 1;
      const rightChild = 2 * current + 2;

      if (
        leftChild < length &&
        this.comparator(this.heap[leftChild], this.heap[smallest]) < 0
      ) {
        smallest = leftChild;
      }

      if (
        rightChild < length &&
        this.comparator(this.heap[rightChild], this.heap[smallest]) < 0
      ) {
        smallest = rightChild;
      }

      if (smallest !== current) {
        this.swap(current, smallest);
        current = smallest;
      } else {
        break;
      }
    }
  }

  private swap(i: number, j: number): void {
    const temp = this.heap[i];
    this.heap[i] = this.heap[j];
    this.heap[j] = temp;
  }
}

export interface DispatchWeightConfig {
  distanceWeight: number; // w1
  urgencyWeight: number;  // w2
  payoutWeight: number;   // w3
}

export const DEFAULT_DISPATCH_WEIGHTS: DispatchWeightConfig = {
  distanceWeight: 2.0,
  urgencyWeight: 1.0,
  payoutWeight: 0.5,
};

/**
 * Priority Dispatch Queue powered by MinHeap.
 * Evaluates multi-factor priority cost:
 * PriorityCost = w1 * PickupDistanceKm + w2 * OrderPrepUrgencyMins - w3 * EstimatedPayout
 * Lower cost = higher priority (surfaces at top of feed).
 */
export class DeliveryDispatchQueue {
  private minHeap: MinHeap<RankedDispatchOrder>;
  private readonly weights: DispatchWeightConfig;

  constructor(weights: DispatchWeightConfig = DEFAULT_DISPATCH_WEIGHTS) {
    this.weights = weights;
    this.minHeap = new MinHeap<RankedDispatchOrder>(
      (a, b) => a.priorityScore - b.priorityScore
    );
  }

  public calculatePriorityScore(
    pickupDistanceKm: number,
    prepUrgencyMins: number,
    estimatedPayout: number
  ): number {
    return (
      this.weights.distanceWeight * pickupDistanceKm +
      this.weights.urgencyWeight * prepUrgencyMins -
      this.weights.payoutWeight * estimatedPayout
    );
  }

  public generateMatchBadge(
    pickupDistanceKm: number,
    prepUrgencyMins: number,
    estimatedPayout: number
  ): string {
    if (pickupDistanceKm <= 1.5) {
      return `Closest Pickup • ${pickupDistanceKm.toFixed(1)} km`;
    }
    if (estimatedPayout >= 80) {
      return `High Payout • ₹${Math.round(estimatedPayout)}`;
    }
    if (prepUrgencyMins <= 5) {
      return `Ready for Immediate Pickup`;
    }
    return `Smart Dispatch Match`;
  }

  public enqueueOrder(order: Omit<RankedDispatchOrder, "priorityScore" | "matchBadge">): RankedDispatchOrder {
    const score = this.calculatePriorityScore(
      order.pickupDistanceKm,
      order.prepUrgencyMins,
      order.estimatedPayout
    );
    const badge = this.generateMatchBadge(
      order.pickupDistanceKm,
      order.prepUrgencyMins,
      order.estimatedPayout
    );

    const ranked: RankedDispatchOrder = {
      ...order,
      priorityScore: score,
      matchBadge: badge,
    };

    this.minHeap.insert(ranked);
    return ranked;
  }

  public getBestMatch(): RankedDispatchOrder | undefined {
    return this.minHeap.peek();
  }

  public popBestMatch(): RankedDispatchOrder | undefined {
    return this.minHeap.extractMin();
  }

  public getAllRanked(): RankedDispatchOrder[] {
    return this.minHeap.toSortedArray();
  }

  public size(): number {
    return this.minHeap.size();
  }

  public clear(): void {
    this.minHeap.clear();
  }
}
