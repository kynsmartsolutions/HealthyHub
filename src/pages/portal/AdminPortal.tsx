import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useToast } from "../../context/ToastContext";
import { useAdminData } from "../../hooks/useAdminData";
import { signOutPortal } from "../../lib/portalAuth";
import { Icon } from "./shop/ui";
import type { IconName } from "./shop/ui";

import { AdminDashboardView } from "../../components/admin/views/AdminDashboardView";
import { AdminVerificationsView } from "../../components/admin/views/AdminVerificationsView";
import { AdminShopsView } from "../../components/admin/views/AdminShopsView";
import { AdminOrdersView } from "../../components/admin/views/AdminOrdersView";
import { AdminCatalogView } from "../../components/admin/views/AdminCatalogView";
import { AdminCustomersView } from "../../components/admin/views/AdminCustomersView";
import { AdminSubscriptionsView } from "../../components/admin/views/AdminSubscriptionsView";
import { AdminSettlementsView } from "../../components/admin/views/AdminSettlementsView";
import { AdminRefundsView } from "../../components/admin/views/AdminRefundsView";
import { AdminReviewsView } from "../../components/admin/views/AdminReviewsView";
import { AdminAnalyticsView } from "../../components/admin/views/AdminAnalyticsView";
import { AdminReportsView } from "../../components/admin/views/AdminReportsView";
import { AdminAnnouncementsView } from "../../components/admin/views/AdminAnnouncementsView";
import { AdminSupportView } from "../../components/admin/views/AdminSupportView";
import { AdminSettingsView } from "../../components/admin/views/AdminSettingsView";

interface AdminNavItem {
  id: string;
  label: string;
  icon: IconName;
  route: string;
  badge?: number;
}

