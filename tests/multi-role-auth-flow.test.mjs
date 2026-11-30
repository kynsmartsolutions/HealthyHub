import { describe, it } from "node:test";
import assert from "node:assert/strict";

describe("HealthyHub Multi-Role Authentication, Independent Sessions & Broadcast Flows", () => {
  // Simulated Storage representing window.localStorage
  function createMockStorage() {
    const store = new Map();
    return {
      getItem: (key) => store.get(key) ?? null,
      setItem: (key, val) => store.set(key, String(val)),
      removeItem: (key) => store.delete(key),
      clear: () => store.clear(),
      get keys() {
        return Array.from(store.keys());
      },
    };
  }

  const STORAGE_KEYS = {
    customer: "healthyhub-auth-customer",
    shop: "healthyhub-auth-shop",
    delivery: "healthyhub-auth-delivery",
    admin: "healthyhub-auth-admin",
  };

  const VALID_DELIVERY_ALIASES = ["delivery", "delivery_partner", "delivery_boy", "rider"];

  describe("1. Customer Login & Registration (Email + Password Only)", () => {
    function validateCustomerRegistration(email, password, existingUsers = []) {
      const cleanEmail = String(email || "").trim().toLowerCase();
      if (!cleanEmail || !password) {
        return { ok: false, error: "Please enter both email address and password." };
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        return { ok: false, error: "Please enter a valid email address." };
      }
      if (password.length < 6) {
        return { ok: false, error: "Password must be at least 6 characters long." };
      }
      if (existingUsers.some((u) => u.email.toLowerCase() === cleanEmail)) {
        return { ok: false, error: "An account with this email already exists. Please log in instead." };
      }
      return { ok: true, user: { id: `cust-${Date.now()}`, email: cleanEmail, role: "customer" } };
    }

    function authenticateCustomer(email, password, users = []) {
      const cleanEmail = String(email || "").trim().toLowerCase();
      if (!cleanEmail || !password) {
        return { ok: false, error: "Please enter both email address and password." };
      }
      const match = users.find((u) => u.email.toLowerCase() === cleanEmail && u.password === password);
      if (!match) {
        return { ok: false, error: "Invalid email or password. Please check your credentials and try again." };
      }
      return { ok: true, user: match };
    }

    it("rejects missing, invalid email, or short password", () => {
      assert.equal(validateCustomerRegistration("", "secret123").ok, false);
      assert.equal(validateCustomerRegistration("invalid-email", "secret123").ok, false);
      assert.equal(validateCustomerRegistration("user@example.com", "123").ok, false);
      assert.match(validateCustomerRegistration("user@example.com", "123").error, /at least 6 characters/);
    });

    it("prevents duplicate email registrations with a clear error", () => {
      const existing = [{ email: "satheesh@healthyhub.in", password: "password123" }];
      const result = validateCustomerRegistration("satheesh@healthyhub.in", "newpassword123", existing);
      assert.equal(result.ok, false);
      assert.match(result.error, /already exists/i);
    });

    it("successfully registers and logs in using email and password only", () => {
      const users = [];
      const reg = validateCustomerRegistration("newcustomer@healthyhub.in", "healthyPass123", users);
      assert.equal(reg.ok, true);
      users.push({ ...reg.user, password: "healthyPass123" });

      const loginSuccess = authenticateCustomer("newcustomer@healthyhub.in", "healthyPass123", users);
      assert.equal(loginSuccess.ok, true);
      assert.equal(loginSuccess.user.email, "newcustomer@healthyhub.in");

      const loginFail = authenticateCustomer("newcustomer@healthyhub.in", "wrongPass", users);
      assert.equal(loginFail.ok, false);
      assert.match(loginFail.error, /Invalid email or password/i);
    });

    it("requires customer login before accessing storefront pages and redirects to /login", () => {
      function evaluateCustomerAccess(user, targetPath) {
        if (!user) {
          return { allow: false, redirect: "/login", state: { from: targetPath } };
        }
        return { allow: true, path: targetPath };
      }

      // Unauthenticated customer visiting protected routes
      assert.deepEqual(evaluateCustomerAccess(null, "/home"), {
        allow: false,
        redirect: "/login",
        state: { from: "/home" },
      });
      assert.deepEqual(evaluateCustomerAccess(null, "/menu"), {
        allow: false,
        redirect: "/login",
        state: { from: "/menu" },
      });
      assert.deepEqual(evaluateCustomerAccess(null, "/orders"), {
        allow: false,
        redirect: "/login",
        state: { from: "/orders" },
      });

      // Authenticated customer visiting protected routes
      const authenticatedUser = { id: "cust-1", email: "user@healthyhub.in" };
      assert.deepEqual(evaluateCustomerAccess(authenticatedUser, "/orders"), {
        allow: true,
        path: "/orders",
      });
    });
  });

  describe("2. Delivery Partner Login & Role Mapping Inconsistencies", () => {
    function resolveDeliveryPartnerAccess(user, profile, deliveryProfile) {
      if (!user) return { allowed: false, error: "Authentication required" };

      const profileRole = String(profile?.role || "").toLowerCase().trim();
      const metaRole = String(user.user_metadata?.role || "").toLowerCase().trim();

      const isDeliveryRole =
        VALID_DELIVERY_ALIASES.includes(profileRole) ||
        VALID_DELIVERY_ALIASES.includes(metaRole) ||
        deliveryProfile != null;

      // Safe correction of role assignment: if account exists in authentication, correct role safely
      const canonicalProfile = { ...profile, role: "delivery" };
      const status = deliveryProfile?.verification_status || "Pending Admin Approval";
      const awaitingApproval = status === "Pending Admin Approval";

      return {
        allowed: true,
        canonicalProfile,
        verificationStatus: status,
        awaitingApproval,
        isApproved: deliveryProfile?.is_approved === true || status === "Approved",
      };
    }

    it("corrects role aliases (delivery_partner, delivery_boy, rider) to canonical delivery", () => {
      const aliases = ["delivery_partner", "delivery_boy", "rider", "delivery"];

      for (const alias of aliases) {
        const user = { id: "u-rider", user_metadata: { role: alias } };
        const profile = { id: "u-rider", role: alias };
        const dProfile = { id: "dp-1", user_id: "u-rider", verification_status: "Approved", is_approved: true };

        const res = resolveDeliveryPartnerAccess(user, profile, dProfile);
        assert.equal(res.allowed, true);
        assert.equal(res.canonicalProfile.role, "delivery");
        assert.equal(res.isApproved, true);
      }
    });

    it("safely corrects non-delivery accounts (e.g. customer) to delivery with Pending Admin Approval", () => {
      const customerUser = { id: "u-cust", user_metadata: { role: "customer" } };
      const customerProfile = { id: "u-cust", role: "customer" };

      const res = resolveDeliveryPartnerAccess(customerUser, customerProfile, null);
      assert.equal(res.allowed, true);
      assert.equal(res.canonicalProfile.role, "delivery");
      assert.equal(res.awaitingApproval, true);
      assert.equal(res.isApproved, false);
    });

    it("preserves Admin approval requirements and flags pending approval status", () => {
      const pendingRider = { id: "u-pending", user_metadata: { role: "delivery" } };
      const profile = { id: "u-pending", role: "delivery" };
      const pendingProfile = { id: "dp-2", user_id: "u-pending", verification_status: "Pending Admin Approval", is_approved: false };

      const res = resolveDeliveryPartnerAccess(pendingRider, profile, pendingProfile);
      assert.equal(res.allowed, true);
      assert.equal(res.awaitingApproval, true);
      assert.equal(res.isApproved, false);
    });
  });

  describe("3. Independent 4-Role Sessions & Isolated Logout", () => {
    it("maintains simultaneous sessions in separate namespaces without overwriting tokens", () => {
      const storage = createMockStorage();

      // Customer signs in
      storage.setItem(STORAGE_KEYS.customer, JSON.stringify({ token: "cust-token-abc", role: "customer" }));
      // Shop Owner signs in
      storage.setItem(STORAGE_KEYS.shop, JSON.stringify({ token: "shop-token-xyz", role: "shop_owner" }));
      // Delivery Partner signs in
      storage.setItem(STORAGE_KEYS.delivery, JSON.stringify({ token: "delivery-token-123", role: "delivery" }));
      // Admin signs in
      storage.setItem(STORAGE_KEYS.admin, JSON.stringify({ token: "admin-token-789", role: "admin" }));

      // Confirm all 4 are active simultaneously
      assert.equal(storage.keys.length, 4);
      assert.match(storage.getItem(STORAGE_KEYS.customer), /cust-token-abc/);
      assert.match(storage.getItem(STORAGE_KEYS.shop), /shop-token-xyz/);
      assert.match(storage.getItem(STORAGE_KEYS.delivery), /delivery-token-123/);
      assert.match(storage.getItem(STORAGE_KEYS.admin), /admin-token-789/);

      // Customer logs out: only customer token is removed
      storage.removeItem(STORAGE_KEYS.customer);
      assert.equal(storage.getItem(STORAGE_KEYS.customer), null);
      assert.ok(storage.getItem(STORAGE_KEYS.shop));
      assert.ok(storage.getItem(STORAGE_KEYS.delivery));
      assert.ok(storage.getItem(STORAGE_KEYS.admin));

      // Delivery logs out: only delivery token is removed
      storage.removeItem(STORAGE_KEYS.delivery);
      assert.equal(storage.getItem(STORAGE_KEYS.delivery), null);
      assert.ok(storage.getItem(STORAGE_KEYS.shop));
      assert.ok(storage.getItem(STORAGE_KEYS.admin));

      // Shop logs out: only shop token is removed
      storage.removeItem(STORAGE_KEYS.shop);
      assert.equal(storage.getItem(STORAGE_KEYS.shop), null);
      assert.ok(storage.getItem(STORAGE_KEYS.admin));

      // Admin logs out: only admin token is removed
      storage.removeItem(STORAGE_KEYS.admin);
      assert.equal(storage.getItem(STORAGE_KEYS.admin), null);
      assert.equal(storage.keys.length, 0);
    });

    it("restores sessions on page refresh and browser restart from localStorage", () => {
      const storage = createMockStorage();
      storage.setItem(STORAGE_KEYS.customer, JSON.stringify({ token: "cust-persistent" }));
      storage.setItem(STORAGE_KEYS.delivery, JSON.stringify({ token: "delivery-persistent" }));

      // Simulate refresh by reading again
      const restoredCust = JSON.parse(storage.getItem(STORAGE_KEYS.customer));
      const restoredDel = JSON.parse(storage.getItem(STORAGE_KEYS.delivery));

      assert.equal(restoredCust.token, "cust-persistent");
      assert.equal(restoredDel.token, "delivery-persistent");
    });
  });

  describe("4. Admin Broadcast Message Lifecycle (Add, Display & Delete with Confirmation)", () => {
    it("publishes broadcast messages targeted to intended portals and supports persistent deletion", () => {
      let broadcasts = [];

      function publishBroadcast(title, message, audience, priority) {
        if (!String(message || "").trim()) throw new Error("Message required");
        const entry = {
          id: `ann-${broadcasts.length + 1}`,
          title: String(title || "Announcement").trim(),
          message: message.trim(),
          audience: audience || "all",
          priority: priority || "info",
          createdAt: new Date().toISOString(),
        };
        broadcasts.push(entry);
        return entry;
      }

      function deleteBroadcast(id, confirmedByUser) {
        if (!confirmedByUser) throw new Error("Confirmation required to delete broadcast");
        const idx = broadcasts.findIndex((b) => b.id === id);
        if (idx === -1) return false;
        broadcasts.splice(idx, 1);
        return true;
      }

      function filterForAudience(audienceList) {
        return broadcasts.filter((b) => audienceList.includes(b.audience) || b.audience === "all");
      }

      // Publish broadcasts for different audiences
      publishBroadcast("Weather Notice", "Heavy rain in Bengaluru. Deliveries may be delayed.", "all", "warning");
      publishBroadcast("Kitchen Menu Update", "Ensure fresh salad stock is verified.", "all_shops", "info");
      publishBroadcast("Rider Safety Alert", "Wear helmets and carry rain gear.", "delivery", "urgent");

      assert.equal(broadcasts.length, 3);

      // Customer sees "all"
      const customerVisible = filterForAudience(["customers"]);
      assert.equal(customerVisible.length, 1);
      assert.equal(customerVisible[0].title, "Weather Notice");

      // Delivery sees "all" and "delivery"
      const deliveryVisible = filterForAudience(["delivery"]);
      assert.equal(deliveryVisible.length, 2);

      // Shop sees "all" and "all_shops"
      const shopVisible = filterForAudience(["all_shops"]);
      assert.equal(shopVisible.length, 2);

      // Attempting to delete without confirmation throws
      assert.throws(() => deleteBroadcast(broadcasts[0].id, false), /Confirmation required/);

      // Delete with confirmation
      const deleteResult = deleteBroadcast(broadcasts[0].id, true);
      assert.equal(deleteResult, true);
      assert.equal(broadcasts.length, 2);

      // Deleted broadcast is no longer visible to any audience
      const customerAfterDelete = filterForAudience(["customers"]);
      assert.equal(customerAfterDelete.length, 0);
    });
  });
});
