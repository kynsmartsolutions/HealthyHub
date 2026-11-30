import { useMemo, useState } from "react";
import { formatINR } from "../../../lib/format";
import { Icon } from "../../../pages/portal/shop/ui";
import type { AdminDataState } from "../../../hooks/useAdminData";
import type { PortalProduct } from "../../../types/portal";

export function AdminCatalogView({ data }: { data: AdminDataState }) {
  const { products, shops, updateProductModeration } = data;

  const [search, setSearch] = useState("");
  const [shopFilter, setShopFilter] = useState("all");
  const [dietFilter, setDietFilter] = useState<"all" | "veg" | "non-veg">("all");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "hidden">("all");
  const [inspectingProduct, setInspectingProduct] = useState<PortalProduct | null>(null);
  const [moderatingProduct, setModeratingProduct] = useState<{
    product: PortalProduct;
    action: "hide" | "unhide" | "archive";
  } | null>(null);
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const shopMap = useMemo(() => new Map(shops.map((s) => [s.id, s.name])), [shops]);

  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      if (shopFilter !== "all" && p.shopId !== shopFilter) return false;
      if (dietFilter !== "all" && p.diet !== dietFilter) return false;
      if (statusFilter !== "all") {
        if (statusFilter === "active" && (!p.isAvailable || p.isArchived)) return false;
        if (statusFilter === "hidden" && p.isAvailable && !p.isArchived) return false;
      }
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          p.name.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q) ||
          (p.sku && p.sku.toLowerCase().includes(q))
        );
      }
      return true;
    });
  }, [products, shopFilter, dietFilter, statusFilter, search]);

  const handleModerationConfirm = async () => {
    if (!moderatingProduct) return;
    setSubmitting(true);
    const { product, action } = moderatingProduct;

    let patch: { isAvailable?: boolean; isArchived?: boolean } = {};
    if (action === "hide") patch = { isAvailable: false };
    if (action === "unhide") patch = { isAvailable: true };
    if (action === "archive") patch = { isArchived: true, isAvailable: false };

    const ok = await updateProductModeration(product.id, patch, reason.trim() || undefined);
    setSubmitting(false);

    if (ok) {
      setModeratingProduct(null);
      setReason("");
      if (inspectingProduct?.id === product.id) {
        setInspectingProduct((prev) => (prev ? { ...prev, ...patch } : null));
      }
    } else {
      alert("Failed to moderate product.");
    }
  };

  return (
    <div className="admin-view">
      <div className="admin-pagehead">
        <div>
          <h1>Menu &amp; Catalog Moderation</h1>
          <p>Supervise food offerings across kitchens, check allergens, and enforce quality standards.</p>
        </div>
        <div className="admin-pagehead__actions">
          <span className="hh-badge hh-badge--neutral">
            {filteredProducts.length} Items Listed
          </span>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", marginBottom: "20px" }}>
        <div className="shopx-search" style={{ flex: 1, minWidth: "240px" }}>
          <Icon name="search" size={16} />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by meal name, category, SKU..."
            aria-label="Search meals"
          />
          {search && (
            <button type="button" className="shopx-search__clear" onClick={() => setSearch("")}>
              <Icon name="close" size={14} />
            </button>
          )}
        </div>

        <select
          value={shopFilter}
          onChange={(e) => setShopFilter(e.target.value)}
          style={{ padding: "8px 12px", borderRadius: "8px", border: "1px solid #cbd5e1", fontSize: "13px" }}
        >
          <option value="all">All Kitchens ({shops.length})</option>
          {shops.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>

        <select
          value={dietFilter}
          onChange={(e) => setDietFilter(e.target.value as never)}
          style={{ padding: "8px 12px", borderRadius: "8px", border: "1px solid #cbd5e1", fontSize: "13px" }}
        >
          <option value="all">All Diets</option>
          <option value="veg">Vegetarian Only</option>
          <option value="non-veg">Non-Vegetarian</option>
        </select>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as never)}
          style={{ padding: "8px 12px", borderRadius: "8px", border: "1px solid #cbd5e1", fontSize: "13px" }}
        >
          <option value="all">All Visibility</option>
          <option value="active">Active &amp; Available</option>
          <option value="hidden">Hidden / Deactivated</option>
        </select>
      </div>

      {/* Products Table */}
      <div className="shopx-card" style={{ padding: 0 }}>
        {filteredProducts.length === 0 ? (
          <div style={{ padding: "48px 24px", textAlign: "center", color: "#64748b" }}>
            <p>No products match your filter parameters.</p>
          </div>
        ) : (
          <div className="shopx-table-wrap">
            <table className="shopx-table">
              <thead>
                <tr>
                  <th>Product</th>
                  <th>Kitchen Partner</th>
                  <th>Category</th>
                  <th>Diet</th>
                  <th>Price</th>
                  <th>Stock / Limit</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredProducts.map((p) => {
                  const kitchenName = shopMap.get(p.shopId) || "Kitchen";
                  const isLive = p.isAvailable && !p.isArchived;

                  return (
                    <tr key={p.id}>
                      <td>
                        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                          <span
                            style={{
                              width: "36px",
                              height: "36px",
                              borderRadius: "8px",
                              background: "#f1f5f9",
                              display: "grid",
                              placeItems: "center",
                              overflow: "hidden",
                              flexShrink: 0,
                            }}
                          >
                            {p.imageUrl ? (
                              <img src={p.imageUrl} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                            ) : (
                              <Icon name="menu" size={16} />
                            )}
                          </span>
                          <div>
                            <strong>{p.name}</strong>
                            <small style={{ display: "block", color: "#94a3b8" }}>
                              {p.sku ? `SKU: ${p.sku}` : "No SKU"}
                            </small>
                          </div>
                        </div>
                      </td>
                      <td>{kitchenName}</td>
                      <td>{p.category}</td>
                      <td>
                        <span className={`hh-badge ${p.diet === "veg" ? "hh-badge--success" : "hh-badge--neutral"}`}>
                          {p.diet === "veg" ? "🌱 Veg" : "🍗 Non-Veg"}
                        </span>
                      </td>
                      <td>
                        <strong>{formatINR(p.price)}</strong>
                        {p.offerPrice != null && (
                          <small style={{ color: "#059669", display: "block" }}>
                            Offer: {formatINR(p.offerPrice)}
                          </small>
                        )}
                      </td>
                      <td>
                        {p.stockQuantity} {p.stockUnit}
                        {p.dailyPrepLimit && (
                          <small style={{ display: "block", color: "#64748b" }}>
                            Limit: {p.dailyPrepLimit}/day
                          </small>
                        )}
                      </td>
                      <td>
                        <span className={`hh-badge ${isLive ? "hh-badge--success" : "hh-badge--danger"}`}>
                          {isLive ? "Available" : "Hidden"}
                        </span>
                      </td>
                      <td>
                        <div style={{ display: "flex", gap: "6px" }}>
                          <button
                            type="button"
                            className="hh-btn hh-btn--xs hh-btn--ghost"
                            onClick={() => setInspectingProduct(p)}
                          >
                            Inspect
                          </button>
                          {isLive ? (
                            <button
                              type="button"
                              className="hh-btn hh-btn--xs hh-btn--danger"
                              onClick={() => setModeratingProduct({ product: p, action: "hide" })}
                            >
                              Hide
                            </button>
                          ) : (
                            <button
                              type="button"
                              className="hh-btn hh-btn--xs hh-btn--primary"
                              onClick={() => setModeratingProduct({ product: p, action: "unhide" })}
                            >
                              Unhide
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Inspect Product Modal */}
      {inspectingProduct && (
        <div className="admin-modal-layer">
          <div className="admin-modal-box">
            <div className="admin-modal-head">
              <h3>{inspectingProduct.name}</h3>
              <button
                type="button"
                className="hh-icon-btn"
                onClick={() => setInspectingProduct(null)}
              >
                <Icon name="close" size={16} />
              </button>
            </div>
            <div className="admin-modal-body">
              {inspectingProduct.imageUrl && (
                <img
                  src={inspectingProduct.imageUrl}
                  alt=""
                  style={{ width: "100%", height: "160px", objectFit: "cover", borderRadius: "10px", marginBottom: "16px" }}
                />
              )}
              <p style={{ margin: "0 0 12px", fontSize: "14px", color: "#475569" }}>
                {inspectingProduct.description || "No description provided."}
              </p>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px", fontSize: "13px", marginBottom: "16px" }}>
                <div><strong>Category:</strong> {inspectingProduct.category}</div>
                <div><strong>Serving Size:</strong> {inspectingProduct.servingSize || "Standard"}</div>
                <div><strong>Calories:</strong> {inspectingProduct.calories ? `${inspectingProduct.calories} kcal` : "—"}</div>
                <div><strong>Protein:</strong> {inspectingProduct.protein ? `${inspectingProduct.protein} g` : "—"}</div>
              </div>

              {inspectingProduct.allergens && inspectingProduct.allergens.length > 0 && (
                <div style={{ marginBottom: "16px" }}>
                  <small style={{ color: "#b91c1c", fontWeight: 700, display: "block", marginBottom: "4px" }}>Allergens Declared:</small>
                  <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                    {inspectingProduct.allergens.map((a, i) => (
                      <span key={i} className="hh-badge hh-badge--danger">{a}</span>
                    ))}
                  </div>
                </div>
              )}

              {inspectingProduct.ingredients && inspectingProduct.ingredients.length > 0 && (
                <div>
                  <small style={{ color: "#475569", fontWeight: 700, display: "block", marginBottom: "4px" }}>Ingredients List:</small>
                  <p style={{ fontSize: "12px", color: "#64748b", margin: 0 }}>
                    {inspectingProduct.ingredients.join(", ")}
                  </p>
                </div>
              )}
            </div>
            <div className="admin-modal-foot">
              <button
                type="button"
                className="hh-btn hh-btn--ghost"
                onClick={() => setInspectingProduct(null)}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Moderation Action Modal */}
      {moderatingProduct && (
        <div className="admin-modal-layer">
          <div className="admin-modal-box">
            <div className="admin-modal-head">
              <h3>
                {moderatingProduct.action === "hide"
                  ? "Unpublish / Hide Product"
                  : moderatingProduct.action === "unhide"
                    ? "Re-activate Product"
                    : "Archive Product"}
              </h3>
              <button
                type="button"
                className="hh-icon-btn"
                onClick={() => setModeratingProduct(null)}
              >
                <Icon name="close" size={16} />
              </button>
            </div>
            <div className="admin-modal-body">
              <p style={{ margin: "0 0 12px", fontSize: "14px", color: "#334155" }}>
                Target: <strong>{moderatingProduct.product.name}</strong> from{" "}
                <strong>{shopMap.get(moderatingProduct.product.shopId) || "Kitchen"}</strong>
              </p>
              <label style={{ display: "block", marginBottom: "6px", fontSize: "13px", fontWeight: 600 }}>
                Moderation Reason / Quality Note:
              </label>
              <textarea
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                rows={3}
                style={{
                  width: "100%",
                  padding: "8px 12px",
                  borderRadius: "8px",
                  border: "1px solid #cbd5e1",
                  fontSize: "13px",
                  fontFamily: "inherit",
                }}
                placeholder="e.g. Mislabeled allergen or food quality customer complaints."
              />
            </div>
            <div className="admin-modal-foot">
              <button
                type="button"
                className="hh-btn hh-btn--ghost"
                onClick={() => setModeratingProduct(null)}
                disabled={submitting}
              >
                Cancel
              </button>
              <button
                type="button"
                className={`hh-btn ${moderatingProduct.action === "hide" ? "hh-btn--danger" : "hh-btn--primary"}`}
                onClick={() => void handleModerationConfirm()}
                disabled={submitting}
              >
                {submitting ? "Processing…" : "Confirm Moderation"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
