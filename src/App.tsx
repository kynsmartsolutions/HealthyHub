import { useState } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { CartProvider, useCart } from "./context/CartContext";
import { HealthProfileProvider } from "./context/HealthProfileContext";
import { ToastProvider } from "./context/ToastContext";
import { LocationProvider } from "./context/LocationContext";
import { ShopOwnerPortal } from "./pages/portal/ShopOwnerPortal";
import { PortalLogin } from "./pages/portal/PortalLogin";
import { PortalGuard } from "./components/PortalGuard";
import { AdminPortal } from "./pages/portal/AdminPortal";
import { DeliveryPortal } from "./pages/portal/DeliveryPortal";
import { Navbar } from "./components/Navbar";
import { Footer } from "./components/Footer";
import { CartDrawer } from "./components/CartDrawer";
import { SearchOverlay } from "./components/SearchOverlay";
import { RouteAnnouncer, ScrollToTop } from "./components/ScrollHelpers";
import { CUSTOMER_ANNOUNCEMENT_AUDIENCES, PlatformAnnouncementBanner } from "./components/PlatformAnnouncementBanner";
import { HealthProfileModal } from "./components/HealthProfileModal";
import { OrderSummaryModal } from "./components/OrderSummaryModal";
import { HomePage } from "./pages/HomePage";
import { MenuPage } from "./pages/MenuPage";
import { HealthyMealsPage } from "./pages/HealthyMealsPage";
import { ShopsPage } from "./pages/ShopsPage";
import { ShopDetailPage } from "./pages/ShopDetailPage";
import { CheckoutPage } from "./pages/CheckoutPage";
import { OrderConfirmationPage } from "./pages/OrderConfirmationPage";
import { SubscriptionsPage } from "./pages/SubscriptionsPage";
import { OrdersPage } from "./pages/OrdersPage";
import { SupportPage } from "./pages/SupportPage";
import { CategoryPage, ProductPage, StaticPage } from "./pages/DetailPages";
import { NotFound } from "./pages/NotFound";

const staticRoutes = ["about", "nutrition", "privacy", "terms"];

function isPortalPath(pathname: string): boolean {
  return (
    pathname === "/login" ||
    pathname === "/register" ||
    pathname === "/signin" ||
    pathname === "/signup" ||
    pathname === "/shop-owner" ||
    pathname.startsWith("/shop-owner/") ||
    pathname === "/admin" ||
    pathname.startsWith("/admin/") ||
    pathname === "/delivery" ||
    pathname.startsWith("/delivery/") ||
    pathname === "/delivery-partner" ||
    pathname.startsWith("/delivery-partner/")
  );
}

