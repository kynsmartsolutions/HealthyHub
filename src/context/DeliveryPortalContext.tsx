import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useDeliveryData, type DeliveryDataState } from "../hooks/useDeliveryData";
import type { DeliveryOrder } from "../types/delivery";

export type DeliveryTab = "orders" | "map" | "earnings";

interface DeliveryPortalContextValue extends DeliveryDataState {
  activeTab: DeliveryTab;
  switchTab: (tab: DeliveryTab) => void;
  isOnline: boolean;
  toggleOnline: () => Promise<void>;
  activeOrder: DeliveryOrder | null;
  nextOrderRequest: DeliveryOrder | null;
  busy: boolean;
  acceptRequest: (order: DeliveryOrder) => Promise<void>;
  rejectRequest: (orderId: string) => void;
  advanceActiveOrder: () => Promise<void>;
  sosOpen: boolean;
  setSosOpen: (open: boolean) => void;
  otpOpen: boolean;
  otpInput: string;
  setOtpInput: (value: string) => void;
  otpError: string;
  actionError: string | null;
  clearActionError: () => void;
  closeOtpModal: () => void;
  confirmDelivery: () => Promise<void>;
  celebration: boolean;
  celebrationAmount: number;
}

const DeliveryPortalContext = createContext<DeliveryPortalContextValue | null>(null);

export function DeliveryPortalProvider({ children }: { children: ReactNode }) {
  const navigate = useNavigate();
  const location = useLocation();
  const data = useDeliveryData();
  const [activeTab, setActiveTab] = useState<DeliveryTab>("orders");
  const [busy, setBusy] = useState(false);
  const [sosOpen, setSosOpen] = useState(false);
  const [otpOpen, setOtpOpen] = useState(false);
  const [otpInput, setOtpInputValue] = useState("");
  const [otpError, setOtpError] = useState("");
  const [actionError, setActionError] = useState<string | null>(null);
  const [celebration, setCelebration] = useState(false);
  const [celebrationAmount, setCelebrationAmount] = useState(0);

  const errorMessage = (caught: unknown, fallback: string) =>
    caught instanceof Error && caught.message ? caught.message : fallback;

  useEffect(() => {
    const path = location.pathname.toLowerCase();
    if (path.includes("/map")) setActiveTab("map");
    else if (path.includes("/earnings")) setActiveTab("earnings");
    else setActiveTab("orders");
  }, [location.pathname]);

  const switchTab = useCallback(
    (tab: DeliveryTab) => {
      setActiveTab(tab);
      navigate(`/delivery/${tab}`);
    },
    [navigate]
  );

  const isOnline = data.rider?.isOnline ?? true;
  const activeOrder = data.activeOrders[0] || null;
  const nextOrderRequest = isOnline ? data.availableOrders[0] || null : null;

  const clearActionError = useCallback(() => setActionError(null), []);

  const toggleOnline = useCallback(async () => {
    setActionError(null);
    setBusy(true);
    try {
      const result = await data.toggleDuty(!isOnline, data.currentLat, data.currentLng);
      if (!result.success) {
        setActionError(result.error || "Duty status could not be updated.");
      }
    } catch (caught) {
      setActionError(errorMessage(caught, "Duty status could not be updated. Check your network."));
    } finally {
      setBusy(false);
    }
  }, [data, isOnline]);

  const acceptRequest = useCallback(
    async (order: DeliveryOrder) => {
      setActionError(null);
      setBusy(true);
      try {
        const result = await data.claimOrder(order.id);
        if (!result.success) {
          setActionError(result.error || "Order could not be accepted. Try again.");
          return;
        }
        switchTab("orders");
      } catch (caught) {
        setActionError(errorMessage(caught, "Order could not be accepted. Check your network."));
      } finally {
        setBusy(false);
      }
    },
    [data, switchTab]
  );

  const rejectRequest = useCallback(
    (orderId: string) => {
      setActionError(null);
      data.rejectOrder(orderId);
    },
    [data]
  );

  const advanceActiveOrder = useCallback(async () => {
    if (!activeOrder) return;
    setActionError(null);
    setBusy(true);
    try {
      if (activeOrder.deliveryStatus === "assigned" || activeOrder.deliveryStatus === "unassigned") {
        const result = await data.advanceStatus(activeOrder.id, "reached_kitchen");
        if (!result.success) setActionError(result.error || "Could not update the pickup status.");
      } else if (activeOrder.deliveryStatus === "reached_kitchen") {
        const result = await data.advanceStatus(activeOrder.id, "picked_up");
        if (!result.success) setActionError(result.error || "Could not confirm pickup.");
      } else {
        setOtpInputValue("");
        setOtpError("");
        setOtpOpen(true);
      }
    } catch (caught) {
      setActionError(errorMessage(caught, "Status could not be updated. Check your network."));
    } finally {
      setBusy(false);
    }
  }, [activeOrder, data]);

  const closeOtpModal = useCallback(() => {
    setOtpOpen(false);
    setOtpError("");
  }, []);

  const confirmDelivery = useCallback(async () => {
    if (!activeOrder) return;
    const otp = otpInput.trim();
    if (!/^\d{4,6}$/.test(otp)) {
      setOtpError("Enter the 4-digit code given by the customer.");
      return;
    }

    setBusy(true);
    try {
      const result = await data.advanceStatus(activeOrder.id, "delivered", otp);
      if (!result.success) {
        setOtpError(result.error || "Delivery could not be confirmed. Try again.");
        return;
      }

      setCelebrationAmount(
        activeOrder.riderBaseFee + activeOrder.riderTip + activeOrder.riderBonus
      );
      setOtpOpen(false);
      setOtpInputValue("");
      setOtpError("");
      setCelebration(true);
      window.setTimeout(() => {
        setCelebration(false);
        switchTab("orders");
      }, 1800);
    } catch (caught) {
      setOtpError(errorMessage(caught, "Delivery could not be confirmed. Check your network."));
    } finally {
      setBusy(false);
    }
  }, [activeOrder, data, otpInput, switchTab]);

  const setOtpInput = useCallback((value: string) => {
    setOtpInputValue(value.replace(/\D/g, "").slice(0, 6));
    setOtpError("");
  }, []);

  const value = useMemo<DeliveryPortalContextValue>(
    () => ({
      ...data,
      activeTab,
      switchTab,
      isOnline,
      toggleOnline,
      activeOrder,
      nextOrderRequest,
      busy,
      acceptRequest,
      rejectRequest,
      advanceActiveOrder,
      sosOpen,
      setSosOpen,
      otpOpen,
      otpInput,
      setOtpInput,
      otpError,
      actionError,
      clearActionError,
      closeOtpModal,
      confirmDelivery,
      celebration,
      celebrationAmount,
    }),
    [
      activeOrder,
      activeTab,
      acceptRequest,
      actionError,
      advanceActiveOrder,
      busy,
      clearActionError,
      celebration,
      celebrationAmount,
      closeOtpModal,
      confirmDelivery,
      data,
      isOnline,
      nextOrderRequest,
      otpError,
      otpInput,
      otpOpen,
      rejectRequest,
      setOtpInput,
      sosOpen,
      switchTab,
      toggleOnline,
    ]
  );

  return <DeliveryPortalContext.Provider value={value}>{children}</DeliveryPortalContext.Provider>;
}

export function useDeliveryPortal(): DeliveryPortalContextValue {
  const context = useContext(DeliveryPortalContext);
  if (!context) throw new Error("useDeliveryPortal must be used inside DeliveryPortalProvider");
  return context;
}
