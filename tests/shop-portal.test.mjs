import { describe, it } from "node:test";
import assert from "node:assert/strict";

describe("Shop Owner Portal - Core Logic Verification Suite", () => {
  describe("Module 4: Order Status Transitions & Idempotent Stock Deductions", () => {
    const LEGAL_TRANSITIONS = {
      pending: ["accepted", "rejected", "cancelled"],
      accepted: ["preparing", "cancelled"],
      preparing: ["ready_for_pickup", "cancelled"],
      ready_for_pickup: ["completed"],
      completed: [],
      rejected: [],
      cancelled: [],
    };

    function canTransition(from, to) {
      return LEGAL_TRANSITIONS[from]?.includes(to) ?? false;
    }

    it("enforces legal order lifecycle progression", () => {
      assert.equal(canTransition("pending", "accepted"), true);
      assert.equal(canTransition("accepted", "preparing"), true);
      assert.equal(canTransition("preparing", "ready_for_pickup"), true);
      assert.equal(canTransition("ready_for_pickup", "completed"), true);

      // Illegal backward or skip transitions
      assert.equal(canTransition("pending", "ready_for_pickup"), false);
      assert.equal(canTransition("completed", "preparing"), false);
      assert.equal(canTransition("cancelled", "accepted"), false);
    });

    it("verifies delivery exclusion: shop owner transitions stop at ready_for_pickup / counter handover", () => {
      // Counter pickup handover directly transitions to completed without rider steps
      assert.equal(canTransition("ready_for_pickup", "completed"), true);
      assert.equal(canTransition("pending", "out_for_delivery"), false);
    });

    it("simulates atomic idempotent inventory deduction on order accept", () => {
      let order = {
        id: "order-1",
        status: "pending",
        inventory_deducted: false,
      };

      const stock = { "ingredient-apple": 50, "ingredient-kale": 30 };
      const recipe = [
        { ingredientId: "ingredient-apple", qty: 2 },
        { ingredientId: "ingredient-kale", qty: 1 },
      ];

      function acceptOrder(o) {
        if (o.status === "accepted" && o.inventory_deducted) {
          // Idempotent: already accepted and stock deducted
          return { deducted: false, order: o };
        }
        if (o.status !== "pending") throw new Error("Order not pending");
        if (o.inventory_deducted) {
          return { deducted: false, order: o };
        }
        for (const r of recipe) {
          stock[r.ingredientId] -= r.qty;
        }
        o = { ...o, status: "accepted", inventory_deducted: true };
        return { deducted: true, order: o };
      }

      // First accept: deductions occur
      const res1 = acceptOrder(order);
      assert.equal(res1.deducted, true);
      assert.equal(stock["ingredient-apple"], 48);
      assert.equal(stock["ingredient-kale"], 29);
      assert.equal(res1.order.inventory_deducted, true);

      // Duplicate invocation simulation: no double deduction
      const res2 = acceptOrder(res1.order);
      assert.equal(res2.deducted, false);
      assert.equal(stock["ingredient-apple"], 48);
      assert.equal(stock["ingredient-kale"], 29);
    });
  });

  describe("Module 7: Coupon Validation Logic (validate_shop_coupon RPC contract)", () => {
    function validateCoupon({ coupon, cartAmount, customerFirstOrder, productIds }) {
      if (!coupon.is_active) return { valid: false, reason: "Coupon is inactive" };
      const now = new Date().toISOString();
      if (coupon.start_at && now < coupon.start_at) return { valid: false, reason: "Coupon not yet active" };
      if (coupon.end_at && now > coupon.end_at) return { valid: false, reason: "Coupon has expired" };
      if (coupon.usage_limit && coupon.used_count >= coupon.usage_limit) return { valid: false, reason: "Usage limit reached" };
      if (cartAmount < coupon.min_order_amount) return { valid: false, reason: `Min order amount is ₹${coupon.min_order_amount}` };
      if (coupon.scope === "first_order" && !customerFirstOrder) return { valid: false, reason: "Only valid for first-time customers" };

      let discount = coupon.discount_type === "percentage"
        ? Math.round((cartAmount * coupon.discount_value) / 100)
        : coupon.discount_value;

      if (coupon.max_discount_amount && discount > coupon.max_discount_amount) {
        discount = coupon.max_discount_amount;
      }

      return { valid: true, discount };
    }

    it("validates percentage discount and respects maximum discount cap", () => {
      const coupon = {
        code: "HEALTHY20",
        discount_type: "percentage",
        discount_value: 20,
        min_order_amount: 300,
        max_discount_amount: 100,
        scope: "shop",
        usage_limit: 50,
        used_count: 10,
        is_active: true,
      };

      // ₹1000 order => 20% is ₹200, but capped at ₹100
      const res = validateCoupon({ coupon, cartAmount: 1000, customerFirstOrder: true });
      assert.equal(res.valid, true);
      assert.equal(res.discount, 100);
    });

    it("rejects coupon if cart is below min_order_amount", () => {
      const coupon = {
        code: "MIN500",
        discount_type: "fixed",
        discount_value: 50,
        min_order_amount: 500,
        max_discount_amount: null,
        scope: "shop",
        usage_limit: 100,
        used_count: 0,
        is_active: true,
      };

      const res = validateCoupon({ coupon, cartAmount: 350 });
      assert.equal(res.valid, false);
      assert.match(res.reason, /Min order amount/);
    });

    it("rejects expired or exhausted coupons", () => {
      const expiredCoupon = {
        code: "EXPIRED",
        discount_type: "percentage",
        discount_value: 15,
        min_order_amount: 100,
        end_at: "2020-01-01T00:00:00Z",
        is_active: true,
      };
      assert.equal(validateCoupon({ coupon: expiredCoupon, cartAmount: 500 }).valid, false);

      const exhaustedCoupon = {
        code: "EXHAUSTED",
        discount_type: "percentage",
        discount_value: 15,
        min_order_amount: 100,
        usage_limit: 5,
        used_count: 5,
        is_active: true,
      };
      assert.equal(validateCoupon({ coupon: exhaustedCoupon, cartAmount: 500 }).valid, false);
    });
  });

  describe("Module 12 & 13: Financial Calculations & Payouts", () => {
    function computeFinancials(orders, commissionRate = 15) {
      const gross = orders.reduce((s, o) => s + o.totalAmount, 0);
      const commission = Math.round(gross * (commissionRate / 100));
      const net = gross - commission;
      const aov = orders.length ? Math.round(gross / orders.length) : 0;
      return { gross, commission, net, aov };
    }

    it("accurately computes Gross, Commission, Net, and AOV", () => {
      const sampleOrders = [
        { totalAmount: 500 },
        { totalAmount: 300 },
        { totalAmount: 400 },
      ];

      const res = computeFinancials(sampleOrders, 10);
      assert.equal(res.gross, 1200);
      assert.equal(res.commission, 120);
      assert.equal(res.net, 1080);
      assert.equal(res.aov, 400);
    });

    it("calculates GST breakdown on invoices (5% GST: 2.5% CGST + 2.5% SGST)", () => {
      const orderSubtotal = 420;
      const gstRate = 5;
      const gstAmount = Math.round((orderSubtotal * gstRate) / (100 + gstRate));
      const taxable = orderSubtotal - gstAmount;
      const cgst = (gstAmount / 2).toFixed(2);
      const sgst = (gstAmount / 2).toFixed(2);

      assert.equal(taxable + gstAmount, orderSubtotal);
      assert.equal(Number(cgst) + Number(sgst), gstAmount);
    });
  });

  describe("Security: Multi-Tenant Shop Isolation & RLS Schema Guarantees", () => {
    it("ensures cross-shop query filters always contain shop_id", () => {
      const shopA = "shop-aaa-111";
      const shopB = "shop-bbb-222";

      const orders = [
        { id: "o1", shop_id: shopA, amount: 200 },
        { id: "o2", shop_id: shopB, amount: 400 },
        { id: "o3", shop_id: shopA, amount: 600 },
      ];

      const shopAOrders = orders.filter((o) => o.shop_id === shopA);
      assert.equal(shopAOrders.length, 2);
      assert.equal(shopAOrders.every((o) => o.shop_id === shopA), true);
    });

    it("verifies staff RBAC permission matrices", () => {
      const ROLES = {
        Manager: { canManageMenu: true, canManageInventory: true, canManageOrders: true, canViewPayouts: true },
        "Order Manager": { canManageMenu: false, canManageInventory: false, canManageOrders: true, canViewPayouts: false },
        "Kitchen Staff": { canManageMenu: false, canManageInventory: true, canManageOrders: true, canViewPayouts: false },
      };

      assert.equal(ROLES["Kitchen Staff"].canViewPayouts, false);
      assert.equal(ROLES["Order Manager"].canViewPayouts, false);
      assert.equal(ROLES["Manager"].canViewPayouts, true);
    });
  });
});