function AppShell() {
  const [searchOpen, setSearchOpen] = useState(false);
  const { isCheckoutOpen, closeCheckout } = useCart();
  const location = useLocation();
  const isFullScreenPortal = isPortalPath(location.pathname);

  return (
    <>
      <ScrollToTop />
      <RouteAnnouncer />

      {!isFullScreenPortal && (
        <a className="skip-link" href="#main-content">
          Skip to main content
        </a>
      )}

      {!isFullScreenPortal && <Navbar onOpenSearch={() => setSearchOpen(true)} />}

      {!isFullScreenPortal && <PlatformAnnouncementBanner audiences={CUSTOMER_ANNOUNCEMENT_AUDIENCES} />}

      <main id="main-content" tabIndex={-1} className={isFullScreenPortal ? "app-main--portal" : undefined}>
        <Routes>
          <Route path="/" element={<Navigate to="/home" replace />} />
          <Route path="/home" element={<PortalGuard kind="customer"><HomePage /></PortalGuard>} />
          <Route path="/menu" element={<PortalGuard kind="customer"><MenuPage /></PortalGuard>} />
          <Route path="/shops" element={<PortalGuard kind="customer"><ShopsPage /></PortalGuard>} />
          <Route path="/shops/:slug" element={<PortalGuard kind="customer"><ShopDetailPage /></PortalGuard>} />
          <Route path="/customize" element={<Navigate to="/menu" replace />} />
          <Route path="/meals" element={<PortalGuard kind="customer"><HealthyMealsPage /></PortalGuard>} />
          <Route path="/checkout" element={<PortalGuard kind="customer"><CheckoutPage /></PortalGuard>} />
          <Route path="/order-confirmation/:orderId" element={<PortalGuard kind="customer"><OrderConfirmationPage /></PortalGuard>} />
          <Route path="/subscriptions" element={<PortalGuard kind="customer"><SubscriptionsPage /></PortalGuard>} />
          <Route path="/orders" element={<PortalGuard kind="customer"><OrdersPage /></PortalGuard>} />
          <Route path="/track" element={<PortalGuard kind="customer"><OrdersPage /></PortalGuard>} />
          <Route path="/contact" element={<PortalGuard kind="customer"><SupportPage /></PortalGuard>} />
          <Route path="/faq" element={<PortalGuard kind="customer"><SupportPage /></PortalGuard>} />
          <Route path="/support" element={<PortalGuard kind="customer"><SupportPage /></PortalGuard>} />
          {staticRoutes.map((key) => (
            <Route key={key} path={`/${key}`} element={<PortalGuard kind="customer"><StaticPage pageKey={key} /></PortalGuard>} />
          ))}
          <Route path="/category/:slug" element={<PortalGuard kind="customer"><CategoryPage /></PortalGuard>} />
          <Route path="/product/:slug" element={<PortalGuard kind="customer"><ProductPage /></PortalGuard>} />

          {/* Customer Authentication */}
          <Route path="/login" element={<PortalLogin kind="customer" initialMode="login" />} />
          <Route path="/register" element={<PortalLogin kind="customer" initialMode="register" />} />
          <Route path="/signin" element={<Navigate to="/login" replace />} />
          <Route path="/signup" element={<Navigate to="/register" replace />} />

          <Route path="/shop" element={<Navigate to="/shop-owner/dashboard" replace />} />
          <Route path="/shop-owner" element={<Navigate to="/shop-owner/dashboard" replace />} />
          <Route path="/shop-owner/login" element={<PortalLogin kind="shop" />} />
          <Route path="/shop-owner/*" element={<PortalGuard kind="shop"><ShopOwnerPortal /></PortalGuard>} />

          <Route path="/admin" element={<Navigate to="/admin/dashboard" replace />} />
          <Route path="/admin/login" element={<PortalLogin kind="admin" />} />
          <Route path="/admin/*" element={<PortalGuard kind="admin"><AdminPortal /></PortalGuard>} />

          <Route path="/delivery/login" element={<PortalLogin kind="delivery" />} />
          <Route path="/delivery-partner/login" element={<Navigate to="/delivery/login" replace />} />
          <Route path="/delivery" element={<Navigate to="/delivery/orders" replace />} />
          <Route path="/delivery-partner" element={<Navigate to="/delivery/orders" replace />} />
          <Route path="/delivery/*" element={<PortalGuard kind="delivery"><DeliveryPortal /></PortalGuard>} />
          <Route path="/delivery-partner/*" element={<PortalGuard kind="delivery"><DeliveryPortal /></PortalGuard>} />

          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>

      {!isFullScreenPortal && <Footer />}
      {!isFullScreenPortal && <CartDrawer />}
      {!isFullScreenPortal && <SearchOverlay open={searchOpen} onClose={() => setSearchOpen(false)} />}
      {!isFullScreenPortal && <HealthProfileModal />}
      {!isFullScreenPortal && <OrderSummaryModal isOpen={isCheckoutOpen} onClose={closeCheckout} />}
    </>
  );
}

export default function App() {
  return (
    <ToastProvider>
      <LocationProvider>
        <HealthProfileProvider>
          <CartProvider>
            <AppShell />
          </CartProvider>
        </HealthProfileProvider>
      </LocationProvider>
    </ToastProvider>
  );
}
