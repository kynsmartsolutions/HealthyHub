import { useMemo, useState } from "react";
import { Icon } from "../../../pages/portal/shop/ui";
import { adminSupabase as supabase } from "../../../lib/supabase";
import type { AdminDataState } from "../../../hooks/useAdminData";
import type { PortalReview } from "../../../types/portal";

export function AdminReviewsView({ data }: { data: AdminDataState }) {
  const { reviews, shops, reload } = data;

  const [search, setSearch] = useState("");
  const [ratingFilter, setRatingFilter] = useState<string>("all");
  const [shopFilter, setShopFilter] = useState<string>("all");
  const [submittingId, setSubmittingId] = useState<string | null>(null);

  const shopMap = useMemo(() => new Map(shops.map((s) => [s.id, s.name])), [shops]);

  const filteredReviews = useMemo(() => {
    return reviews.filter((r) => {
      if (shopFilter !== "all" && r.shopId !== shopFilter) return false;
      if (ratingFilter !== "all" && String(r.rating) !== ratingFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          r.customerName.toLowerCase().includes(q) ||
          (r.comment && r.comment.toLowerCase().includes(q)) ||
          (r.foodItemName && r.foodItemName.toLowerCase().includes(q)) ||
          (r.ownerReply && r.ownerReply.toLowerCase().includes(q))
        );
      }
      return true;
    });
  }, [reviews, shopFilter, ratingFilter, search]);

  const avgRating = useMemo(() => {
    if (!reviews.length) return null;
    const sum = reviews.reduce((acc, r) => acc + r.rating, 0);
    return (sum / reviews.length).toFixed(1);
  }, [reviews]);

  const toggleHideReview = async (review: PortalReview) => {
    setSubmittingId(review.id);
    try {
      // Toggle reported/flagged state
      const nextReported = !review.isReported;
      const { error } = await supabase
        .from("shop_reviews")
        .update({ is_reported: nextReported, updated_at: new Date().toISOString() })
        .eq("id", review.id);

      if (!error) {
        await reload({ silent: true });
      } else {
        alert(error.message);
      }
    } finally {
      setSubmittingId(null);
    }
  };

  return (
    <div className="admin-view">
      <div className="admin-pagehead">
        <div>
          <h1>Ratings &amp; Reviews Moderation</h1>
          <p>Oversee customer feedback across all kitchens, audit owner responses, and flag abuse.</p>
        </div>
        <div className="admin-pagehead__actions">
          <span className={`hh-badge ${reviews.length > 0 ? "hh-badge--success" : "hh-badge--neutral"}`}>
            {reviews.length > 0 && avgRating
              ? `Average Platform Rating: ★ ${avgRating} (${reviews.length} ${reviews.length === 1 ? "Review" : "Reviews"})`
              : "No ratings yet (0 Reviews)"}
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
            placeholder="Search review comments, customer name, meal..."
            aria-label="Search reviews"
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
          <option value="all">All Kitchen Partners ({shops.length})</option>
          {shops.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>

        <select
          value={ratingFilter}
          onChange={(e) => setRatingFilter(e.target.value)}
          style={{ padding: "8px 12px", borderRadius: "8px", border: "1px solid #cbd5e1", fontSize: "13px" }}
        >
          <option value="all">All Star Ratings</option>
          <option value="5">5 Stars ⭐⭐⭐⭐⭐</option>
          <option value="4">4 Stars ⭐⭐⭐⭐</option>
          <option value="3">3 Stars ⭐⭐⭐</option>
          <option value="2">2 Stars ⭐⭐</option>
          <option value="1">1 Star ⭐</option>
        </select>
      </div>

      {/* Reviews List */}
      <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
        {filteredReviews.length === 0 ? (
          <div className="shopx-card" style={{ padding: "48px 24px", textAlign: "center", color: "#64748b" }}>
            <p>No reviews match your query.</p>
          </div>
        ) : (
          filteredReviews.map((r) => (
            <div
              key={r.id}
              className="shopx-card"
              style={{
                borderLeft: r.isReported ? "4px solid #ef4444" : "4px solid #10b981",
                background: r.isReported ? "#fff5f5" : "#ffffff",
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "8px" }}>
                <div>
                  <strong>{r.customerName}</strong>
                  <span style={{ margin: "0 8px", color: "#94a3b8" }}>·</span>
                  <span style={{ fontSize: "13px", color: "#065f46", fontWeight: 600 }}>
                    {shopMap.get(r.shopId) || "Kitchen"}
                  </span>
                  {r.foodItemName && (
                    <span style={{ fontSize: "12px", color: "#64748b", marginLeft: "6px" }}>
                      on “{r.foodItemName}”
                    </span>
                  )}
                  <div style={{ marginTop: "3px" }}>
                    {"⭐".repeat(Math.max(1, Math.min(5, r.rating)))}
                    <small style={{ color: "#94a3b8", marginLeft: "8px" }}>
                      {new Date(r.createdAt).toLocaleDateString("en-IN", {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                      })}
                    </small>
                  </div>
                </div>

                <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                  {r.isReported && (
                    <span className="hh-badge hh-badge--danger">Hidden / Reported</span>
                  )}
                  <button
                    type="button"
                    className="hh-btn hh-btn--xs hh-btn--ghost"
                    onClick={() => void toggleHideReview(r)}
                    disabled={submittingId === r.id}
                  >
                    {r.isReported ? "Unhide Review" : "Flag & Hide"}
                  </button>
                </div>
              </div>

              <p style={{ margin: "8px 0 0", fontSize: "14px", color: "#1e293b", lineHeight: 1.4 }}>
                “{r.comment}”
              </p>

              {r.ownerReply && (
                <div
                  style={{
                    marginTop: "12px",
                    padding: "10px 14px",
                    background: "#f8fafc",
                    borderLeft: "2px solid #059669",
                    borderRadius: "0 8px 8px 0",
                    fontSize: "13px",
                  }}
                >
                  <strong style={{ color: "#065f46" }}>Kitchen Owner Reply:</strong>
                  <p style={{ margin: "2px 0 0", color: "#334155" }}>{r.ownerReply}</p>
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
