import { useCallback, useEffect, useMemo, useState } from "react";
import type {
  DeliveryOrder,
  DeliveryPartner,
  DeliveryProfileFormValues,
  DeliveryStats,
  DeliveryStatus,
} from "../types/delivery";
import { deliverySupabase as supabase } from "../lib/supabase";
import { DEMO_DELIVERY_ORDERS, DEMO_RIDERS } from "../data/connectedDemoData";

export type DeliveryMode = "demo" | "supabase";

export interface DeliveryActionResult {
  success: boolean;
  error?: string;
  deliveryOtp?: string;
}

export interface DeliveryDataState {
  loading: boolean;
  refreshing: boolean;
  error: string | null;
  mode: DeliveryMode;
  rider: DeliveryPartner | null;
  activeOrders: DeliveryOrder[];
  availableOrders: DeliveryOrder[];
  historyOrders: DeliveryOrder[];
  stats: DeliveryStats;
  currentLat: number;
  currentLng: number;
  reload: (options?: { silent?: boolean }) => Promise<void>;
  saveProfile: (
    values: DeliveryProfileFormValues,
    submit: boolean
  ) => Promise<{ success: boolean; error?: string; status?: string }>;
  toggleDuty: (isOnline: boolean, lat?: number, lng?: number) => Promise<DeliveryActionResult>;
  claimOrder: (orderId: string) => Promise<DeliveryActionResult>;
  rejectOrder: (orderId: string) => void;
  advanceStatus: (
    orderId: string,
    newStatus: DeliveryStatus,
    otp?: string
  ) => Promise<DeliveryActionResult>;
}

interface DemoState {
  online: boolean;
  activeOrders: DeliveryOrder[];
  availableOrderIds: string[];
  dismissedIds: string[];
  historyOrders: DeliveryOrder[];
  lat: number;
  lng: number;
}

const DEMO_STATE_KEY = "healthyhub_delivery_portal_state_v1";
const DEFAULT_LAT = 12.7538;
const DEFAULT_LNG = 78.3625;
const WEEKLY_BASE = 4950;

function payoutOf(order: DeliveryOrder): number {
  return Number(
    (order.riderBaseFee || 0) + (order.riderTip || 0) + (order.riderBonus || 0)
  );
}

function isToday(iso?: string): boolean {
  if (!iso) return false;
  const date = new Date(iso);
  return !Number.isNaN(date.getTime()) && date.toDateString() === new Date().toDateString();
}

function createDemoState(): DemoState {
  const now = Date.now();
  return {
    online: true,
    activeOrders: [
      {
        ...DEMO_DELIVERY_ORDERS[0],
        deliveryStatus: "assigned",
        deliveryPartnerId: DEMO_RIDERS[0].id,
        assignedAt: new Date(now - 12 * 60000).toISOString(),
      },
    ],
    availableOrderIds: [DEMO_DELIVERY_ORDERS[1].id],
    dismissedIds: [],
    historyOrders: [
      {
        ...DEMO_DELIVERY_ORDERS[3],
        deliveredAt: new Date(now - 65 * 60000).toISOString(),
      },
    ],
    lat: DEFAULT_LAT,
    lng: DEFAULT_LNG,
  };
}

function readDemoState(): DemoState {
  const seed = createDemoState();
  if (typeof window === "undefined") return seed;
  try {
    const raw = window.localStorage.getItem(DEMO_STATE_KEY);
    if (!raw) return seed;
    const parsed = JSON.parse(raw) as Partial<DemoState>;
    return {
      online: Boolean(parsed.online ?? seed.online),
      activeOrders: Array.isArray(parsed.activeOrders) ? parsed.activeOrders : seed.activeOrders,
      availableOrderIds: Array.isArray(parsed.availableOrderIds)
        ? parsed.availableOrderIds
        : seed.availableOrderIds,
      dismissedIds: Array.isArray(parsed.dismissedIds) ? parsed.dismissedIds : seed.dismissedIds,
      historyOrders: Array.isArray(parsed.historyOrders) ? parsed.historyOrders : seed.historyOrders,
      lat: typeof parsed.lat === "number" ? parsed.lat : seed.lat,
      lng: typeof parsed.lng === "number" ? parsed.lng : seed.lng,
    };
  } catch {
    return seed;
  }
}

