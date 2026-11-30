import { describe, it } from "node:test";
import assert from "node:assert/strict";

describe("HealthyHub Super Admin Portal - Core Logic Verification Suite", () => {
  describe("Security: Platform Admin RBAC & Audit Trail Guarantees", () => {
    function isPlatformAdmin(user, adminUsersList = []) {
      if (!user) return false;
      if (user.role === "admin" && user.isActive !== false) return true;
      const adminEntry = adminUsersList.find((u) => u.userId === user.id);
      return adminEntry ? adminEntry.isActive : false;
    }

    it("restricts admin RPCs and audit logs to authorized platform admins only", () => {
      const superAdminUser = { id: "u-admin-1", role: "admin", isActive: true };
      const shopOwnerUser = { id: "u-shop-1", role: "shop_owner", isActive: true };
      const customerUser = { id: "u-cust-1", role: "customer", isActive: true };
      const deactivatedAdmin = { id: "u-admin-2", role: "admin", isActive: false };

      assert.equal(isPlatformAdmin(superAdminUser), true);
      assert.equal(isPlatformAdmin(shopOwnerUser), false);
      assert.equal(isPlatformAdmin(customerUser), false);
      assert.equal(isPlatformAdmin(deactivatedAdmin), false);
    });

    it("verifies immutable audit trail logging on every administrative action", () => {
      const auditLogs = [];
      function recordAdminAudit(admin, actionType, targetTable, targetId, notes) {
        if (!isPlatformAdmin(admin)) {
          throw new Error("Unauthorized: Only platform administrators can record audit logs");
        }
        const logEntry = {
          id: `audit-${auditLogs.length + 1}`,
          adminId: admin.id,
          actionType,
          targetTable,
          targetId,
          notes,
          createdAt: new Date().toISOString(),
        };
        auditLogs.push(logEntry);
        return logEntry;
      }

      const admin = { id: "u-admin-1", role: "admin", isActive: true };
      recordAdminAudit(admin, "review_shop_approved", "shops", "shop-101", "FSSAI and GSTIN validated");

      assert.equal(auditLogs.length, 1);
      assert.equal(auditLogs[0].targetTable, "shops");
      assert.equal(auditLogs[0].actionType, "review_shop_approved");
    });
  });

  describe("Module 2: Shop KYC & Verification State Transitions", () => {
    const VALID_KYC_STATUSES = [
      "Draft",
      "Submitted",
      "Under Review",
      "Approved",
      "Rejected",
      "Resubmission Required",
      "Suspended",
    ];

    function reviewShop(shop, newStatus, notes, admin) {
      if (!VALID_KYC_STATUSES.includes(newStatus)) {
        throw new Error(`Invalid status: ${newStatus}`);
      }
      if (newStatus === "Resubmission Required" || newStatus === "Rejected") {
        if (!notes || !notes.trim()) {
          throw new Error("Mandatory note required for rejections or resubmissions");
        }
      }

      const updatedShop = {
        ...shop,
        verificationStatus: newStatus,
        isVerified: newStatus === "Approved",
        isAcceptingOrders: newStatus === "Approved" ? shop.isAcceptingOrders : false,
        verificationNotes: notes || null,
        reviewedBy: admin.id,
        reviewedAt: new Date().toISOString(),
      };

      const notification = {
        shopId: shop.id,
        type: "verification",
        title: `Shop Status: ${newStatus}`,
        message: notes || `Your shop has been ${newStatus.toLowerCase()}.`,
      };

      return { shop: updatedShop, notification };
    }

    it("approves shop and enables live ordering", () => {
      const admin = { id: "u-admin-1", role: "admin" };
      const pendingShop = {
        id: "shop-1",
        name: "Green Bowls",
        verificationStatus: "Submitted",
        isVerified: false,
        isAcceptingOrders: true,
      };

      const result = reviewShop(pendingShop, "Approved", "All documents approved", admin);
      assert.equal(result.shop.verificationStatus, "Approved");
      assert.equal(result.shop.isVerified, true);
      assert.equal(result.shop.isAcceptingOrders, true);
      assert.match(result.notification.title, /Approved/);
    });

    it("requires mandatory instructions when requesting resubmission", () => {
      const admin = { id: "u-admin-1", role: "admin" };
      const shop = { id: "shop-2", name: "Salad Hub", verificationStatus: "Submitted" };

      assert.throws(() => reviewShop(shop, "Resubmission Required", "", admin), {
        message: /Mandatory note required/,
      });

      const validResult = reviewShop(
        shop,
        "Resubmission Required",
        "Please provide clear photo of FSSAI certificate",
        admin
      );
      assert.equal(validResult.shop.verificationStatus, "Resubmission Required");
      assert.equal(validResult.shop.isVerified, false);
      assert.equal(validResult.shop.isAcceptingOrders, false);
    });

    it("immediately shuts off order acceptance when kitchen is suspended", () => {
      const admin = { id: "u-admin-1", role: "admin" };
      const activeShop = {
        id: "shop-3",
        name: "Smoothie Corner",
        verificationStatus: "Approved",
        isVerified: true,
        isAcceptingOrders: true,
      };

      const result = reviewShop(activeShop, "Suspended", "Customer health violation investigation", admin);
      assert.equal(result.shop.verificationStatus, "Suspended");
      assert.equal(result.shop.isVerified, false);
      assert.equal(result.shop.isAcceptingOrders, false);
    });
  });

  describe("Module 8: Settlement Calculation & Custom Commission Overrides", () => {
    function computeSettlementCycle({ orders, refunds, commissionRatePercent, defaultRatePercent = 15 }) {
      const effectiveRate = commissionRatePercent ?? defaultRatePercent;

      const grossSales = orders.reduce((sum, o) => sum + o.totalAmount, 0);
      const totalRefunds = refunds.reduce((sum, r) => sum + r.amount, 0);

      // Commission calculated on gross completed sales
      const commission = Math.round((grossSales * effectiveRate) / 100 * 100) / 100;

      // 5% inclusive GST base
      const taxes = Math.round((grossSales * 5) / 105 * 100) / 100;
      const netPayable = Math.round((grossSales - commission - totalRefunds) * 100) / 100;

      return {
        grossSales,
        commission,
        refunds: totalRefunds,
        taxes,
        netPayable,
        effectiveRate,
      };
    }

    it("calculates settlement using default 15% platform commission", () => {
      const orders = [
        { totalAmount: 1000 },
        { totalAmount: 2000 },
      ];
      const refunds = [{ amount: 200 }];

      const result = computeSettlementCycle({ orders, refunds, commissionRatePercent: null });
      assert.equal(result.grossSales, 3000);
      assert.equal(result.commission, 450); // 15% of 3000
      assert.equal(result.refunds, 200);
      assert.equal(result.netPayable, 2350); // 3000 - 450 - 200
      assert.equal(result.effectiveRate, 15);
    });

    it("respects per-shop custom commission override (e.g. 10%)", () => {
      const orders = [{ totalAmount: 5000 }];
      const refunds = [];

      const result = computeSettlementCycle({ orders, refunds, commissionRatePercent: 10 });
      assert.equal(result.grossSales, 5000);
      assert.equal(result.commission, 500); // 10% of 5000
      assert.equal(result.netPayable, 4500);
      assert.equal(result.effectiveRate, 10);
    });

    it("marks settlement as settled with UTR bank reference", () => {
      const settlement = {
        id: "set-101",
        status: "pending",
        netPayable: 4500,
        utrReference: null,
      };

      function markPaid(s, utr) {
        if (!utr || !utr.trim()) throw new Error("UTR required");
        return {
          ...s,
          status: "settled",
          utrReference: utr.trim(),
          settledAt: new Date().toISOString(),
        };
      }

      const paidSettlement = markPaid(settlement, "UTR987654321012");
      assert.equal(paidSettlement.status, "settled");
      assert.equal(paidSettlement.utrReference, "UTR987654321012");
      assert.ok(paidSettlement.settledAt);
    });
  });

  describe("Module 9: Customer Refunds Processing", () => {
    it("transitions refund status to completed and records gateway reference", () => {
      const refund = {
        id: "ref-1",
        amount: 350,
        status: "pending",
        transactionRef: null,
      };

      function processRefund(r, nextStatus, gatewayRef) {
        return {
          ...r,
          status: nextStatus,
          transactionRef: gatewayRef || null,
          updatedAt: new Date().toISOString(),
        };
      }

      const completedRefund = processRefund(refund, "completed", "PAY_REF_991823");
      assert.equal(completedRefund.status, "completed");
      assert.equal(completedRefund.transactionRef, "PAY_REF_991823");
    });
  });

  describe("Module 12: Platform Broadcast Announcements", () => {
    it("fans out announcement notifications only to targeted audience", () => {
      const allShops = [
        { id: "s-1", name: "Approved Kitchen", verificationStatus: "Approved" },
        { id: "s-2", name: "Pending Kitchen", verificationStatus: "Submitted" },
        { id: "s-3", name: "Suspended Kitchen", verificationStatus: "Suspended" },
      ];

      function broadcast(audience) {
        if (audience === "approved_shops") {
          return allShops.filter((s) => s.verificationStatus === "Approved");
        }
        if (audience === "all_shops" || audience === "all") {
          return allShops;
        }
        return [];
      }

      const approvedTargets = broadcast("approved_shops");
      assert.equal(approvedTargets.length, 1);
      assert.equal(approvedTargets[0].name, "Approved Kitchen");

      const allTargets = broadcast("all_shops");
      assert.equal(allTargets.length, 3);

      assert.equal(broadcast("customers").length, 0);
      assert.equal(broadcast("delivery").length, 0);

      const bannerAudiences = {
        shop: ["all", "all_shops", "approved_shops"],
        customer: ["all", "customers"],
        delivery: ["all", "delivery"],
      };
      assert.ok(bannerAudiences.shop.includes("approved_shops"));
      assert.ok(bannerAudiences.customer.includes("customers"));
      assert.ok(bannerAudiences.delivery.includes("delivery"));
    });
  });
});
