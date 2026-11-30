import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { DeliveryPortalProvider, useDeliveryPortal } from "../../context/DeliveryPortalContext";
import { DELIVERY_ANNOUNCEMENT_AUDIENCES, PlatformAnnouncementBanner } from "../../components/PlatformAnnouncementBanner";
import { useNetworkStatus } from "../../hooks/useNetworkStatus";
import { signOutPortal } from "../../lib/portalAuth";
import { DeliveryOrdersView } from "./delivery/DeliveryOrdersView";
import { DeliveryMapView } from "./delivery/DeliveryMapView";
import { DeliveryEarningsView } from "./delivery/DeliveryEarningsView";
import { DeliveryModals } from "./delivery/DeliveryModals";

function DeliveryPortalShell() {
  const portal = useDeliveryPortal();
  const network = useNetworkStatus();
  const navigate = useNavigate();
  const [isLaptop, setIsLaptop] = useState<boolean>(() => {
    return typeof window !== "undefined" ? window.innerWidth >= 900 : true;
  });

  useEffect(() => {
    const handleResize = () => {
      setIsLaptop(window.innerWidth >= 900);
    };
    handleResize();
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  const handleLogout = async () => {
    await signOutPortal("delivery");
    navigate("/delivery/login", { replace: true });
  };

  return (
    <div className={`delivery-viewport-wrapper ${isLaptop ? "delivery-viewport-wrapper--laptop" : ""}`}>
      <div className={`delivery-app-container ${isLaptop ? "delivery-app-container--laptop" : ""}`}>
        <header className="delivery-header">
          <div className="delivery-brand">
            <span className="delivery-brand-mark">HH</span>
            <div>
              <div className="delivery-brand-title">
                <strong>HealthyHub</strong>
                <span className="delivery-brand-badge">Partner</span>
              </div>
              <span className="delivery-brand-user">{portal.rider?.fullName || "Delivery Partner"}</span>
            </div>
          </div>

          {/* Desktop / Laptop Navigation Tabs */}
          <div className="delivery-laptop-nav" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={portal.activeTab === "orders"}
              onClick={() => portal.switchTab("orders")}
              className={`delivery-laptop-nav-btn ${portal.activeTab === "orders" ? "is-active" : ""}`}
            >
              Orders
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={portal.activeTab === "map"}
              onClick={() => portal.switchTab("map")}
              className={`delivery-laptop-nav-btn ${portal.activeTab === "map" ? "is-active" : ""}`}
            >
              Live Map
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={portal.activeTab === "earnings"}
              onClick={() => portal.switchTab("earnings")}
              className={`delivery-laptop-nav-btn ${portal.activeTab === "earnings" ? "is-active" : ""}`}
            >
              Earnings
            </button>
          </div>

          <div className="delivery-header-actions">
            {/* Viewport Switcher for testing and responsive flexibility */}
            <button
              type="button"
              onClick={() => setIsLaptop((prev) => !prev)}
              className="delivery-viewmode-toggle"
              title="Toggle between Laptop Dashboard view and Mobile Phone view"
              aria-label={`Switch to ${isLaptop ? "mobile" : "laptop"} view`}
            >
              {isLaptop ? "📱 Mobile View" : "💻 Laptop View"}
            </button>

            <div
              className={`delivery-network-chip ${network.online ? "is-online" : "is-offline"}`}
              title={network.detail}
              aria-label={`Mobile network: ${network.detail}`}
            >
              <span className="delivery-network-bars" data-bars={network.bars} aria-hidden="true">
                <i />
                <i />
                <i />
              </span>
              <span>{network.label}</span>
            </div>
            <button
              type="button"
              onClick={() => void portal.toggleOnline()}
              className={`delivery-duty-toggle ${portal.isOnline ? "is-online" : "is-offline"}`}
              aria-label={portal.isOnline ? "Duty status: Online. Tap to go offline." : "Duty status: Offline. Tap to go online."}
              disabled={portal.busy}
              title={portal.isOnline ? "Duty: Online. Click to go offline" : "Duty: Offline. Click to go online"}
            >
              <span className="delivery-duty-dot" />
              <span>{portal.isOnline ? "ONLINE" : "OFFLINE"}</span>
            </button>
            <button
              type="button"
              onClick={() => portal.setSosOpen(true)}
              className="delivery-sos-btn"
              title="Emergency SOS Support"
              aria-label="Emergency SOS"
            >
              SOS
            </button>
            <button
              type="button"
              onClick={() => void handleLogout()}
              className="delivery-logout-btn"
              title="Log out from Delivery Partner"
              aria-label="Log out"
              style={{
                background: "#f1f5f9",
                border: "1px solid #cbd5e1",
                borderRadius: "8px",
                padding: "6px 10px",
                fontSize: "12px",
                fontWeight: 600,
                color: "#475569",
                cursor: "pointer",
              }}
            >
              Logout
            </button>
          </div>
        </header>

        <PlatformAnnouncementBanner audiences={DELIVERY_ANNOUNCEMENT_AUDIENCES} compact />

        {/* Admin Approval Notice Banners */}
        {portal.rider?.verificationStatus === "Pending Admin Approval" && (
          <div
            className="delivery-approval-banner"
            style={{
              background: "#fef3c7",
              color: "#92400e",
              padding: "12px 14px",
              margin: "8px 12px",
              borderRadius: "8px",
              border: "1px solid #fde68a",
              fontSize: "13px",
              fontWeight: 600,
              lineHeight: 1.4,
            }}
          >
            ⏳ Your delivery partner account is awaiting Admin approval. You will be able to go online and accept delivery orders once verified.
          </div>
        )}

        {portal.rider?.verificationStatus === "Rejected" && (
          <div
            className="delivery-approval-banner"
            style={{
              background: "#fee2e2",
              color: "#991b1b",
              padding: "12px 14px",
              margin: "8px 12px",
              borderRadius: "8px",
              border: "1px solid #fecaca",
              fontSize: "13px",
              fontWeight: 600,
              lineHeight: 1.4,
            }}
          >
            ⚠️ Verification Rejected: {portal.rider.rejectionReason || "Please review your documents and resubmit for approval."}
          </div>
        )}

        {portal.rider?.verificationStatus === "Incomplete Profile" && (
          <div
            className="delivery-approval-banner"
            style={{
              background: "#f0fdf4",
              color: "#166534",
              padding: "12px 14px",
              margin: "8px 12px",
              borderRadius: "8px",
              border: "1px solid #bbf7d0",
              fontSize: "13px",
              fontWeight: 600,
              lineHeight: 1.4,
            }}
          >
            📝 Partner profile incomplete. Submit your vehicle and KYC details to request Admin approval.
          </div>
        )}

        {!network.online && (
          <div className="delivery-network-banner">
            <span>📶 {network.detail}. Live sync is paused.</span>
            <button type="button" onClick={() => void portal.reload({ silent: true })}>
              Retry
            </button>
          </div>
        )}

        {!portal.isOnline && (
          <div className="delivery-offline-banner">
            You are offline. New order requests are paused.
          </div>
        )}

        {portal.actionError && (
          <div className="delivery-action-error">
            <span>{portal.actionError}</span>
            <button type="button" onClick={portal.clearActionError}>
              Dismiss
            </button>
          </div>
        )}

        {portal.loading && <div className="delivery-loading-overlay">Syncing your delivery data…</div>}

        {portal.activeTab === "orders" && <DeliveryOrdersView />}
        {portal.activeTab === "map" && <DeliveryMapView />}
        {portal.activeTab === "earnings" && <DeliveryEarningsView />}

        <nav className="delivery-bottom-nav" aria-label="Partner Mobile Tabs">
          <button
            type="button"
            onClick={() => portal.switchTab("orders")}
            className={`delivery-nav-tab ${portal.activeTab === "orders" ? "is-active" : ""}`}
            aria-label="Orders tab"
          >
            <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M16 16v1a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h11a2 2 0 0 1 2 2v1" />
              <path d="M18 8h4a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2h-4" />
              <circle cx="8" cy="18" r="2" />
              <circle cx="18" cy="18" r="2" />
            </svg>
            <span>Orders</span>
          </button>
          <button
            type="button"
            onClick={() => portal.switchTab("map")}
            className={`delivery-nav-tab ${portal.activeTab === "map" ? "is-active" : ""}`}
            aria-label="Map tab"
          >
            <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <polygon points="3 11 22 2 13 21 11 13 3 11" />
            </svg>
            <span>Map</span>
          </button>
          <button
            type="button"
            onClick={() => portal.switchTab("earnings")}
            className={`delivery-nav-tab ${portal.activeTab === "earnings" ? "is-active" : ""}`}
            aria-label="Earnings tab"
          >
            <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <rect x="2" y="4" width="20" height="16" rx="2" />
              <line x1="12" y1="8" x2="12" y2="16" />
              <path d="M8 8h8" />
              <path d="M8 12h5" />
            </svg>
            <span>Earnings</span>
          </button>
        </nav>

        <DeliveryModals />
      </div>
    </div>
  );
}

export function DeliveryPortal() {
  return (
    <DeliveryPortalProvider>
      <DeliveryPortalShell />
    </DeliveryPortalProvider>
  );
}