export function AdminPortal() {
  const { notify } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const data = useAdminData();

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [search, setSearch] = useState("");
  const popoverRef = useRef<HTMLDivElement | null>(null);

  // Scroll to top on route change
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
  }, [location.pathname]);

  // Click outside to close notification popover
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (popoverRef.current && !popoverRef.current.contains(event.target as Node)) {
        setNotifOpen(false);
      }
    }
    if (notifOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [notifOpen]);

  // Derive route directly from URL
  const cleanPath = location.pathname.replace(/^\/admin\/?/, "").toLowerCase();
  const pathParts = cleanPath.split("/").filter(Boolean);
  const primaryRoute = pathParts[0] || "dashboard";

  // Sidebar Items
  const navItems = useMemo<AdminNavItem[]>(() => {
    return [
      { id: "dashboard", label: "Overview", icon: "dashboard", route: "dashboard" },
      {
        id: "verifications",
        label: "KYC Verification",
        icon: "shield",
        route: "verifications",
        badge: data.stats.pendingVerifications > 0 ? data.stats.pendingVerifications : undefined,
      },
      { id: "shops", label: "Kitchens", icon: "store", route: "shops" },
      { id: "orders", label: "Orders", icon: "orders", route: "orders" },
      { id: "catalog", label: "Menu Catalog", icon: "menu", route: "catalog" },
      { id: "customers", label: "Users & CRM", icon: "profile", route: "customers" },
      { id: "subscriptions", label: "Subscriptions", icon: "document", route: "subscriptions" },
      {
        id: "settlements",
        label: "Settlements",
        icon: "wallet",
        route: "settlements",
        badge: data.stats.pendingSettlements > 0 ? data.stats.pendingSettlements : undefined,
      },
      {
        id: "refunds",
        label: "Refunds",
        icon: "refresh",
        route: "refunds",
        badge: data.stats.pendingRefunds > 0 ? data.stats.pendingRefunds : undefined,
      },
      { id: "reviews", label: "Reviews", icon: "star", route: "reviews" },
      { id: "analytics", label: "Analytics", icon: "analytics", route: "analytics" },
      { id: "reports", label: "Reports", icon: "download", route: "reports" },
      { id: "announcements", label: "Announcements", icon: "megaphone", route: "announcements" },
      {
        id: "support",
        label: "Support Desk",
        icon: "bell",
        route: "support",
        badge: data.stats.openSupportTickets > 0 ? data.stats.openSupportTickets : undefined,
      },
      { id: "settings", label: "System Settings", icon: "profile", route: "settings" },
    ];
  }, [data.stats]);

  const handleNavClick = (route: string) => {
    setSidebarOpen(false);
    navigate(`/admin/${route}`);
  };

  // Topbar quick search results
  const searchResults = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return { orders: [], shops: [], products: [] };
    return {
      orders: data.orders
        .filter(
          (o) =>
            o.orderNumber.toLowerCase().includes(q) ||
            o.customerName.toLowerCase().includes(q) ||
            o.customerPhone.includes(q)
        )
        .slice(0, 4),
      shops: data.shops
        .filter((s) => s.name.toLowerCase().includes(q) || s.locality.toLowerCase().includes(q))
        .slice(0, 3),
      products: data.products
        .filter((p) => p.name.toLowerCase().includes(q) || p.category.toLowerCase().includes(q))
        .slice(0, 3),
    };
  }, [search, data.orders, data.shops, data.products]);

  return (
    <div className="hh-admin">
      {/* Mobile Scrim */}
      {sidebarOpen && (
        <button
          type="button"
          className="hh-sidebar-scrim"
          aria-label="Close menu"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar Navigation */}
      <aside className={`hh-sidebar ${sidebarOpen ? "is-open" : ""}`}>
        <div className="hh-sidebar__brand">
          <span className="hh-sidebar__logo">HH</span>
          <div>
            <strong>HealthyHub</strong>
            <span>Super Admin Console</span>
          </div>
          <button
            type="button"
            className="hh-sidebar__close"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close navigation"
          >
            <Icon name="close" size={16} />
          </button>
        </div>

        <div className="hh-sidebar__label">Platform Modules</div>
        <nav className="hh-sidebar__nav" aria-label="Super Admin Navigation">
          {navItems.map((item) => {
            const isActive =
              primaryRoute === item.route ||
              (item.route === "dashboard" && (primaryRoute === "dashboard" || primaryRoute === "")) ||
              (item.route === "customers" && primaryRoute === "users") ||
              (item.route === "settlements" && primaryRoute === "earnings") ||
              (item.route === "announcements" && primaryRoute === "notifications");

            return (
              <button
                key={item.id}
                type="button"
                className={`hh-nav-item ${isActive ? "is-active" : ""}`}
                onClick={() => handleNavClick(item.route)}
              >
                <span className="hh-nav-item__icon">
                  <Icon name={item.icon} size={16} />
                </span>
                <span className="hh-nav-item__label whitespace-nowrap">{item.label}</span>
                {item.badge != null && <span className="hh-nav-item__badge">{item.badge}</span>}
              </button>
            );
          })}
        </nav>

        <div className="hh-sidebar__footer" style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <button
            type="button"
            className="hh-profile-button"
            onClick={() => handleNavClick("settings")}
            title="HealthyHub Super Admin"
            style={{ flex: 1 }}
          >
            <span className="hh-avatar hh-avatar--initial">
              {"H"}
            </span>
            <span className="hh-profile-button__text">
              <strong className="whitespace-nowrap">HealthyHub Super Admin</strong>
              <small className="whitespace-nowrap">admin@healthyhub.in</small>
            </span>
          </button>
          <button
            type="button"
            onClick={async () => {
              await signOutPortal("admin");
              navigate("/admin/login", { replace: true });
            }}
            className="hh-btn hh-btn--ghost hh-btn--xs"
            title="Log out of Admin Portal"
            aria-label="Log out of Admin"
            style={{ padding: "6px 8px", color: "#ef4444" }}
          >
            <Icon name="logout" size={15} />
          </button>
        </div>
      </aside>

      {/* Main Content Shell */}
      <div className="hh-admin__body">
        {/* Sticky Topbar */}
        <header className="hh-topbar">
          <button
            type="button"
            className="hh-topbar__menu"
            onClick={() => setSidebarOpen(true)}
            aria-label="Open navigation menu"
          >
            <Icon name="menu" size={20} />
          </button>

          {/* Quick Search */}
          <div className="shopx-search" style={{ flex: 1, maxWidth: "420px", position: "relative" }}>
            <Icon name="search" size={16} />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search orders, kitchens, meals..."
              aria-label="Global admin search"
            />
            {search && (
              <button
                type="button"
                className="shopx-search__clear"
                onClick={() => setSearch("")}
                aria-label="Clear search"
              >
                <Icon name="close" size={14} />
              </button>
            )}

            {/* Live Search Results Dropdown */}
            {search && (
              <div className="shopx-search__results">
                {searchResults.orders.length === 0 &&
                  searchResults.shops.length === 0 &&
                  searchResults.products.length === 0 && (
                    <p>No results found for “{search}”.</p>
                  )}

                {searchResults.orders.map((o) => (
                  <button
                    key={o.id}
                    type="button"
                    onClick={() => {
                      setSearch("");
                      navigate(`/admin/orders`);
                    }}
                  >
                    <Icon name="orders" size={15} />
                    <span>
                      <strong>#{o.orderNumber.replace(/^HH-?/i, "")}</strong>
                      <small>{o.customerName} · {o.shopName}</small>
                    </span>
                  </button>
                ))}

                {searchResults.shops.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => {
                      setSearch("");
                      navigate(`/admin/verifications?shopId=${s.id}`);
                    }}
                  >
                    <Icon name="store" size={15} />
                    <span>
                      <strong>{s.name}</strong>
                      <small>{s.locality} ({s.verificationStatus || "Pending"})</small>
                    </span>
                  </button>
                ))}

                {searchResults.products.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      setSearch("");
                      navigate(`/admin/catalog`);
                    }}
                  >
                    <Icon name="menu" size={15} />
                    <span>
                      <strong>{p.name}</strong>
                      <small>{p.category}</small>
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Actions & Alerts */}
          <div className="hh-topbar__actions">
            <button
              type="button"
              className="hh-btn hh-btn--ghost hh-btn--xs"
              onClick={async () => {
                await data.reload();
                notify("Dashboard metrics updated", "info");
              }}
              title="Refresh dashboard data"
              style={{
                fontSize: "12px",
                display: "inline-flex",
                alignItems: "center",
                gap: "5px",
                border: "1px solid #cbd5e1",
                background: "#f8fafc",
                padding: "5px 10px",
                borderRadius: "8px",
                cursor: "pointer",
                fontWeight: 600,
              }}
            >
              <Icon name="refresh" size={13} />
              <span>Refresh</span>
            </button>

            <span className="hh-live">
              <span />
              Live Operations
            </span>

            {/* Notification Bell & Popover */}
            <div style={{ position: "relative" }} ref={popoverRef}>
              <button
                type="button"
                className="hh-icon-btn hh-bell"
                onClick={() => setNotifOpen((prev) => !prev)}
                aria-label="Platform Alerts"
                aria-expanded={notifOpen}
              >
                <Icon name="bell" size={17} />
                {(data.stats.pendingVerifications > 0 || data.stats.openSupportTickets > 0) && (
                  <em>{data.stats.pendingVerifications + data.stats.openSupportTickets}</em>
                )}
              </button>

              {notifOpen && (
                <div className="admin-notif-popover">
                  <div className="admin-notif-popover__head">
                    <strong>Operational Alerts</strong>
                  </div>
                  <div className="admin-notif-popover__list">
                    {data.stats.pendingVerifications > 0 && (
                      <button
                        type="button"
                        className="admin-notif-popover__item is-unread"
                        onClick={() => {
                          setNotifOpen(false);
                          navigate("/admin/verifications");
                        }}
                      >
                        <span style={{ color: "#d97706" }}><Icon name="shield" size={16} /></span>
                        <div className="admin-notif-popover__item-text">
                          <strong>{data.stats.pendingVerifications} Kitchens Awaiting KYC</strong>
                          <p>Partners waiting for license and document review.</p>
                        </div>
                      </button>
                    )}

                    {data.stats.openSupportTickets > 0 && (
                      <button
                        type="button"
                        className="admin-notif-popover__item is-unread"
                        onClick={() => {
                          setNotifOpen(false);
                          navigate("/admin/support");
                        }}
                      >
                        <span style={{ color: "#ef4444" }}><Icon name="bell" size={16} /></span>
                        <div className="admin-notif-popover__item-text">
                          <strong>{data.stats.openSupportTickets} Open Support Tickets</strong>
                          <p>Kitchen partners requiring assistance.</p>
                        </div>
                      </button>
                    )}

                    {data.stats.pendingRefunds > 0 && (
                      <button
                        type="button"
                        className="admin-notif-popover__item is-unread"
                        onClick={() => {
                          setNotifOpen(false);
                          navigate("/admin/refunds");
                        }}
                      >
                        <span style={{ color: "#b91c1c" }}><Icon name="refresh" size={16} /></span>
                        <div className="admin-notif-popover__item-text">
                          <strong>{data.stats.pendingRefunds} Pending Customer Refunds</strong>
                          <p>Refund claims awaiting gateway transfer.</p>
                        </div>
                      </button>
                    )}

                    {data.stats.pendingVerifications === 0 &&
                      data.stats.openSupportTickets === 0 &&
                      data.stats.pendingRefunds === 0 && (
                        <div style={{ padding: "24px 16px", textAlign: "center", color: "#64748b", fontSize: "13px" }}>
                          All operational queues are clear!
                        </div>
                      )}
                  </div>
                  <div className="admin-notif-popover__foot">
                    <button
                      type="button"
                      onClick={() => {
                        setNotifOpen(false);
                        navigate("/admin/dashboard");
                      }}
                    >
                      View Operations Command &rarr;
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Admin Profile Dropdown */}
            <div style={{ position: "relative" }}>
              <button
                type="button"
                className="hh-topbar__profile"
                onClick={() => setProfileOpen((prev) => !prev)}
                aria-expanded={profileOpen}
              >
                <span className="hh-avatar hh-avatar--initial">
                  {"H"}
                </span>
                <span>
                  <strong>Super Admin</strong>
                  <small>Platform Administrator</small>
                </span>
                <Icon name="chevron" size={14} />
              </button>

              {profileOpen && (
                <div className="hh-profile-menu hh-profile-menu--top">
                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen(false);
                      navigate("/admin/settings");
                    }}
                  >
                    <Icon name="shield" size={15} /> Platform Settings
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      setProfileOpen(false);
                      await signOutPortal("admin");
                      navigate("/admin/login", { replace: true });
                    }}
                    style={{ color: "#ef4444" }}
                  >
                    <Icon name="logout" size={15} /> Logout Admin
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Content Area */}
        <main className="hh-admin-main">
          {data.error && (
            <div
              style={{
                padding: "12px 16px",
                background: "#fef2f2",
                border: "1px solid #fecaca",
                borderRadius: "10px",
                color: "#991b1b",
                marginBottom: "20px",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
              }}
            >
              <span>{data.error}</span>
              <button
                type="button"
                className="hh-btn hh-btn--xs hh-btn--ghost"
                onClick={() => void data.reload()}
              >
                Retry
              </button>
            </div>
          )}

          {/* Module Views Router */}
          {(primaryRoute === "dashboard" || primaryRoute === "") && (
            <AdminDashboardView data={data} />
          )}

          {primaryRoute === "verifications" && (
            <AdminVerificationsView data={data} />
          )}

          {primaryRoute === "shops" && (
            <AdminShopsView data={data} />
          )}

          {primaryRoute === "orders" && (
            <AdminOrdersView data={data} />
          )}

          {primaryRoute === "catalog" && (
            <AdminCatalogView data={data} />
          )}

          {(primaryRoute === "customers" || primaryRoute === "users") && (
            <AdminCustomersView data={data} />
          )}

          {primaryRoute === "subscriptions" && (
            <AdminSubscriptionsView data={data} />
          )}

          {(primaryRoute === "settlements" || primaryRoute === "earnings") && (
            <AdminSettlementsView data={data} />
          )}

          {primaryRoute === "refunds" && (
            <AdminRefundsView data={data} />
          )}

          {primaryRoute === "reviews" && (
            <AdminReviewsView data={data} />
          )}

          {primaryRoute === "analytics" && (
            <AdminAnalyticsView data={data} />
          )}

          {primaryRoute === "reports" && (
            <AdminReportsView data={data} />
          )}

          {(primaryRoute === "announcements" || primaryRoute === "notifications") && (
            <AdminAnnouncementsView data={data} />
          )}

          {primaryRoute === "support" && (
            <AdminSupportView data={data} />
          )}

          {primaryRoute === "settings" && (
            <AdminSettingsView data={data} />
          )}
        </main>
      </div>

      {/* Mobile Bottom Quick Navigation */}
      <nav className="shopx-bottomnav" aria-label="Quick Mobile Navigation">
        <button
          type="button"
          className={primaryRoute === "dashboard" || primaryRoute === "" ? "is-active" : ""}
          onClick={() => navigate("/admin/dashboard")}
        >
          <Icon name="dashboard" size={20} />
          <span>Home</span>
        </button>
        <button
          type="button"
          className={primaryRoute === "verifications" ? "is-active" : ""}
          onClick={() => navigate("/admin/verifications")}
        >
          <Icon name="shield" size={20} />
          <span>KYC</span>
          {data.stats.pendingVerifications > 0 && <b>{data.stats.pendingVerifications}</b>}
        </button>
        <button
          type="button"
          className={primaryRoute === "orders" ? "is-active" : ""}
          onClick={() => navigate("/admin/orders")}
        >
          <Icon name="orders" size={20} />
          <span>Orders</span>
        </button>
        <button
          type="button"
          className={primaryRoute === "settlements" ? "is-active" : ""}
          onClick={() => navigate("/admin/settlements")}
        >
          <Icon name="wallet" size={20} />
          <span>Payouts</span>
        </button>
        <button
          type="button"
          className={primaryRoute === "settings" ? "is-active" : ""}
          onClick={() => navigate("/admin/settings")}
        >
          <Icon name="profile" size={20} />
          <span>Settings</span>
        </button>
      </nav>
    </div>
  );
}
