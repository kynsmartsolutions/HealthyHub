import { useEffect, useState, useCallback, useMemo } from "react";
import { shopSupabase as supabase } from "../../../lib/supabase";
import { useToast } from "../../../context/ToastContext";
import type { PortalShop, PortalProduct, PortalInventoryItem } from "../../../types/portal";
import type { FoodSafetyChecklist, FoodSafetyItem } from "../../../types/database";
import { Icon } from "./ui";

interface Props {
  shop: PortalShop;
  products: PortalProduct[];
  inventory: PortalInventoryItem[];
}

const DEFAULT_CHECKLIST_ITEMS: FoodSafetyItem[] = [
  { id: "cs1", label: "Cold Storage temperature is below 4°C (39°F)", passed: true },
  { id: "cs2", label: "Workstations & cutting boards sanitized with food-grade solution", passed: true },
  { id: "cs3", label: "Raw fruits & leafy vegetables washed with ozone/purified water", passed: true },
  { id: "cs4", label: "Staff wearing clean aprons, hair nets, and disposable gloves", passed: true },
  { id: "cs5", label: "All cut fruits & prepped toppings labeled with prep time and best before", passed: true },
  { id: "cs6", label: "Handwash sink fully stocked with antibacterial soap & paper towels", passed: true },
  { id: "cs7", label: "Waste bins emptied and segregated according to hygiene rules", passed: true },
  { id: "cs8", label: "Packaging containers inspection: dry, sterile, and sealed", passed: true },
];

