import { useEffect, useState, useCallback, useMemo } from "react";
import { shopSupabase as supabase } from "../../../lib/supabase";
import { useToast } from "../../../context/ToastContext";
import { formatINR } from "../../../lib/format";
import type { PortalShop, PortalProduct } from "../../../types/portal";
import type { ShopIngredient, ProductIngredientRecipe, InventoryLog } from "../../../types/database";
import type { ShopOwnerData } from "../../../hooks/useShopOwnerData";
import { Icon } from "./ui";

interface Props {
  shop: PortalShop;
  products: PortalProduct[];
  data?: ShopOwnerData;
}

export function InventoryRecipesView({ shop, products, data: _data }: Props) {
  const { notify } = useToast();
  const [activeTab, setActiveTab] = useState<"ingredients" | "recipes" | "logs">("ingredients");
  const [ingredients, setIngredients] = useState<ShopIngredient[]>([]);
  const [recipes, setRecipes] = useState<ProductIngredientRecipe[]>([]);
  const [logs, setLogs] = useState<InventoryLog[]>([]);
  const [loading, setLoading] = useState(true);

  // Ingredient modal
  const [ingModalOpen, setIngModalOpen] = useState(false);
  const [editingIng, setEditingIng] = useState<ShopIngredient | null>(null);
  const [ingForm, setIngForm] = useState({
    name: "",
    category: "Produce",
    unit: "kg",
    currentStock: 10,
    reorderThreshold: 5,
    costPerUnit: 50,
    expiryDate: "",
  });

  // Stock Adjustment modal
  const [adjustModalOpen, setAdjustModalOpen] = useState(false);
  const [adjustingIng, setAdjustingIng] = useState<ShopIngredient | null>(null);
  const [adjustType, setAdjustType] = useState<"restock" | "usage" | "wastage" | "recount" | "adjustment">("adjustment");
  const [adjustDelta, setAdjustDelta] = useState(0);
  const [adjustReason, setAdjustReason] = useState("");
  const [adjusting, setAdjusting] = useState(false);

  // Recipe modal
  const [recipeModalOpen, setRecipeModalOpen] = useState(false);
  const [selectedProductId, setSelectedProductId] = useState("");
  const [recipeForm, setRecipeForm] = useState({
    ingredientId: "",
    quantityRequired: 0.1,
    variantKey: "regular",
  });

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [ingRes, recRes, logRes] = await Promise.all([
        supabase
          .from("shop_ingredients")
          .select("*")
          .eq("shop_id", shop.id)
          .order("name", { ascending: true }),
        supabase
          .from("product_ingredient_recipes")
          .select("*")
          .eq("shop_id", shop.id),
        supabase
          .from("inventory_logs")
          .select("*")
          .eq("shop_id", shop.id)
          .order("created_at", { ascending: false })
          .limit(50),
      ]);

      if (ingRes.data) {
        setIngredients(
          ingRes.data.map((row) => ({
            id: row.id,
            shopId: row.shop_id,
            name: row.name,
            category: row.category || "Produce",
            unit: row.unit || "kg",
            currentStock: Number(row.current_stock || 0),
            reorderThreshold: Number(row.reorder_threshold || 10),
            costPerUnit: Number(row.cost_per_unit || 0),
            expiryDate: row.expiry_date as string | undefined,
            lastRecountAt: row.last_recount_at as string | undefined,
            createdAt: row.created_at,
            updatedAt: row.updated_at,
          }))
        );
      }

      if (recRes.data) {
        setRecipes(
          recRes.data.map((row) => ({
            id: row.id,
            shopId: row.shop_id,
            productId: row.product_id,
            variantKey: row.variant_key || "regular",
            ingredientId: row.ingredient_id,
            quantityRequired: Number(row.quantity_required || 1),
            createdAt: row.created_at,
          }))
        );
      }

      if (logRes.data) {
        setLogs(
          logRes.data.map((row) => ({
            id: row.id,
            shopId: row.shop_id,
            ingredientId: row.ingredient_id,
            changeType: row.change_type as InventoryLog["changeType"],
            quantityDelta: Number(row.quantity_delta || 0),
            previousStock: row.previous_stock != null ? Number(row.previous_stock) : undefined,
            newStock: row.new_stock != null ? Number(row.new_stock) : undefined,
            reason: row.reason,
            referenceOrderId: row.reference_order_id,
            performedBy: row.performed_by,
            createdAt: row.created_at,
          }))
        );
      }
    } catch {
      notify("Failed to load inventory records.", "warning");
    } finally {
      setLoading(false);
    }
  }, [shop.id, notify]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  // Total valuation
  const totalValuation = useMemo(
    () => ingredients.reduce((sum, item) => sum + item.currentStock * item.costPerUnit, 0),
    [ingredients]
  );

  const lowStockCount = useMemo(
    () => ingredients.filter((item) => item.currentStock <= item.reorderThreshold).length,
    [ingredients]
  );

  // Quick +10 restock using adjust_ingredient_stock RPC
  const quickRestock = async (ing: ShopIngredient) => {
    try {
      const { data: res, error } = await supabase.rpc("adjust_ingredient_stock", {
        p_ingredient_id: ing.id,
        p_delta: 10,
        p_change_type: "restock",
        p_reason: "Quick +10 restock",
      });

      if (error) throw error;
      const parsed = res as { success: boolean; new_stock: number };
      setIngredients((prev) =>
        prev.map((i) => (i.id === ing.id ? { ...i, currentStock: parsed.new_stock } : i))
      );
      notify(`${ing.name} restocked +10 ${ing.unit}.`, "success");
      void loadAll();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Restock failed.";
      notify(msg, "warning");
    }
  };

  const openAdjustModal = (ing: ShopIngredient, type: typeof adjustType = "adjustment") => {
    setAdjustingIng(ing);
    setAdjustType(type);
    setAdjustDelta(0);
    setAdjustReason("");
    setAdjustModalOpen(true);
  };

  const handleAdjustSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustingIng) return;

    if (adjustDelta === 0) {
      notify("Stock adjustment delta cannot be 0.", "info");
      return;
    }

    setAdjusting(true);
    try {
      const { data: res, error } = await supabase.rpc("adjust_ingredient_stock", {
        p_ingredient_id: adjustingIng.id,
        p_delta: adjustDelta,
        p_change_type: adjustType,
        p_reason: adjustReason.trim() || `${adjustType} log`,
      });

      if (error) throw error;
      const parsed = res as { success: boolean; new_stock: number };
      setIngredients((prev) =>
        prev.map((i) => (i.id === adjustingIng.id ? { ...i, currentStock: parsed.new_stock } : i))
      );
      notify("Stock adjustment logged.", "success");
      setAdjustModalOpen(false);
      void loadAll();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Stock adjustment error.";
      notify(msg, "warning");
    } finally {
      setAdjusting(false);
    }
  };

  const handleSaveIngredient = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ingForm.name.trim()) return;

    try {
      if (editingIng) {
        const { error } = await supabase
          .from("shop_ingredients")
          .update({
            name: ingForm.name.trim(),
            category: ingForm.category,
            unit: ingForm.unit,
            current_stock: ingForm.currentStock,
            reorder_threshold: ingForm.reorderThreshold,
            cost_per_unit: ingForm.costPerUnit,
            expiry_date: ingForm.expiryDate || null,
            updated_at: new Date().toISOString(),
          })
          .eq("id", editingIng.id);

        if (error) throw error;
        notify("Ingredient updated.", "success");
      } else {
        const { error } = await supabase.from("shop_ingredients").insert({
          shop_id: shop.id,
          name: ingForm.name.trim(),
          category: ingForm.category,
          unit: ingForm.unit,
          current_stock: ingForm.currentStock,
          reorder_threshold: ingForm.reorderThreshold,
          cost_per_unit: ingForm.costPerUnit,
          expiry_date: ingForm.expiryDate || null,
        });

        if (error) throw error;
        notify("Ingredient added to inventory.", "success");
      }

      setIngModalOpen(false);
      void loadAll();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to save ingredient.";
      notify(msg, "warning");
    }
  };

  const handleSaveRecipe = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProductId || !recipeForm.ingredientId) {
      notify("Select a product and an ingredient.", "info");
      return;
    }

    try {
      const { error } = await supabase.from("product_ingredient_recipes").insert({
        shop_id: shop.id,
        product_id: selectedProductId,
        variant_key: recipeForm.variantKey,
        ingredient_id: recipeForm.ingredientId,
        quantity_required: recipeForm.quantityRequired,
      });

      if (error) throw error;
      notify("Recipe ingredient link saved.", "success");
      setRecipeModalOpen(false);
      void loadAll();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to link recipe.";
      notify(msg, "warning");
    }
  };

  const handleDeleteRecipe = async (recipeId: string) => {
    try {
      const { error } = await supabase.from("product_ingredient_recipes").delete().eq("id", recipeId);
      if (error) throw error;
      setRecipes((prev) => prev.filter((r) => r.id !== recipeId));
      notify("Recipe item removed.", "success");
    } catch {
      notify("Failed to remove recipe item.", "warning");
    }
  };

  return (
    <div className="shopx-inventory-recipes">
      <div className="shopx-kpis" style={{ marginBottom: "1.5rem" }}>
        <article className="shopx-kpi shopx-kpi--green">
          <span className="shopx-kpi__icon"><Icon name="box" size={21} /></span>
          <div>
            <span>Total Valuation</span>
            <strong>{formatINR(totalValuation)}</strong>
            <small>{ingredients.length} unique ingredients</small>
          </div>
        </article>
        <article className="shopx-kpi shopx-kpi--amber">
          <span className="shopx-kpi__icon"><Icon name="clock" size={21} /></span>
          <div>
            <span>Low Stock Items</span>
            <strong>{lowStockCount}</strong>
            <small>Below reorder threshold</small>
          </div>
        </article>
        <article className="shopx-kpi shopx-kpi--violet">
          <span className="shopx-kpi__icon"><Icon name="menu" size={21} /></span>
          <div>
            <span>Linked Recipes</span>
            <strong>{recipes.length}</strong>
            <small>Automatic order deductions</small>
          </div>
        </article>
      </div>

      <div className="shopx-tabs" style={{ marginBottom: "1.5rem" }}>
        <button
          type="button"
          className={activeTab === "ingredients" ? "is-active" : ""}
          onClick={() => setActiveTab("ingredients")}
        >
          Ingredients Stock ({ingredients.length})
        </button>
        <button
          type="button"
          className={activeTab === "recipes" ? "is-active" : ""}
          onClick={() => setActiveTab("recipes")}
        >
          Product Recipe Builder ({recipes.length})
        </button>
        <button
          type="button"
          className={activeTab === "logs" ? "is-active" : ""}
          onClick={() => setActiveTab("logs")}
        >
          Inventory Movement Logs ({logs.length})
        </button>
      </div>

      {activeTab === "ingredients" && (
        <div className="shopx-card">
          <div className="shopx-card__head" style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div>
              <h2>Raw Ingredients &amp; Stock Directory</h2>
              <p>Manage raw produce, toppings, proteins, packaging, and safety thresholds.</p>
            </div>
            <button
              type="button"
              className="so-btn so-btn--primary"
              onClick={() => {
                setEditingIng(null);
                setIngForm({
                  name: "",
                  category: "Produce",
                  unit: "kg",
                  currentStock: 10,
                  reorderThreshold: 5,
                  costPerUnit: 50,
                  expiryDate: "",
                });
                setIngModalOpen(true);
              }}
            >
              <Icon name="plus" size={15} /> Add Ingredient
            </button>
          </div>

          {loading ? (
            <p className="shopx-tablefoot">Loading inventory…</p>
          ) : ingredients.length === 0 ? (
            <div className="shopx-empty">
              <span><Icon name="box" size={24} /></span>
              <div>
                <strong>No ingredients added</strong>
                <p>Add ingredients like Papaya, Dragon Fruit, Paneer, or Chia Seeds to start automated tracking.</p>
              </div>
            </div>
          ) : (
            <div className="shopx-table-wrap">
              <table className="shopx-table">
                <thead>
                  <tr>
                    <th>Ingredient</th>
                    <th>Category</th>
                    <th>Current Stock</th>
                    <th>Unit Cost</th>
                    <th>Total Value</th>
                    <th>Expiry Date</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {ingredients.map((ing) => {
                    const isLow = ing.currentStock <= ing.reorderThreshold;
                    return (
                      <tr key={ing.id}>
                        <td><strong>{ing.name}</strong></td>
                        <td>{ing.category}</td>
                        <td>
                          <strong>
                            {ing.currentStock} {ing.unit}
                          </strong>
                          <small>Min: {ing.reorderThreshold} {ing.unit}</small>
                        </td>
                        <td>{formatINR(ing.costPerUnit)} / {ing.unit}</td>
                        <td><strong>{formatINR(ing.currentStock * ing.costPerUnit)}</strong></td>
                        <td>{ing.expiryDate || "—"}</td>
                        <td>
                          <span
                            className={`shopx-pill ${
                              ing.currentStock <= 0
                                ? "shopx-pill--red"
                                : isLow
                                ? "shopx-pill--amber"
                                : "shopx-pill--green"
                            }`}
                          >
                            {ing.currentStock <= 0 ? "Out of Stock" : isLow ? "Low Stock" : "In Stock"}
                          </span>
                        </td>
                        <td>
                          <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                            <button
                              type="button"
                              className="shopx-minibtn"
                              onClick={() => void quickRestock(ing)}
                              title="Restock +10 units immediately"
                            >
                              +10 Restock
                            </button>
                            <button
                              type="button"
                              className="shopx-minibtn"
                              onClick={() => openAdjustModal(ing, "adjustment")}
                            >
                              Adjust
                            </button>
                            <button
                              type="button"
                              className="shopx-minibtn"
                              onClick={() => openAdjustModal(ing, "wastage")}
                              style={{ color: "#d97706" }}
                            >
                              Log Waste
                            </button>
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
      )}

      {activeTab === "recipes" && (
        <div className="shopx-card">
          <div className="shopx-card__head" style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div>
              <h2>Product-Ingredient Recipe Builder</h2>
              <p>Map products to ingredients for automated inventory deduction on order acceptance.</p>
            </div>
            <button
              type="button"
              className="so-btn so-btn--primary"
              onClick={() => {
                if (products.length > 0) setSelectedProductId(products[0].id);
                if (ingredients.length > 0) setRecipeForm({ ingredientId: ingredients[0].id, quantityRequired: 0.15, variantKey: "regular" });
                setRecipeModalOpen(true);
              }}
            >
              <Icon name="plus" size={15} /> Link Ingredient to Product
            </button>
          </div>

          {recipes.length === 0 ? (
            <div className="shopx-empty">
              <span><Icon name="menu" size={24} /></span>
              <div>
                <strong>No recipe links configured</strong>
                <p>Link raw ingredients to menu products (e.g. 1 Mixed Fruit Bowl uses 0.15kg Apples + 0.1kg Papaya) so the system atomically updates inventory when orders are accepted.</p>
              </div>
            </div>
          ) : (
            <div className="shopx-table-wrap">
              <table className="shopx-table">
                <thead>
                  <tr>
                    <th>Product</th>
                    <th>Portion / Variant</th>
                    <th>Linked Ingredient</th>
                    <th>Deduction Quantity</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {recipes.map((r) => {
                    const product = products.find((p) => p.id === r.productId);
                    const ingredient = ingredients.find((i) => i.id === r.ingredientId);
                    return (
                      <tr key={r.id}>
                        <td><strong>{product?.name || "Product"}</strong></td>
                        <td><span className="shopx-pill shopx-pill--grey">{r.variantKey}</span></td>
                        <td>{ingredient ? `${ingredient.name} (${ingredient.unit})` : "Ingredient"}</td>
                        <td>
                          <strong>
                            {r.quantityRequired} {ingredient?.unit || "unit"} per order
                          </strong>
                        </td>
                        <td>
                          <button
                            type="button"
                            className="shopx-minibtn"
                            style={{ color: "#b91c1c" }}
                            onClick={() => void handleDeleteRecipe(r.id)}
                          >
                            Unlink
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {activeTab === "logs" && (
        <div className="shopx-card">
          <div className="shopx-card__head">
            <div>
              <h2>Stock Movement &amp; Deduction Logs</h2>
              <p>Audited ledger of automated deductions, manual recounts, and restock batches.</p>
            </div>
          </div>

          {logs.length === 0 ? (
            <p className="shopx-tablefoot">No stock movement logs recorded yet.</p>
          ) : (
            <div className="shopx-table-wrap">
              <table className="shopx-table">
                <thead>
                  <tr>
                    <th>Timestamp</th>
                    <th>Ingredient</th>
                    <th>Change Type</th>
                    <th>Delta</th>
                    <th>New Stock</th>
                    <th>Reason / Ref</th>
                  </tr>
                </thead>
                <tbody>
                  {logs.map((l) => {
                    const ingredient = ingredients.find((i) => i.id === l.ingredientId);
                    return (
                      <tr key={l.id}>
                        <td>{new Date(l.createdAt).toLocaleString("en-IN")}</td>
                        <td><strong>{ingredient?.name || "Ingredient"}</strong></td>
                        <td>
                          <span
                            className={`shopx-pill ${
                              l.changeType === "restock"
                                ? "shopx-pill--green"
                                : l.changeType === "order_deduction"
                                ? "shopx-pill--blue"
                                : l.changeType === "wastage"
                                ? "shopx-pill--red"
                                : "shopx-pill--amber"
                            }`}
                          >
                            {l.changeType.replace("_", " ")}
                          </span>
                        </td>
                        <td>
                          <strong style={{ color: l.quantityDelta >= 0 ? "#166534" : "#b91c1c" }}>
                            {l.quantityDelta >= 0 ? `+${l.quantityDelta}` : l.quantityDelta} {ingredient?.unit}
                          </strong>
                        </td>
                        <td>{l.newStock != null ? `${l.newStock} ${ingredient?.unit}` : "—"}</td>
                        <td>{l.reason || "—"}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Ingredient Modal */}
      {ingModalOpen && (
        <div className="so-modal-backdrop" onClick={() => setIngModalOpen(false)}>
          <div className="so-modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 460 }}>
            <div className="so-modal__head">
              <h3>{editingIng ? "Edit Ingredient" : "Add Raw Ingredient"}</h3>
              <button type="button" className="shopx-icon-btn" onClick={() => setIngModalOpen(false)}>
                ✕
              </button>
            </div>
            <form onSubmit={handleSaveIngredient} className="so-modal__body">
              <label className="so-field">
                <span>Ingredient Name *</span>
                <input
                  type="text"
                  required
                  placeholder="e.g. Fresh Kiwi / Greek Yogurt / Almonds"
                  value={ingForm.name}
                  onChange={(e) => setIngForm({ ...ingForm, name: e.target.value })}
                />
              </label>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.75rem" }}>
                <label className="so-field">
                  <span>Category</span>
                  <select
                    value={ingForm.category}
                    onChange={(e) => setIngForm({ ...ingForm, category: e.target.value })}
                  >
                    <option value="Produce">Produce / Fruits / Veg</option>
                    <option value="Protein">Protein / Paneer / Tofu</option>
                    <option value="Dairy">Dairy &amp; Dressings</option>
                    <option value="Dry Goods">Dry Goods &amp; Seeds</option>
                    <option value="Packaging">Packaging &amp; Bowls</option>
                  </select>
                </label>

                <label className="so-field">
                  <span>Stock Unit</span>
                  <select
                    value={ingForm.unit}
                    onChange={(e) => setIngForm({ ...ingForm, unit: e.target.value })}
                  >
                    <option value="kg">kg (Kilograms)</option>
                    <option value="g">g (Grams)</option>
                    <option value="l">l (Liters)</option>
                    <option value="ml">ml (Milliliters)</option>
                    <option value="pcs">pcs (Pieces)</option>
                  </select>
                </label>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.75rem" }}>
                <label className="so-field">
                  <span>Current Stock</span>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    value={ingForm.currentStock}
                    onChange={(e) => setIngForm({ ...ingForm, currentStock: Number(e.target.value) })}
                  />
                </label>

                <label className="so-field">
                  <span>Reorder Alert Threshold</span>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    value={ingForm.reorderThreshold}
                    onChange={(e) => setIngForm({ ...ingForm, reorderThreshold: Number(e.target.value) })}
                  />
                </label>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.75rem" }}>
                <label className="so-field">
                  <span>Cost per Unit (₹)</span>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    value={ingForm.costPerUnit}
                    onChange={(e) => setIngForm({ ...ingForm, costPerUnit: Number(e.target.value) })}
                  />
                </label>

                <label className="so-field">
                  <span>Expiry Date</span>
                  <input
                    type="date"
                    value={ingForm.expiryDate}
                    onChange={(e) => setIngForm({ ...ingForm, expiryDate: e.target.value })}
                  />
                </label>
              </div>

              <div className="so-modal__actions" style={{ display: "flex", justifyContent: "flex-end", gap: "8px", marginTop: "1rem" }}>
                <button type="button" className="so-btn so-btn--ghost" onClick={() => setIngModalOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="so-btn so-btn--primary">
                  {editingIng ? "Update Ingredient" : "Add to Inventory"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Adjust Stock Modal */}
      {adjustModalOpen && adjustingIng && (
        <div className="so-modal-backdrop" onClick={() => setAdjustModalOpen(false)}>
          <div className="so-modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 440 }}>
            <div className="so-modal__head">
              <h3>
                {adjustType === "wastage" ? "Log Wastage: " : "Adjust Stock: "}
                {adjustingIng.name}
              </h3>
              <button type="button" className="shopx-icon-btn" onClick={() => setAdjustModalOpen(false)}>
                ✕
              </button>
            </div>
            <form onSubmit={handleAdjustSubmit} className="so-modal__body">
              <p style={{ margin: "0 0 1rem", fontSize: "0.9rem", color: "#4b5563" }}>
                Current stock: <strong>{adjustingIng.currentStock} {adjustingIng.unit}</strong>
              </p>

              <label className="so-field">
                <span>Change Type</span>
                <select
                  value={adjustType}
                  onChange={(e) => setAdjustType(e.target.value as typeof adjustType)}
                >
                  <option value="restock">Restock consignment (+)</option>
                  <option value="adjustment">Manual recount (+ or -)</option>
                  <option value="wastage">Wastage / Spoiled (-)</option>
                  <option value="usage">Ad-hoc kitchen usage (-)</option>
                </select>
              </label>

              <label className="so-field">
                <span>Quantity Delta ({adjustingIng.unit}) *</span>
                <input
                  type="number"
                  step="0.01"
                  required
                  placeholder={adjustType === "wastage" ? "e.g. -2.5" : "e.g. 5 or -2"}
                  value={adjustDelta || ""}
                  onChange={(e) => setAdjustDelta(Number(e.target.value))}
                />
                <small>Use negative numbers for deductions or wastage.</small>
              </label>

              <label className="so-field">
                <span>Reason</span>
                <input
                  type="text"
                  placeholder="e.g. Consignment invoice #8921 or Overripe fruit spoilage"
                  value={adjustReason}
                  onChange={(e) => setAdjustReason(e.target.value)}
                />
              </label>

              <div className="so-modal__actions" style={{ display: "flex", justifyContent: "flex-end", gap: "8px", marginTop: "1rem" }}>
                <button type="button" className="so-btn so-btn--ghost" onClick={() => setAdjustModalOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="so-btn so-btn--primary" disabled={adjusting}>
                  {adjusting ? "Updating…" : "Submit Adjustment"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Recipe Link Modal */}
      {recipeModalOpen && (
        <div className="so-modal-backdrop" onClick={() => setRecipeModalOpen(false)}>
          <div className="so-modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 440 }}>
            <div className="so-modal__head">
              <h3>Link Ingredient to Product</h3>
              <button type="button" className="shopx-icon-btn" onClick={() => setRecipeModalOpen(false)}>
                ✕
              </button>
            </div>
            <form onSubmit={handleSaveRecipe} className="so-modal__body">
              <label className="so-field">
                <span>Select Product *</span>
                <select
                  value={selectedProductId}
                  onChange={(e) => setSelectedProductId(e.target.value)}
                  required
                >
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.category})
                    </option>
                  ))}
                </select>
              </label>

              <label className="so-field">
                <span>Select Ingredient *</span>
                <select
                  value={recipeForm.ingredientId}
                  onChange={(e) => setRecipeForm({ ...recipeForm, ingredientId: e.target.value })}
                  required
                >
                  {ingredients.map((i) => (
                    <option key={i.id} value={i.id}>
                      {i.name} ({i.unit})
                    </option>
                  ))}
                </select>
              </label>

              <label className="so-field">
                <span>Quantity Required per Portion *</span>
                <input
                  type="number"
                  step="0.001"
                  min="0.001"
                  required
                  value={recipeForm.quantityRequired}
                  onChange={(e) =>
                    setRecipeForm({ ...recipeForm, quantityRequired: Number(e.target.value) })
                  }
                />
                <small>Amount deducted automatically whenever this product is ordered and accepted.</small>
              </label>

              <div className="so-modal__actions" style={{ display: "flex", justifyContent: "flex-end", gap: "8px", marginTop: "1rem" }}>
                <button type="button" className="so-btn so-btn--ghost" onClick={() => setRecipeModalOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="so-btn so-btn--primary">
                  Save Recipe Link
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
