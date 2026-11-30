import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import assert from "node:assert/strict";

const root = new URL("../", import.meta.url);
const read = (path) => readFileSync(new URL(path, root), "utf8");

describe("HealthyHub Multi-Portal Authentication, Independent Sessions & Broadcasts", () => {
  it("provides customer authentication with email and password only", () => {
    const app = read("src/App.tsx");
    const navbar = read("src/components/Navbar.tsx");
    const portalAuth = read("src/lib/portalAuth.ts");

    // Routes & customer gating
    assert.match(app, /path="\/login"/);
    assert.match(app, /path="\/register"/);
    assert.match(app, /PortalLogin kind="customer"/);
    assert.match(app, /PortalGuard kind="customer"><HomePage \/><\/PortalGuard>/);
    assert.match(app, /PortalGuard kind="customer"><MenuPage \/><\/PortalGuard>/);
    assert.match(app, /PortalGuard kind="customer"><OrdersPage \/><\/PortalGuard>/);
    assert.match(app, /pathname === "\/login"/);
    assert.match(app, /pathname === "\/register"/);

    // Navbar integration & Customer Logout redirect
    assert.match(navbar, /customerSupabase\.auth\.getUser/);
    assert.match(navbar, /signOutPortal\("customer"\)/);
    assert.match(navbar, /navigate\("\/login", \{ replace: true \}\)/);
    assert.match(navbar, /to="\/login"/);

    // Customer auth functions
    assert.match(portalAuth, /signUpCustomer/);
    assert.match(portalAuth, /signInToPortal/);
    assert.match(portalAuth, /An account with this email already exists/);
  });

  it("provides delivery partner authentication with email and password only and fixes access role mapping", () => {
    const app = read("src/App.tsx");
    const portal = read("src/pages/portal/DeliveryPortal.tsx");
    const portalAuth = read("src/lib/portalAuth.ts");
    const hook = read("src/hooks/useDeliveryData.ts");

    // Route & login
    assert.match(app, /path="\/delivery\/login"/);
    assert.match(app, /PortalLogin kind="delivery"/);
    assert.match(app, /PortalGuard kind="delivery"/);

    // Role mapping handling for all aliases
    assert.match(portalAuth, /delivery_partner/);
    assert.match(portalAuth, /delivery_boy/);
    assert.match(portalAuth, /rider/);
    assert.match(portalAuth, /This account does not have delivery partner access/);

    // Admin approval notices & duty guard
    assert.match(portal, /Your delivery partner account is awaiting Admin approval/);
    assert.match(portal, /signOutPortal\("delivery"\)/);
    assert.match(portal, /delivery-viewmode-toggle/);
    assert.match(portal, /delivery-viewport-wrapper--laptop/);
    assert.match(hook, /Only approved delivery partners can claim orders/);
  });

  it("maintains four completely independent session storage keys for all four portals", () => {
    const client = read("src/lib/supabase.ts");

    assert.match(client, /healthyhub-auth-customer/);
    assert.match(client, /healthyhub-auth-shop/);
    assert.match(client, /healthyhub-auth-delivery/);
    assert.match(client, /healthyhub-auth-admin/);

    assert.match(client, /customerSupabase/);
    assert.match(client, /shopSupabase/);
    assert.match(client, /deliverySupabase/);
    assert.match(client, /adminSupabase/);
  });

  it("uses local sign-out to guarantee isolated session termination without cross-role side-effects", () => {
    const portalAuth = read("src/lib/portalAuth.ts");
    assert.match(portalAuth, /clientFor\(kind\)\.auth\.signOut\(\{ scope: "local" \}\)/);
  });

  it("provides dedicated logout controls across all four portal interfaces", () => {
    const navbar = read("src/components/Navbar.tsx");
    const shop = read("src/pages/portal/shop/ShopOwner15App.tsx");
    const delivery = read("src/pages/portal/DeliveryPortal.tsx");
    const admin = read("src/pages/portal/AdminPortal.tsx");

    assert.match(navbar, /signOutPortal\("customer"\)/);
    assert.match(shop, /signOutPortal\("shop"\)/);
    assert.match(delivery, /signOutPortal\("delivery"\)/);
    assert.match(admin, /signOutPortal\("admin"\)/);
  });

  it("shows broadcast banners in customer, shop, and delivery screens", () => {
    const app = read("src/App.tsx");
    const shop = read("src/pages/portal/shop/ShopOwner15App.tsx");
    const delivery = read("src/pages/portal/DeliveryPortal.tsx");

    assert.match(app, /CUSTOMER_ANNOUNCEMENT_AUDIENCES/);
    assert.match(app, /PlatformAnnouncementBanner/);
    assert.match(shop, /APPROVED_SHOP_ANNOUNCEMENT_AUDIENCES/);
    assert.match(shop, /PlatformAnnouncementBanner/);
    assert.match(delivery, /DELIVERY_ANNOUNCEMENT_AUDIENCES/);
    assert.match(delivery, /PlatformAnnouncementBanner/);
  });

  it("gives admin publish and delete controls for broadcasts in both dashboard and announcements view", () => {
    const adminDashboard = read("src/components/admin/views/AdminDashboardView.tsx");
    const adminView = read("src/components/admin/views/AdminAnnouncementsView.tsx");
    const adminHook = read("src/hooks/useAdminData.ts");

    // Dashboard View controls
    assert.match(adminDashboard, /Platform Broadcast Management/);
    assert.match(adminDashboard, /Publish Broadcast/);
    assert.match(adminDashboard, /Active Broadcast Messages/);
    assert.match(adminDashboard, /Delete broadcast message\?/);

    // Announcements View controls
    assert.match(adminView, /Publish Broadcast/);
    assert.match(adminView, /Active Broadcast Messages/);
    assert.match(adminView, /Delete Broadcast/);

    // Admin hook resilient operations
    assert.match(adminHook, /admin_broadcast_announcement/);
    assert.match(adminHook, /admin_delete_announcement/);
    assert.match(adminHook, /from\("admin_announcements"\)/);
  });
});