export function FoodSafetyView({ shop, products }: Props) {
  const { notify } = useToast();
  const [checklists, setChecklists] = useState<FoodSafetyChecklist[]>([]);
  const [loading, setLoading] = useState(true);
  const [shift, setShift] = useState<"morning" | "evening">("morning");
  const [items, setItems] = useState<FoodSafetyItem[]>(DEFAULT_CHECKLIST_ITEMS);
  const [verifierName, setVerifierName] = useState("");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [rawIngredients, setRawIngredients] = useState<
    { id: string; name: string; current_stock: number; unit: string; expiry_date: string | null }[]
  >([]);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [checklistsRes, ingRes] = await Promise.all([
        supabase
          .from("food_safety_checklists")
          .select("*")
          .eq("shop_id", shop.id)
          .order("checklist_date", { ascending: false })
          .limit(14),
        supabase
          .from("shop_ingredients")
          .select("id, name, current_stock, unit, expiry_date")
          .eq("shop_id", shop.id),
      ]);

      if (checklistsRes.data) {
        setChecklists(
          checklistsRes.data.map((row) => ({
            id: row.id,
            shopId: row.shop_id,
            checklistDate: row.checklist_date,
            shift: row.shift as "morning" | "evening",
            items: (row.items as FoodSafetyItem[]) || [],
            verifiedBy: row.verified_by,
            notes: row.notes,
            createdAt: row.created_at,
          }))
        );
      }

      if (ingRes.data) {
        setRawIngredients(
          ingRes.data.map((r) => ({
            id: r.id,
            name: r.name,
            current_stock: Number(r.current_stock || 0),
            unit: r.unit,
            expiry_date: r.expiry_date as string | null,
          }))
        );
      }
    } catch {
      notify("Failed to load safety records.", "warning");
    } finally {
      setLoading(false);
    }
  }, [shop.id, notify]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  // Expiry audit
  const now = new Date();
  const todayIso = now.toISOString().slice(0, 10);
  const in48Hours = new Date(now.getTime() + 48 * 3600 * 1000).toISOString().slice(0, 10);

  const expiredIngredients = useMemo(
    () => rawIngredients.filter((i) => i.expiry_date && i.expiry_date < todayIso),
    [rawIngredients, todayIso]
  );

  const expiringSoonIngredients = useMemo(
    () =>
      rawIngredients.filter(
        (i) => i.expiry_date && i.expiry_date >= todayIso && i.expiry_date <= in48Hours
      ),
    [rawIngredients, todayIso, in48Hours]
  );

  // Allergen Matrix
  const allergenMatrix = useMemo(() => {
    const map = new Map<string, string[]>();
    products.forEach((p) => {
      if (p.allergens && p.allergens.length > 0) {
        p.allergens.forEach((allergen) => {
          const list = map.get(allergen) || [];
          if (!list.includes(p.name)) list.push(p.name);
          map.set(allergen, list);
        });
      }
    });
    return Array.from(map.entries()).map(([allergen, prods]) => ({
      allergen,
      products: prods,
    }));
  }, [products]);

  const toggleItem = (id: string) => {
    setItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, passed: !item.passed } : item))
    );
  };

  const handleSaveChecklist = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!verifierName.trim()) {
      notify("Please enter the name of the staff member verifying safety.", "info");
      return;
    }

    setSubmitting(true);
    try {
      const { error } = await supabase.from("food_safety_checklists").insert({
        shop_id: shop.id,
        checklist_date: todayIso,
        shift,
        items,
        verified_by: verifierName.trim(),
        notes: notes.trim() || null,
      });

      if (error) throw error;
      notify("Daily safety audit submitted successfully.", "success");
      setNotes("");
      void loadData();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to record checklist.";
      notify(msg, "warning");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="shopx-safety">
      {expiredIngredients.length > 0 && (
        <div
          style={{
            background: "#fee2e2",
            border: "1px solid #fecaca",
            borderRadius: "10px",
            padding: "1rem 1.25rem",
            marginBottom: "1.5rem",
            display: "flex",
            alignItems: "center",
            gap: "1rem",
          }}
        >
          <span style={{ fontSize: "1.5rem" }}>⚠️</span>
          <div>
            <strong style={{ color: "#991b1b" }}>
              Expired Ingredients Detected ({expiredIngredients.length})
            </strong>
            <p style={{ margin: "0.2rem 0 0", color: "#b91c1c", fontSize: "0.85rem" }}>
              {expiredIngredients.map((i) => `${i.name} (Expired on ${i.expiry_date})`).join(", ")}.
              Dispose of these immediately to maintain 100% fresh preparation standards.
            </p>
          </div>
        </div>
      )}

      {expiringSoonIngredients.length > 0 && (
        <div
          style={{
            background: "#fef3c7",
            border: "1px solid #fde68a",
            borderRadius: "10px",
            padding: "1rem 1.25rem",
            marginBottom: "1.5rem",
            display: "flex",
            alignItems: "center",
            gap: "1rem",
          }}
        >
          <span style={{ fontSize: "1.5rem" }}>⏳</span>
          <div>
            <strong style={{ color: "#92400e" }}>
              Ingredients Expiring Within 48 Hours ({expiringSoonIngredients.length})
            </strong>
            <p style={{ margin: "0.2rem 0 0", color: "#b45309", fontSize: "0.85rem" }}>
              {expiringSoonIngredients
                .map((i) => `${i.name} (${i.current_stock} ${i.unit} - Expiry: ${i.expiry_date})`)
                .join(", ")}
              . Prioritize usage today.
            </p>
          </div>
        </div>
      )}

      <div className="shopx-grid-2" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1.5rem" }}>
        {/* Daily Hygiene Audit Checklist */}
        <div className="shopx-card">
          <div className="shopx-card__head">
            <div>
              <h2>Daily Hygiene &amp; Freshness Checklist</h2>
              <p>FSSAI-compliant daily food safety check for shift handovers.</p>
            </div>
          </div>

          <form onSubmit={handleSaveChecklist} style={{ marginTop: "1rem" }}>
            <div style={{ display: "flex", gap: "1rem", marginBottom: "1rem" }}>
              <label className="so-field" style={{ flex: 1 }}>
                <span>Shift</span>
                <select value={shift} onChange={(e) => setShift(e.target.value as "morning" | "evening")}>
                  <option value="morning">Morning Shift (Opening)</option>
                  <option value="evening">Evening Shift (Pre-Dinner)</option>
                </select>
              </label>

              <label className="so-field" style={{ flex: 1 }}>
                <span>Verified By *</span>
                <input
                  type="text"
                  required
                  placeholder="e.g. Head Chef / Manager"
                  value={verifierName}
                  onChange={(e) => setVerifierName(e.target.value)}
                />
              </label>
            </div>

            <div className="shopx-checklist-list" style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
              {items.map((item) => (
                <label
                  key={item.id}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "0.75rem",
                    padding: "0.6rem 0.8rem",
                    borderRadius: "6px",
                    background: item.passed ? "#f0fdf4" : "#fef2f2",
                    border: `1px solid ${item.passed ? "#bbf7d0" : "#fecaca"}`,
                    cursor: "pointer",
                    fontSize: "0.88rem",
                  }}
                >
                  <input
                    type="checkbox"
                    checked={item.passed}
                    onChange={() => toggleItem(item.id)}
                    style={{ width: 18, height: 18 }}
                  />
                  <span style={{ color: item.passed ? "#166534" : "#991b1b", flex: 1 }}>
                    {item.label}
                  </span>
                  <span className={`shopx-pill ${item.passed ? "shopx-pill--green" : "shopx-pill--red"}`}>
                    {item.passed ? "Passed" : "Action Needed"}
                  </span>
                </label>
              ))}
            </div>

            <label className="so-field" style={{ marginTop: "1rem" }}>
              <span>Supervisor Notes / Temperature Log</span>
              <textarea
                rows={2}
                placeholder="e.g. Chiller logged at 3.2°C. Fresh fruit consignment inspected."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </label>

            <button
              type="submit"
              className="so-btn so-btn--primary"
              style={{ marginTop: "1rem", width: "100%" }}
              disabled={submitting}
            >
              {submitting ? "Submitting Audit…" : "Sign & Record Audit"}
            </button>
          </form>
        </div>

        {/* Allergen Matrix & Past Audits */}
        <div>
          <div className="shopx-card">
            <div className="shopx-card__head">
              <div>
                <h2>Allergen Safety Matrix</h2>
                <p>Identified allergen warnings across your active menu items.</p>
              </div>
            </div>

            {allergenMatrix.length === 0 ? (
              <p className="shopx-tablefoot">No allergen tags configured on products yet.</p>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem", marginTop: "1rem" }}>
                {allergenMatrix.map(({ allergen, products: prods }) => (
                  <div
                    key={allergen}
                    style={{
                      padding: "0.75rem 1rem",
                      borderRadius: "8px",
                      background: "#fafaf9",
                      border: "1px solid #e7e5e4",
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                      <strong style={{ color: "#b91c1c", fontSize: "0.9rem" }}>⚠️ Contains {allergen}</strong>
                      <span className="shopx-pill shopx-pill--amber">{prods.length} items</span>
                    </div>
                    <small style={{ color: "#57534e", marginTop: "0.25rem", display: "block" }}>
                      {prods.join(", ")}
                    </small>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="shopx-card" style={{ marginTop: "1.5rem" }}>
            <div className="shopx-card__head">
              <div>
                <h2>Recent Safety Inspection Logs</h2>
                <p>Logged shift audits with verifier signatures.</p>
              </div>
            </div>

            {loading ? (
              <p className="shopx-tablefoot">Loading safety logs…</p>
            ) : checklists.length === 0 ? (
              <div className="shopx-empty">
                <span><Icon name="check" size={24} /></span>
                <div>
                  <strong>No audits logged yet</strong>
                  <p>Complete your first daily hygiene checklist on the left.</p>
                </div>
              </div>
            ) : (
              <div className="shopx-table-wrap">
                <table className="shopx-table">
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Shift</th>
                      <th>Score</th>
                      <th>Verified By</th>
                    </tr>
                  </thead>
                  <tbody>
                    {checklists.map((c) => {
                      const passedCount = c.items.filter((i) => i.passed).length;
                      return (
                        <tr key={c.id}>
                          <td>{new Date(`${c.checklistDate}T00:00:00`).toLocaleDateString("en-IN")}</td>
                          <td>
                            <span className="shopx-pill shopx-pill--blue" style={{ textTransform: "capitalize" }}>
                              {c.shift}
                            </span>
                          </td>
                          <td>
                            <strong>
                              {passedCount}/{c.items.length} Passed
                            </strong>
                          </td>
                          <td>{c.verifiedBy || "Staff"}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