function writeDemoState(state: DemoState) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(DEMO_STATE_KEY, JSON.stringify(state));
  } catch {}
}

export function useDeliveryData(): DeliveryDataState {
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mode, setMode] = useState<DeliveryMode>("supabase");
  const [demoState, setDemoState] = useState<DemoState>(() => readDemoState());
  const [rider, setRider] = useState<DeliveryPartner | null>(null);
  const [activeOrders, setActiveOrders] = useState<DeliveryOrder[]>([]);
  const [availableOrders, setAvailableOrders] = useState<DeliveryOrder[]>([]);
  const [historyOrders, setHistoryOrders] = useState<DeliveryOrder[]>([]);
  const [currentLat, setCurrentLat] = useState(DEFAULT_LAT);
  const [currentLng, setCurrentLng] = useState(DEFAULT_LNG);

  const loadData = useCallback(
    async (options?: { silent?: boolean }) => {
      const silent = Boolean(options?.silent);
      if (silent) setRefreshing(true);
      else setLoading(true);
      setError(null);

      try {
        setMode("supabase");
        const { data: authData } = await supabase.auth.getUser();

        if (authData?.user) {
          // Fetch the real delivery profile from Supabase
          const { data: dbProfile } = await supabase
            .from("delivery_profiles")
            .select("*")
            .eq("user_id", authData.user.id)
            .maybeSingle();

          const statusVal = dbProfile?.verification_status || (dbProfile?.is_approved ? "Approved" : "Incomplete Profile");
          const currentRider: DeliveryPartner = {
            id: dbProfile?.id || authData.user.id,
            userId: authData.user.id,
            fullName: dbProfile?.full_name || (authData.user.user_metadata?.full_name as string) || "Delivery Partner",
            phone: dbProfile?.phone || "",
            email: dbProfile?.email || authData.user.email || "",
            vehicleType: dbProfile?.vehicle_type || "bike",
            vehicleNumber: dbProfile?.vehicle_number || "",
            drivingLicenseNumber: dbProfile?.driving_license_number || "",
            licenseExpiryDate: dbProfile?.license_expiry_date || undefined,
            rcNumber: dbProfile?.rc_number || "",
            drivingLicenseUrl: dbProfile?.driving_license_url || "",
            rcDocUrl: dbProfile?.rc_doc_url || "",
            aadhaarDocUrl: dbProfile?.aadhaar_doc_url || "",
            selfieUrl: dbProfile?.selfie_url || "",
            city: dbProfile?.city || "Bengaluru",
            preferredZone: dbProfile?.preferred_zone || "Central",
            verificationStatus: statusVal,
            verificationNotes: dbProfile?.verification_notes || undefined,
            rejectionReason: dbProfile?.rejection_reason || undefined,
            isOnline: Boolean(dbProfile?.is_online),
            isAvailable: Boolean(dbProfile?.is_available ?? true),
            maxConcurrentOrders: 2,
            activeOrdersCount: dbProfile?.active_orders_count || 0,
            currentLat: dbProfile?.current_lat || DEFAULT_LAT,
            currentLng: dbProfile?.current_lng || DEFAULT_LNG,
            ratingAvg: 4.9,
            totalDeliveries: dbProfile?.total_deliveries || 0,
            onTimeRate: 98,
            createdAt: dbProfile?.created_at || authData.user.created_at,
            updatedAt: dbProfile?.updated_at || new Date().toISOString(),
          };
          setRider(currentRider);
        } else {
          setRider(null);
        }

        const fallback = readDemoState();
        setDemoState(fallback);
        setActiveOrders(fallback.activeOrders);
        setAvailableOrders(
          DEMO_DELIVERY_ORDERS.filter(
            (order) =>
              fallback.availableOrderIds.includes(order.id) &&
              order.orderStatus === "ready_for_pickup" &&
              !fallback.dismissedIds.includes(order.id)
          )
        );
        setHistoryOrders(fallback.historyOrders);
        setCurrentLat(fallback.lat);
        setCurrentLng(fallback.lng);
      } catch (caught) {
        setError(caught instanceof Error ? caught.message : "Failed to sync delivery data");
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    []
  );

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    if (!navigator.geolocation) return;
    const watchId = navigator.geolocation.watchPosition(
      (position) => {
        const lat = position.coords.latitude;
        const lng = position.coords.longitude;
        setCurrentLat(lat);
        setCurrentLng(lng);
        setDemoState((previous) => ({ ...previous, lat, lng }));
      },
      () => undefined,
      { enableHighAccuracy: true, maximumAge: 10000, timeout: 15000 }
    );
    return () => navigator.geolocation.clearWatch(watchId);
  }, []);

  const stats = useMemo<DeliveryStats>(() => {
    const deliveredToday = historyOrders.filter(
      (order) => order.deliveryStatus === "delivered" && isToday(order.deliveredAt || order.createdAt)
    );
    const todayEarnings = deliveredToday.reduce((total, order) => total + payoutOf(order), 0);
    return {
      todayEarnings,
      todayDeliveries: deliveredToday.length,
      activeOrders: activeOrders.length,
      shiftDurationMins: 240,
      onTimeRate: rider?.onTimeRate || 98,
      ratingAvg: rider?.ratingAvg || 4.9,
      weeklyEarnings: WEEKLY_BASE + todayEarnings,
      pendingSettlements: 0,
      totalDistanceKm: deliveredToday.reduce((total, order) => total + Number(order.distanceKm || 0), 0),
    };
  }, [activeOrders.length, historyOrders, rider?.onTimeRate, rider?.ratingAvg]);

  const toggleDuty = useCallback(
    async (isOnline: boolean, lat?: number, lng?: number): Promise<DeliveryActionResult> => {
      setRider((prev) => (prev ? { ...prev, isOnline } : prev));
      setDemoState((previous) => {
        const next = { ...previous, online: isOnline };
        writeDemoState(next);
        return next;
      });

      const { data: authData } = await supabase.auth.getUser();
      if (authData?.user) {
        try {
          await supabase
            .from("delivery_profiles")
            .update({
              is_online: isOnline,
              current_lat: lat || currentLat,
              current_lng: lng || currentLng,
              updated_at: new Date().toISOString(),
            })
            .eq("user_id", authData.user.id);
        } catch {
          // Handled via local state
        }

        try {
          await supabase
            .from("delivery_partners")
            .update({
              is_online: isOnline,
              current_lat: lat || currentLat,
              current_lng: lng || currentLng,
              updated_at: new Date().toISOString(),
            })
            .eq("user_id", authData.user.id);
        } catch {
          // Non-blocking
        }
      }

      return { success: true };
    },
    [currentLat, currentLng]
  );

  const claimOrder = useCallback(
    async (orderId: string): Promise<DeliveryActionResult> => {
      if (rider && rider.verificationStatus !== "Approved") {
        return { success: false, error: "Only approved delivery partners can claim orders." };
      }

      const order = DEMO_DELIVERY_ORDERS.find((item) => item.id === orderId);
      if (!order) return { success: false, error: "Order is no longer available." };
      setDemoState((previous) => {
        const next: DemoState = {
          ...previous,
          availableOrderIds: previous.availableOrderIds.filter((id) => id !== orderId),
          dismissedIds: [...new Set([...previous.dismissedIds, orderId])],
          activeOrders: [
            {
              ...order,
              deliveryStatus: "assigned",
              deliveryPartnerId: rider?.id || DEMO_RIDERS[0].id,
              assignedAt: new Date().toISOString(),
            },
            ...previous.activeOrders.filter((item) => item.id !== orderId),
          ],
        };
        writeDemoState(next);
        return next;
      });
      return { success: true };
    },
    [rider]
  );

  const rejectOrder = useCallback((orderId: string) => {
    setDemoState((previous) => {
      const next = {
        ...previous,
        dismissedIds: [...new Set([...previous.dismissedIds, orderId])],
        availableOrderIds: previous.availableOrderIds.filter((id) => id !== orderId),
      };
      writeDemoState(next);
      return next;
    });
  }, []);

  const advanceStatus = useCallback(
    async (orderId: string, newStatus: DeliveryStatus, otp?: string): Promise<DeliveryActionResult> => {
      if (newStatus === "delivered") {
        const current = demoState.activeOrders.find((order) => order.id === orderId);
        if (!current) return { success: false, error: "No active delivery found." };
        const completed: DeliveryOrder = {
          ...current,
          deliveryStatus: "delivered",
          deliveredAt: new Date().toISOString(),
          deliveryOtp: otp || current.deliveryOtp || "1234",
        };
        setDemoState((previous) => {
          const finished = previous.activeOrders.find((order) => order.id === orderId) || completed;
          const next = {
            ...previous,
            activeOrders: previous.activeOrders.filter((order) => order.id !== orderId),
            historyOrders: [
              {
                ...finished,
                deliveryStatus: "delivered" as DeliveryStatus,
                deliveredAt: new Date().toISOString(),
              },
              ...previous.historyOrders,
            ],
          };
          writeDemoState(next);
          return next;
        });
        return { success: true };
      }

      setDemoState((previous) => {
        const next = {
          ...previous,
          activeOrders: previous.activeOrders.map((order) =>
            order.id === orderId ? { ...order, deliveryStatus: newStatus } : order
          ),
        };
        writeDemoState(next);
        return next;
      });
      return { success: true };
    },
    [demoState.activeOrders]
  );

  const saveProfile = useCallback(
    async (
      values: DeliveryProfileFormValues,
      submit: boolean
    ): Promise<{ success: boolean; error?: string; status?: string }> => {
      try {
        const { data: rpcRes, error: rpcErr } = await supabase.rpc("delivery_save_profile", {
          p_fields: values,
          p_submit: submit,
        });

        if (!rpcErr && rpcRes) {
          const payload = rpcRes as { status?: string };
          await loadData({ silent: true });
          return { success: true, status: payload.status };
        }

        const { data: authData } = await supabase.auth.getUser();
        if (!authData?.user) {
          return { success: false, error: "Authentication required to update profile." };
        }

        const nextStatus = submit ? "Pending Admin Approval" : "Incomplete Profile";
        await supabase
          .from("delivery_profiles")
          .update({
            full_name: values.fullName,
            phone: values.phone,
            email: values.email,
            address: values.address,
            city: values.city,
            pincode: values.pincode,
            vehicle_type: values.vehicleType,
            vehicle_number: values.vehicleNumber,
            driving_license_number: values.drivingLicenseNumber,
            license_expiry_date: values.licenseExpiryDate || null,
            rc_number: values.rcNumber,
            driving_license_url: values.drivingLicenseUrl,
            rc_doc_url: values.rcDocUrl,
            aadhaar_doc_url: values.aadhaarDocUrl,
            selfie_url: values.selfieUrl,
            verification_status: nextStatus,
            updated_at: new Date().toISOString(),
          })
          .eq("user_id", authData.user.id);

        await loadData({ silent: true });
        return { success: true, status: nextStatus };
      } catch (err: unknown) {
        return { success: false, error: err instanceof Error ? err.message : "Failed to update profile." };
      }
    },
    [loadData]
  );

  return {
    loading,
    refreshing,
    error,
    mode,
    rider,
    activeOrders,
    availableOrders,
    historyOrders,
    stats,
    currentLat,
    currentLng,
    reload: loadData,
    saveProfile,
    toggleDuty,
    claimOrder,
    rejectOrder,
    advanceStatus,
  };
}
