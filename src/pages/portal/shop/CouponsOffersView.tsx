import { useEffect, useState, useCallback, useMemo } from "react";
import { shopSupabase as supabase } from "../../../lib/supabase";
import { useToast } from "../../../context/ToastContext";
import { formatINR } from "../../../lib/format";
import type { PortalShop, PortalProduct } from "../../../types/portal";
import type { ShopCoupon } from "../../../types/database";
import type { ShopOwnerData } from "../../../hooks/useShopOwnerData";
import { Icon } from "./ui";
import { ShopCouponsView } from "./SubscriptionsView";

interface Props {
  shop: PortalShop;
  products: PortalProduct[];
  data: ShopOwnerData;
  notify: (message: string, tone?: "success" | "info" | "warning" | "error") => void;
  initialTab?: string;
}

type CouponDataSource = "supabase" | "local";
type CouponTestResult = { valid: boolean; discount?: number; message: string };

function localCouponsKey(shopId: string): string {
  return `healthyhub.shop-owner.coupons.${shopId}`;
}

function createCouponId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return `coupon-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function readLocalCoupons(shopId: string): ShopCoupon[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(localCouponsKey(shopId));
    if (!raw) return [];
    const parsed = JSON.parse(raw) as ShopCoupon[];
    return Array.isArray(parsed) ? parsed.filter((coupon) => coupon && coupon.shopId === shopId) : [];
  } catch {
    return [];
  }
}

function writeLocalCoupons(shopId: string, coupons: ShopCoupon[]): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(localCouponsKey(shopId), JSON.stringify(coupons));
}

async function hasSupabaseSession(): Promise<boolean> {
  const { data } = await supabase.auth.getSession();
  return Boolean(data.session);
}

function validateLocalCoupon(coupons: ShopCoupon[], code: string, cartAmount: number): CouponTestResult {
  const cleanCode = code.trim().toUpperCase();
  const coupon = coupons.find(
    (item) => item.isActive && item.code.toUpperCase() === cleanCode
  );

  if (!coupon) return { valid: false, message: "Invalid or inactive coupon code." };

  const now = Date.now();
  if (Date.parse(coupon.startAt) > now) {
    return { valid: false, message: "Coupon offer has not started yet." };
  }
  if (coupon.endAt && Date.parse(coupon.endAt) < now) {
    return { valid: false, message: "This coupon code has expired." };
  }
  if (coupon.usageLimit && coupon.usedCount >= coupon.usageLimit) {
    return { valid: false, message: "This coupon has reached its total usage limit." };
  }
  if (cartAmount < coupon.minOrderAmount) {
    return {
      valid: false,
      message: `Minimum order amount for this coupon is ₹${coupon.minOrderAmount}.`,
    };
  }

  let discount =
    coupon.discountType === "fixed"
      ? Math.min(cartAmount, coupon.discountValue)
      : Math.round((cartAmount * coupon.discountValue) / 100);
  if (coupon.maxDiscountAmount && coupon.maxDiscountAmount > 0) {
    discount = Math.min(discount, coupon.maxDiscountAmount);
  }

  return {
    valid: true,
    discount,
    message: `Coupon ${coupon.code} applied successfully!`,
  };
}

export function CouponsOffersView({ shop, products, data, notify: notifyParent, initialTab }: Props) {
  const { notify: notifyToast } = useToast();
  const notify = notifyParent || notifyToast;
  const [tab, setTab] = useState<"coupons" | "product_offers" | "special_offers">("coupons");
  const [coupons, setCoupons] = useState<ShopCoupon[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingCoupon, setEditingCoupon] = useState<ShopCoupon | null>(null);
  const [saving, setSaving] = useState(false);
  const [dataSource, setDataSource] = useState<CouponDataSource>("supabase");

  // Test coupon tool state
  const [testCode, setTestCode] = useState("");
  const [testCartAmount, setTestCartAmount] = useState(500);
  const [testResult, setTestResult] = useState<CouponTestResult | null>(null);
  const [testing, setTesting] = useState(false);

  // Form state
  const [form, setForm] = useState({
    code: "",
    discountType: "percentage" as "percentage" | "fixed",
    discountValue: 10,
    minOrderAmount: 200,
    maxDiscountAmount: 100,
    scope: "shop" as "shop" | "product" | "subscription" | "first_order",
    usageLimit: 100,
    startAt: new Date().toISOString().slice(0, 10),
    endAt: new Date(Date.now() + 30 * 24 * 3600 * 1000).toISOString().slice(0, 10),
    isActive: true,
  });

  const loadCoupons = useCallback(async () => {
    setLoading(true);
    try {
      const authenticated = await hasSupabaseSession();
      if (!authenticated) {
        setDataSource("local");
        setCoupons(readLocalCoupons(shop.id));
        return;
      }

      setDataSource("supabase");
      const { data, error } = await supabase
        .from("shop_coupons")
        .select("*")
        .eq("shop_id", shop.id)
        .order("created_at", { ascending: false });

      if (error) throw error;
      setCoupons(
        (data || []).map((row) => ({
          id: row.id,
          shopId: row.shop_id,
          code: row.code,
          discountType: row.discount_type as "percentage" | "fixed",
          discountValue: Number(row.discount_value || 0),
          minOrderAmount: Number(row.min_order_amount || 0),
          maxDiscountAmount: row.max_discount_amount ? Number(row.max_discount_amount) : undefined,
          scope: row.scope as "shop" | "product" | "subscription" | "first_order",
          applicableProductIds: (row.applicable_product_ids as string[]) || [],
          usageLimit: row.usage_limit ? Number(row.usage_limit) : undefined,
          usedCount: Number(row.used_count || 0),
          startAt: row.start_at,
          endAt: row.end_at,
          isActive: Boolean(row.is_active),
          createdAt: row.created_at,
          updatedAt: row.updated_at,
        }))
      );
    } catch {
      setDataSource("local");
      setCoupons(readLocalCoupons(shop.id));
    } finally {
      setLoading(false);
    }
  }, [shop.id]);

  useEffect(() => {
    void loadCoupons();
  }, [loadCoupons]);

  useEffect(() => {
    if (initialTab === "product_offers" || initialTab === "special_offers" || initialTab === "coupons") {
      setTab(initialTab);
    } else {
      setTab("coupons");
    }
  }, [initialTab]);

  const openCreateModal = () => {
    setEditingCoupon(null);
    setForm({
      code: "",
      discountType: "percentage",
      discountValue: 15,
      minOrderAmount: 299,
      maxDiscountAmount: 100,
      scope: "shop",
      usageLimit: 100,
      startAt: new Date().toISOString().slice(0, 10),
      endAt: new Date(Date.now() + 30 * 24 * 3600 * 1000).toISOString().slice(0, 10),
      isActive: true,
    });
    setModalOpen(true);
  };

  const openEditModal = (coupon: ShopCoupon) => {
    setEditingCoupon(coupon);
    setForm({
      code: coupon.code,
      discountType: coupon.discountType,
      discountValue: coupon.discountValue,
      minOrderAmount: coupon.minOrderAmount,
      maxDiscountAmount: coupon.maxDiscountAmount || 0,
      scope: coupon.scope,
      usageLimit: coupon.usageLimit || 0,
      startAt: coupon.startAt.slice(0, 10),
      endAt: coupon.endAt ? coupon.endAt.slice(0, 10) : "",
      isActive: coupon.isActive,
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCode = form.code.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, "");
    if (cleanCode.length < 3) {
      notify("Coupon code must be at least 3 alphanumeric characters.", "info");
      return;
    }

    setSaving(true);
    try {
      const startAt = new Date(`${form.startAt}T00:00:00Z`).toISOString();
      const endAt = form.endAt ? new Date(`${form.endAt}T23:59:59Z`).toISOString() : null;

      if (dataSource === "local") {
        const duplicate = coupons.some(
          (coupon) => coupon.id !== editingCoupon?.id && coupon.code.toUpperCase() === cleanCode
        );
        if (duplicate) {
          notify("Coupon code already exists.", "warning");
          return;
        }

        const coupon: ShopCoupon = {
          id: editingCoupon?.id || createCouponId(),
          shopId: shop.id,
          code: cleanCode,
          discountType: form.discountType,
          discountValue: form.discountValue,
          minOrderAmount: form.minOrderAmount,
          maxDiscountAmount: form.maxDiscountAmount > 0 ? form.maxDiscountAmount : undefined,
          scope: form.scope,
          applicableProductIds: editingCoupon?.applicableProductIds || [],
          usageLimit: form.usageLimit > 0 ? form.usageLimit : undefined,
          usedCount: editingCoupon?.usedCount || 0,
          startAt,
          endAt: endAt || undefined,
          isActive: form.isActive,
          createdAt: editingCoupon?.createdAt || new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };

        const nextCoupons = editingCoupon
          ? coupons.map((item) => (item.id === editingCoupon.id ? coupon : item))
          : [coupon, ...coupons];
        writeLocalCoupons(shop.id, nextCoupons);
        setCoupons(nextCoupons);
        notify(editingCoupon ? "Coupon updated successfully." : `Coupon ${cleanCode} created.`, "success");
      } else if (editingCoupon) {
        const { error } = await supabase
          .from("shop_coupons")
          .update({
            code: cleanCode,
            discount_type: form.discountType,
            discount_value: form.discountValue,
            min_order_amount: form.minOrderAmount,
            max_discount_amount: form.maxDiscountAmount > 0 ? form.maxDiscountAmount : null,
            scope: form.scope,
            usage_limit: form.usageLimit > 0 ? form.usageLimit : null,
            start_at: startAt,
            end_at: endAt,
            is_active: form.isActive,
            updated_at: new Date().toISOString(),
          })
          .eq("id", editingCoupon.id);

        if (error) throw error;
        notify("Coupon updated successfully.", "success");
      } else {
        const { error } = await supabase.from("shop_coupons").insert({
          shop_id: shop.id,
          code: cleanCode,
          discount_type: form.discountType,
          discount_value: form.discountValue,
          min_order_amount: form.minOrderAmount,
          max_discount_amount: form.maxDiscountAmount > 0 ? form.maxDiscountAmount : null,
          scope: form.scope,
          usage_limit: form.usageLimit > 0 ? form.usageLimit : null,
          start_at: startAt,
          end_at: endAt,
          is_active: form.isActive,
        });

        if (error) throw error;
        notify(`Coupon ${cleanCode} created.`, "success");
      }

      setModalOpen(false);
      void loadCoupons();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to save coupon.";
      notify(msg, "warning");
    } finally {
      setSaving(false);
    }
  };

  const toggleCouponStatus = async (coupon: ShopCoupon) => {
    try {
      const nextActive = !coupon.isActive;
      if (dataSource === "local") {
        const nextCoupons = coupons.map((item) =>
          item.id === coupon.id ? { ...item, isActive: nextActive, updatedAt: new Date().toISOString() } : item
        );
        writeLocalCoupons(shop.id, nextCoupons);
        setCoupons(nextCoupons);
        notify(`Coupon ${coupon.code} ${nextActive ? "activated" : "deactivated"}.`, "success");
        return;
      }

      const { error } = await supabase
        .from("shop_coupons")
        .update({ is_active: nextActive, updated_at: new Date().toISOString() })
        .eq("id", coupon.id);

      if (error) throw error;
      setCoupons((prev) =>
        prev.map((c) => (c.id === coupon.id ? { ...c, isActive: nextActive } : c))
      );
      notify(`Coupon ${coupon.code} ${nextActive ? "activated" : "deactivated"}.`, "success");
    } catch {
      notify("Could not toggle coupon status.", "warning");
    }
  };

  const handleDeleteCoupon = async (id: string) => {
    if (!window.confirm("Are you sure you want to delete this coupon?")) return;
    try {
      if (dataSource === "local") {
        const nextCoupons = coupons.filter((coupon) => coupon.id !== id);
        writeLocalCoupons(shop.id, nextCoupons);
        setCoupons(nextCoupons);
        notify("Coupon deleted.", "success");
        return;
      }

      const { error } = await supabase.from("shop_coupons").delete().eq("id", id);
      if (error) throw error;
      setCoupons((prev) => prev.filter((c) => c.id !== id));
      notify("Coupon deleted.", "success");
    } catch {
      notify("Failed to delete coupon.", "warning");
    }
  };

  const handleTestCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!testCode.trim()) return;

    setTesting(true);
    setTestResult(null);
    try {
      if (dataSource === "local") {
        setTestResult(validateLocalCoupon(coupons, testCode, testCartAmount));
        return;
      }

      const { data, error } = await supabase.rpc("validate_shop_coupon", {
        p_shop_id: shop.id,
        p_code: testCode.trim(),
        p_cart_amount: testCartAmount,
      });

      if (error) throw error;
      const res = data as { valid: boolean; discount?: number; message: string };
      setTestResult(res);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "RPC validation error.";
      setTestResult({ valid: false, message: msg });
    } finally {
      setTesting(false);
    }
  };

  // Product offers list
  const activeProducts = useMemo(() => products.filter((p) => !p.isDeleted), [products]);
  const discountedProducts = useMemo(
    () => activeProducts.filter((p) => p.discountPercent > 0 || (p.offerPrice && p.offerPrice > 0)),
    [activeProducts]
  );

  return (
    <div className="shopx-coupons">
      <div className="shopx-tabs" style={{ marginBottom: "1.5rem" }}>
        <button
          type="button"
          className={tab === "coupons" ? "is-active" : ""}
          onClick={() => setTab("coupons")}
        >
          Promo &amp; Coupon Codes <span>{coupons.length}</span>
        </button>
        <button
          type="button"
          className={tab === "product_offers" ? "is-active" : ""}
          onClick={() => setTab("product_offers")}
        >
          Product Flash Discounts <span>{discountedProducts.length}</span>
        </button>
        <button
          type="button"
          className={tab === "special_offers" ? "is-active" : ""}
          onClick={() => setTab("special_offers")}
        >
          Special Offers <span>{data.offers.length}</span>
        </button>
      </div>

      {tab === "coupons" && (
        <>
          {/* Coupon Tester Card */}
          <div
            style={{
              background: "#f0fdf4",
              border: "1px solid #bbf7d0",
              borderRadius: "10px",
              padding: "1rem 1.25rem",
              marginBottom: "1.5rem",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "1rem" }}>
              <div>
                <strong style={{ color: "#166534", fontSize: "0.95rem" }}>⚡ Test Coupon Eligibility</strong>
                <p style={{ margin: "0.2rem 0 0", color: "#15803d", fontSize: "0.85rem" }}>
                  Test promo codes against order values to verify discount rules, minimum cart amounts, and eligibility.
                </p>
              </div>

              <form onSubmit={handleTestCoupon} style={{ display: "flex", gap: "8px", alignItems: "center", flexWrap: "wrap" }}>
                <input
                  type="text"
                  placeholder="Code (e.g. HEALTHY20)"
                  value={testCode}
                  onChange={(e) => setTestCode(e.target.value.toUpperCase())}
                  style={{ textTransform: "uppercase", padding: "0.45rem 0.65rem", minWidth: 220, width: 240, borderRadius: 6, border: "1px solid #86efac" }}
                />
                <input
                  type="number"
                  placeholder="Cart ₹"
                  value={testCartAmount}
                  onChange={(e) => setTestCartAmount(Number(e.target.value))}
                  style={{ padding: "0.45rem 0.65rem", width: 90, borderRadius: 6, border: "1px solid #86efac" }}
                />
                <button type="submit" className="so-btn so-btn--primary" style={{ padding: "0.45rem 0.9rem" }} disabled={testing}>
                  {testing ? "Checking…" : "Validate"}
                </button>
              </form>
            </div>

            {testResult && (
              <div
                style={{
                  marginTop: "0.75rem",
                  padding: "0.6rem 0.8rem",
                  borderRadius: "6px",
                  background: testResult.valid ? "#dcfce7" : "#fee2e2",
                  border: `1px solid ${testResult.valid ? "#86efac" : "#fca5a5"}`,
                  fontSize: "0.85rem",
                  color: testResult.valid ? "#166534" : "#991b1b",
                }}
              >
                <strong>{testResult.valid ? "✅ VALID" : "❌ INVALID"}:</strong> {testResult.message}
                {testResult.valid && testResult.discount != null && (
                  <span> — Discount: <strong>{formatINR(testResult.discount)}</strong></span>
                )}
              </div>
            )}
          </div>

          <div className="shopx-card">
            <div className="shopx-card__head" style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div>
                <h2>Promo &amp; Coupon Codes</h2>
                <p>Manage customer discounts, minimum order requirements, and first-order vouchers.</p>
                {dataSource === "local" && (
                  <p className="shopx-tablefoot">Demo mode: coupons are saved on this device.</p>
                )}
              </div>
              <button type="button" className="so-btn so-btn--primary" onClick={openCreateModal}>
                <Icon name="plus" size={15} /> Create Coupon
              </button>
            </div>

            {loading ? (
              <p className="shopx-tablefoot">Loading coupons…</p>
            ) : coupons.length === 0 ? (
              <div className="shopx-empty">
                <span><Icon name="megaphone" size={24} /></span>
                <div>
                  <strong>No active promo coupons</strong>
                  <p>Create your first discount coupon to encourage repeat orders and attract new customers.</p>
                </div>
              </div>
            ) : (
              <div className="shopx-table-wrap">
                <table className="shopx-table">
                  <thead>
                    <tr>
                      <th>Coupon Code</th>
                      <th>Discount</th>
                      <th>Conditions</th>
                      <th>Scope</th>
                      <th>Usage</th>
                      <th>Validity</th>
                      <th>Status</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {coupons.map((c) => (
                      <tr key={c.id}>
                        <td>
                          <code style={{ background: "#f5f5f4", padding: "0.2rem 0.5rem", borderRadius: 4, fontWeight: 700, color: "#0c0a09" }}>
                            {c.code}
                          </code>
                        </td>
                        <td>
                          <strong>{c.discountType === "fixed" ? formatINR(c.discountValue) : `${c.discountValue}%`} off</strong>
                          {c.maxDiscountAmount ? <small>Max {formatINR(c.maxDiscountAmount)}</small> : null}
                        </td>
                        <td>
                          <span>Min Order: {formatINR(c.minOrderAmount)}</span>
                        </td>
                        <td>
                          <span className="shopx-pill shopx-pill--blue" style={{ textTransform: "capitalize" }}>
                            {c.scope.replace("_", " ")}
                          </span>
                        </td>
                        <td>
                          <span>
                            {c.usedCount} {c.usageLimit ? `/ ${c.usageLimit}` : "used"}
                          </span>
                        </td>
                        <td>
                          <small>
                            {new Date(c.startAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" })} –{" "}
                            {c.endAt ? new Date(c.endAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" }) : "Ongoing"}
                          </small>
                        </td>
                        <td>
                          <span className={`shopx-pill ${c.isActive ? "shopx-pill--green" : "shopx-pill--grey"}`}>
                            {c.isActive ? "Active" : "Paused"}
                          </span>
                        </td>
                        <td>
                          <div style={{ display: "flex", gap: "6px" }}>
                            <button type="button" className="shopx-minibtn" onClick={() => openEditModal(c)}>
                              Edit
                            </button>
                            <button type="button" className="shopx-minibtn" onClick={() => void toggleCouponStatus(c)}>
                              {c.isActive ? "Pause" : "Activate"}
                            </button>
                            <button
                              type="button"
                              className="shopx-minibtn"
                              style={{ color: "#b91c1c" }}
                              onClick={() => void handleDeleteCoupon(c.id)}
                            >
                              Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}

      {tab === "product_offers" && (
        <div className="shopx-card">
          <div className="shopx-card__head">
            <div>
              <h2>Product-Level Discounts &amp; Scheduled Offers</h2>
              <p>Special promotional pricing applied directly on product catalogue cards.</p>
            </div>
          </div>

          {discountedProducts.length === 0 ? (
            <div className="shopx-empty">
              <span><Icon name="megaphone" size={24} /></span>
              <div>
                <strong>No product-level offers scheduled</strong>
                <p>Edit any menu product under the Products tab to add percentage discounts or scheduled flash sale banners.</p>
              </div>
            </div>
          ) : (
            <div className="shopx-table-wrap">
              <table className="shopx-table">
                <thead>
                  <tr>
                    <th>Product</th>
                    <th>Regular Price</th>
                    <th>Promotional Price</th>
                    <th>Discount</th>
                    <th>Offer Banner</th>
                  </tr>
                </thead>
                <tbody>
                  {discountedProducts.map((p) => {
                    const discountedPrice = Math.round(p.price * (1 - p.discountPercent / 100));
                    return (
                      <tr key={p.id}>
                        <td><strong>{p.name}</strong><small>{p.category}</small></td>
                        <td><span style={{ textDecoration: "line-through", color: "#78716c" }}>{formatINR(p.price)}</span></td>
                        <td><strong className="is-money">{formatINR(discountedPrice)}</strong></td>
                        <td><span className="shopx-pill shopx-pill--green">{p.discountPercent}% OFF</span></td>
                        <td>{p.offerLabel || "Special Offer"}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {tab === "special_offers" && <ShopCouponsView data={data} shop={shop} notify={notify} />}

      {/* Create / Edit Modal */}
      {modalOpen && (
        <div className="so-modal-backdrop" onClick={() => setModalOpen(false)}>
          <div className="so-modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 480 }}>
            <div className="so-modal__head">
              <h3>{editingCoupon ? "Edit Coupon Code" : "Create New Coupon Code"}</h3>
              <button type="button" className="shopx-icon-btn" onClick={() => setModalOpen(false)}>
                ✕
              </button>
            </div>
            <form onSubmit={handleSubmit} className="so-modal__body">
              <label className="so-field">
                <span>Coupon Code *</span>
                <input
                  type="text"
                  required
                  placeholder="e.g. FRESHBOWL20"
                  value={form.code}
                  onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
                />
              </label>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.75rem" }}>
                <label className="so-field">
                  <span>Discount Type</span>
                  <select
                    value={form.discountType}
                    onChange={(e) =>
                      setForm({ ...form, discountType: e.target.value as "percentage" | "fixed" })
                    }
                  >
                    <option value="percentage">Percentage (%)</option>
                    <option value="fixed">Fixed Flat (₹)</option>
                  </select>
                </label>

                <label className="so-field">
                  <span>Discount Value *</span>
                  <input
                    type="number"
                    min="1"
                    max={form.discountType === "percentage" ? 100 : 5000}
                    required
                    value={form.discountValue}
                    onChange={(e) => setForm({ ...form, discountValue: Number(e.target.value) })}
                  />
                </label>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.75rem" }}>
                <label className="so-field">
                  <span>Min Order Amount (₹)</span>
                  <input
                    type="number"
                    min="0"
                    value={form.minOrderAmount}
                    onChange={(e) => setForm({ ...form, minOrderAmount: Number(e.target.value) })}
                  />
                </label>

                <label className="so-field">
                  <span>Max Discount Cap (₹)</span>
                  <input
                    type="number"
                    min="0"
                    placeholder="0 = No cap"
                    value={form.maxDiscountAmount}
                    onChange={(e) => setForm({ ...form, maxDiscountAmount: Number(e.target.value) })}
                  />
                </label>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.75rem" }}>
                <label className="so-field">
                  <span>Scope</span>
                  <select
                    value={form.scope}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        scope: e.target.value as "shop" | "product" | "subscription" | "first_order",
                      })
                    }
                  >
                    <option value="shop">Shop-wide</option>
                    <option value="first_order">First Order Only</option>
                    <option value="subscription">Subscriptions Only</option>
                  </select>
                </label>

                <label className="so-field">
                  <span>Total Usage Limit</span>
                  <input
                    type="number"
                    min="1"
                    placeholder="e.g. 50 uses"
                    value={form.usageLimit}
                    onChange={(e) => setForm({ ...form, usageLimit: Number(e.target.value) })}
                  />
                </label>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.75rem" }}>
                <label className="so-field">
                  <span>Valid From</span>
                  <input
                    type="date"
                    required
                    value={form.startAt}
                    onChange={(e) => setForm({ ...form, startAt: e.target.value })}
                  />
                </label>

                <label className="so-field">
                  <span>Valid Until</span>
                  <input
                    type="date"
                    value={form.endAt}
                    onChange={(e) => setForm({ ...form, endAt: e.target.value })}
                  />
                </label>
              </div>

              <div className="so-modal__actions" style={{ display: "flex", justifyContent: "flex-end", gap: "8px", marginTop: "1rem" }}>
                <button type="button" className="so-btn so-btn--ghost" onClick={() => setModalOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="so-btn so-btn--primary" disabled={saving}>
                  {saving ? "Saving…" : editingCoupon ? "Update Coupon" : "Create Coupon"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
