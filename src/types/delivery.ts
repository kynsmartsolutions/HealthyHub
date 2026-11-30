export type RiderVerificationStatus =
  | "Incomplete Profile"
  | "Pending Admin Approval"
  | "Approved"
  | "Rejected";

export interface DeliveryProfileFormValues {
  fullName: string;
  phone: string;
  email: string;
  address: string;
  city: string;
  district: string;
  pincode: string;
  preferredZone: string;
  vehicleType: string;
  vehicleNumber: string;
  drivingLicenseNumber: string;
  licenseExpiryDate: string;
  rcNumber: string;
  drivingLicenseUrl: string;
  rcDocUrl: string;
  aadhaarDocUrl: string;
  selfieUrl: string;
}

export type VehicleType = "bike" | "scooter" | "ev" | "bicycle";
export type DeliveryVehicleType = VehicleType;

export type DeliveryStatus =
  | "unassigned"
  | "assigned"
  | "reached_kitchen"
  | "picked_up"
  | "out_for_delivery"
  | "delivered"
  | "delivery_failed";

export interface DeliveryPartner {
  id: string;
  userId: string;
  fullName: string;
  phone: string;
  email: string;
  address?: string;
  avatarUrl?: string;
  emergencyContactName?: string;
  emergencyContactPhone?: string;
  vehicleType: VehicleType;
  vehicleModel?: string;
  vehicleNumber?: string;
  drivingLicenseNumber?: string;
  licenseExpiryDate?: string;
  rcNumber?: string;
  drivingLicenseUrl?: string;
  rcDocUrl?: string;
  aadhaarDocUrl?: string;
  selfieUrl?: string;
  city: string;
  district?: string;
  pincode?: string;
  preferredZone: string;
  verificationStatus: RiderVerificationStatus;
  verificationNotes?: string;
  rejectionReason?: string;
  reviewedBy?: string;
  reviewedAt?: string;
  isOnline: boolean;
  isAvailable: boolean;
  maxConcurrentOrders: number;
  activeOrdersCount: number;
  currentLat?: number;
  currentLng?: number;
  lastLocationAt?: string;
  ratingAvg: number;
  totalDeliveries: number;
  onTimeRate: number;
  createdAt: string;
  updatedAt: string;
}

export interface DeliveryPayoutAccount {
  id: string;
  riderId: string;
  accountHolderName: string;
  bankName: string;
  accountNumberMasked: string;
  ifscCode: string;
  upiId?: string;
  isVerified: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface DeliveryShiftLog {
  id: string;
  riderId: string;
  wentOnlineAt: string;
  wentOfflineAt?: string;
  durationMins: number;
  deliveriesCompleted: number;
  earningsInShift: number;
  createdAt: string;
}

export interface DeliveryLocationLog {
  id: string;
  riderId: string;
  orderId?: string;
  lat: number;
  lng: number;
  speedKmh: number;
  heading: number;
  recordedAt: string;
}

export interface DeliveryStatusHistory {
  id: string;
  orderId: string;
  riderId?: string;
  oldStatus?: string;
  newStatus: string;
  lat?: number;
  lng?: number;
  notes?: string;
  createdAt: string;
}

export interface DeliverySettlement {
  id: string;
  riderId: string;
  periodStart: string;
  periodEnd: string;
  completedDeliveries: number;
  baseEarnings: number;
  distanceBonus: number;
  surgeBonus: number;
  tipsTotal: number;
  deductions: number;
  netPayable: number;
  status: "pending" | "settled";
  payoutRef?: string;
  settledAt?: string;
  createdAt: string;
}

export interface DeliveryNotification {
  id: string;
  riderId: string;
  type: string;
  title: string;
  message: string;
  metadata?: Record<string, unknown>;
  isRead: boolean;
  createdAt: string;
}

export interface DeliverySupportTicket {
  id: string;
  riderId: string;
  orderId?: string;
  ticketNumber: string;
  category: "Payment" | "Order Issue" | "Customer Unreachable" | "Vehicle / Emergency" | "KYC / Account";
  priority: "Low" | "Medium" | "High" | "Urgent";
  subject: string;
  status: "Open" | "In Progress" | "Resolved" | "Closed";
  createdAt: string;
  updatedAt: string;
}

export interface DeliveryTicketMessage {
  id: string;
  ticketId: string;
  senderId?: string;
  senderRole: "rider" | "admin" | "system";
  senderName: string;
  message: string;
  createdAt: string;
}

export interface DeliveryOrder {
  id: string;
  orderNumber: string;
  shopId: string;
  shopName: string;
  shopAddress: string;
  shopPhone?: string;
  shopLat: number;
  shopLng: number;
  customerName: string;
  customerPhone: string;
  customerAddress: string;
  customerLat: number;
  customerLng: number;
  totalAmount: number;
  paymentMethod: "cod" | "online" | "upi";
  paymentStatus: "pending" | "completed" | "failed";
  orderStatus: string;
  deliveryStatus: DeliveryStatus;
  deliveryPartnerId?: string;
  pickupOtp?: string;
  deliveryOtp?: string;
  distanceKm: number;
  estimatedEtaMins: number;
  riderBaseFee: number;
  riderTip: number;
  riderBonus: number;
  prepUrgencyMins: number;
  itemsSummary: string;
  specialInstructions?: string;
  assignedAt?: string;
  reachedKitchenAt?: string;
  pickedUpAt?: string;
  deliveredAt?: string;
  createdAt: string;
}

export interface DeliveryStats {
  todayEarnings: number;
  todayDeliveries: number;
  activeOrders: number;
  shiftDurationMins: number;
  onTimeRate: number;
  ratingAvg: number;
  weeklyEarnings: number;
  pendingSettlements: number;
  totalDistanceKm: number;
}
