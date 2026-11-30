import { useMemo, useState } from "react";
import { formatINR } from "../../../lib/format";
import { KpiCard } from "../../../pages/portal/shop/ui";
import type { AdminDataState } from "../../../hooks/useAdminData";

export function AdminAnalyticsView({ data }: { data: AdminDataState }) {
  const { orders, shops, products } = data;

  const [range, setRange] = useState<"7d" | "30d" | "all">("30d");

  const filteredOrders = useMemo(() => {
    if (range === "all") return orders;
    const days = range === "7d" ? 7 : 30;
    const start = Date.now() - days * 86400000;
    return orders.filter((o) => new Date(o.createdAt).getTime() >= start);
  }, [orders, range]);

  const completed = useMemo(
    () => filteredOrders.filter((o) => o.orderStatus === "completed"),
    [filteredOrders]
  );
  const cancelled = useMemo(
    () => filteredOrders.filter((o) => o.orderStatus === "cancelled" || o.orderStatus === "rejected"),
    [filteredOrders]
  );

  const gmv = useMemo(() => completed.reduce((sum, o) => sum + o.totalAmount, 0), [completed]);
  const commission = useMemo(() => completed.reduce((sum, o) => sum + o.commissionAmount, 0), [completed]);
  const aov = completed.length ? Math.round(gmv / completed.length) : 0;
  const cancellationRate = filteredOrders.length
    ? Math.round((cancelled.length / filteredOrders.length) * 100)
    : 0;

  // Top Performing Shops
  const topShops = useMemo(() => {
    const shopMap = new Map(shops.map((s) => [s.id, s.name]));
    const map = new Map<string, { name: string; orders: number; gmv: number }>();
    completed.forEach((o) => {
      const name = shopMap.get(o.shopId) || "Kitchen";
      const entry = map.get(o.shopId) || { name, orders: 0, gmv: 0 };
      entry.orders += 1;
      entry.gmv += o.totalAmount;
      map.set(o.shopId, entry);
    });
    return Array.from(map.values()).sort((a, b) => b.gmv - a.gmv).slice(0, 5);
  }, [completed, shops]);

  // Top Selling Products
  const topProducts = useMemo(() => {
    const map = new Map<string, { name: string; quantity: number; revenue: number }>();
    completed.forEach((o) => {
      o.items?.forEach((item) => {
        const entry = map.get(item.productName) || { name: item.productName, quantity: 0, revenue: 0 };
        entry.quantity += item.quantity;
        entry.revenue += item.subtotal;
        map.set(item.productName, entry);
      });
    });
    return Array.from(map.values()).sort((a, b) => b.revenue - a.revenue).slice(0, 5);
  }, [completed]);

  // GMV Trend Chart
  const trend = useMemo(() => {
    const days = range === "7d" ? 7 : range === "30d" ? 15 : 12;
    const now = new Date();
    return Array.from({ length: days }).map((_, i) => {
      const d = new Date(now.getTime() - (days - 1 - i) * (range === "all" ? 30 : 1) * 86400000);
      const key = d.toDateString();
      const dayTotal = completed
        .filter((o) => new Date(o.createdAt).toDateString() === key)
        .reduce((sum, o) => sum + o.totalAmount, 0);
      return {
        label: d.toLocaleDateString("en-IN", { weekday: "short", day: "numeric" }),
        value: dayTotal,
      };
    });
  }, [completed, range]);

  const maxTrend = Math.max(1, ...trend.map((t) => t.value));

  return (
    <div className="admin-view">
      <div className="admin-pagehead">
        <div>
          <h1>Platform Intelligence &amp; Analytics</h1>
          <p>Interactive sales velocity, top food partners, item share, and cancellation health.</p>
        </div>
        <div className="admin-pagehead__actions">
          <div className="shopx-segmented">
            {(["7d", "30d", "all"] as const).map((r) => (
              <button
                key={r}
                type="button"
                className={range === r ? "is-active" : ""}
                onClick={() => setRange(r)}
              >
                {r === "7d" ? "Last 7 Days" : r === "30d" ? "Last 30 Days" : "All Time"}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* KPI Cards */}
      <section className="shopx-kpis" style={{ marginBottom: "24px" }}>
        <KpiCard
          icon="earnings"
          label="Gross Merchandise Value"
          value={formatINR(gmv)}
          hint={`${completed.length} completed orders`}
          tone="green"
        />
        <KpiCard
          icon="trend"
          label="Platform Commission"
          value={formatINR(commission)}
          hint="HealthyHub platform revenue"
          tone="blue"
        />
        <KpiCard
          icon="analytics"
          label="Average Order Value"
          value={formatINR(aov)}
          hint="Per completed pickup"
          tone="purple"
        />
        <KpiCard
          icon="alert"
          label="Cancellation Rate"
          value={`${cancellationRate}%`}
          hint={`${cancelled.length} cancelled / rejected`}
          tone={cancellationRate > 15 ? "orange" : "green"}
        />
      </section>

      {/* Chart & Top Kitchens */}
      <div className="shopx-grid shopx-grid--analytics" style={{ marginBottom: "24px" }}>
        <section className="shopx-card">
          <div className="shopx-card__head">
            <div>
              <h2>Platform GMV Velocity</h2>
              <p>Daily completed merchandise volume in period</p>
            </div>
            <span className="shopx-countpill">{formatINR(gmv)}</span>
          </div>
          <div className="shopx-barchart" style={{ height: "180px", alignItems: "flex-end" }}>
            {trend.map((t, idx) => (
              <div key={idx} style={{ flex: 1, textAlign: "center" }}>
                <div
                  style={{
                    height: `${Math.max(6, (t.value / maxTrend) * 100)}%`,
                    background: "linear-gradient(180deg, #10b981 0%, #047857 100%)",
                    borderRadius: "4px 4px 0 0",
                    margin: "0 auto",
                    width: "60%",
                    minWidth: "12px",
                  }}
                  title={formatINR(t.value)}
                />
                <small style={{ fontSize: "10.5px", color: "#64748b", marginTop: "6px", display: "block" }}>
                  {t.label}
                </small>
              </div>
            ))}
          </div>
        </section>

        <section className="shopx-card">
          <div className="shopx-card__head">
            <div>
              <h2>Top Kitchen Partners</h2>
              <p>Ranked by GMV in this period</p>
            </div>
          </div>
          {topShops.length === 0 ? (
            <p style={{ color: "#64748b", fontSize: "13px" }}>No completed sales in this period.</p>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
              {topShops.map((s, idx) => (
                <div
                  key={s.name}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    padding: "10px 14px",
                    background: "#f8fafc",
                    borderRadius: "8px",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                    <span
                      style={{
                        width: "24px",
                        height: "24px",
                        borderRadius: "50%",
                        background: "#ecfdf5",
                        color: "#065f46",
                        display: "grid",
                        placeItems: "center",
                        fontSize: "12px",
                        fontWeight: 700,
                      }}
                    >
                      {idx + 1}
                    </span>
                    <div>
                      <strong>{s.name}</strong>
                      <small style={{ display: "block", color: "#64748b" }}>{s.orders} orders</small>
                    </div>
                  </div>
                  <strong>{formatINR(s.gmv)}</strong>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Top Products */}
      <section className="shopx-card">
        <div className="shopx-card__head">
          <div>
            <h2>Top Selling Food Items Platform-Wide</h2>
            <p>Highest revenue meal bowls, salads, and healthy meals</p>
          </div>
          <span className="shopx-countpill">{products.length} products</span>
        </div>
        {topProducts.length === 0 ? (
          <p style={{ color: "#64748b", fontSize: "13px" }}>No items sold in this period.</p>
        ) : (
          <div className="shopx-table-wrap">
            <table className="shopx-table">
              <thead>
                <tr>
                  <th>Rank</th>
                  <th>Product</th>
                  <th>Quantity Sold</th>
                  <th>Total Revenue</th>
                </tr>
              </thead>
              <tbody>
                {topProducts.map((p, idx) => (
                  <tr key={p.name}>
                    <td>
                      <span className="shopx-topitem__rank">{idx + 1}</span>
                    </td>
                    <td>
                      <strong>{p.name}</strong>
                    </td>
                    <td>{p.quantity} units</td>
                    <td>
                      <strong>{formatINR(p.revenue)}</strong>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
