import { useEffect, useState } from "react";

export interface NetworkStatus {
  online: boolean;
  label: string;
  detail: string;
  bars: number;
}

interface NetworkInformationLike {
  type?: string;
  effectiveType?: string;
  downlink?: number;
  rtt?: number;
  saveData?: boolean;
  addEventListener?: (type: string, listener: () => void) => void;
  removeEventListener?: (type: string, listener: () => void) => void;
}

function normalizeEffectiveType(value: string | undefined): string {
  if (!value) return "";
  if (value === "slow-2g") return "2G";
  if (value === "2g" || value === "3g" || value === "4g") return value.toUpperCase();
  return "";
}

function readNetwork(): NetworkStatus {
  if (typeof navigator === "undefined") {
    return { online: true, label: "Online", detail: "Network status available", bars: 3 };
  }

  const online = navigator.onLine;
  if (!online) {
    return { online: false, label: "No Signal", detail: "Mobile network unavailable", bars: 0 };
  }

  const connection = (navigator as Navigator & { connection?: NetworkInformationLike }).connection;
  const effectiveType = normalizeEffectiveType(connection?.effectiveType);
  const connectionType = connection?.type?.toLowerCase();

  let label = effectiveType || "Online";
  if (connectionType === "wifi") label = "Wi-Fi";
  else if (connectionType === "ethernet") label = "LAN";
  else if (connectionType === "cellular" && effectiveType) label = effectiveType;
  else if (connectionType && connectionType !== "unknown") {
    label = connectionType.charAt(0).toUpperCase() + connectionType.slice(1);
  }

  const downlink = typeof connection?.downlink === "number" ? `${connection.downlink.toFixed(1)} Mbps` : "";
  const rtt = typeof connection?.rtt === "number" ? `${Math.round(connection.rtt)} ms` : "";
  const detailParts = [label, downlink, rtt].filter(Boolean);
  if (connection?.saveData) detailParts.push("Data Saver");

  const bars = effectiveType === "2G" ? 1 : effectiveType === "3G" ? 2 : effectiveType === "4G" ? 3 : connectionType === "wifi" ? 3 : 2;

  return {
    online: true,
    label,
    detail: detailParts.join(" • ") || "Mobile network connected",
    bars,
  };
}

export function useNetworkStatus(): NetworkStatus {
  const [status, setStatus] = useState<NetworkStatus>(() => readNetwork());

  useEffect(() => {
    const update = () => setStatus(readNetwork());
    const connection = (navigator as Navigator & { connection?: NetworkInformationLike }).connection;

    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    connection?.addEventListener?.("change", update);

    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
      connection?.removeEventListener?.("change", update);
    };
  }, []);

  return status;
}
