import { useDeliveryPortal } from "../../../context/DeliveryPortalContext";
import type { DeliveryOrder } from "../../../types/delivery";

function payout(order: DeliveryOrder): number {
  return order.riderBaseFee + order.riderTip + order.riderBonus;
}

export function DeliveryEarningsView() {
  const portal = useDeliveryPortal();
  const delivered = portal.historyOrders.filter((order) => order.deliveryStatus === "delivered");

  return (
    <main className="delivery-main-content">
      <div className="delivery-summary-grid">
        <section className="delivery-summary-card delivery-summary-primary">
          <span>Today's Earnings</span>
          <strong>₹{portal.stats.todayEarnings.toFixed(0)}</strong>
          <small>Includes tips &amp; bonuses</small>
        </section>
        <section className="delivery-summary-card">
          <span>Trips Completed</span>
          <strong>{portal.stats.todayDeliveries} Trips</strong>
          <small>★ {portal.stats.onTimeRate}% On-Time</small>
        </section>
      </div>

      <section className="delivery-weekly-balance">
        <div>
          <span>Weekly Balance</span>
          <strong>₹{portal.stats.weeklyEarnings.toFixed(2)}</strong>
        </div>
        <span className="delivery-weekly-pill">Auto-Deposit: Tuesday</span>
      </section>

      <div className="delivery-section-heading">Recent Deliveries Today</div>

      {delivered.length === 0 ? (
        <div className="delivery-empty-card delivery-compact-empty">
          <p>No completed deliveries yet today. Complete an order to see it here instantly.</p>
        </div>
      ) : (
        <div className="delivery-trip-list">
          {delivered.map((trip) => (
            <article className="delivery-trip-row" key={trip.id}>
              <div className="delivery-trip-icon">✓</div>
              <div className="delivery-trip-copy">
                <strong>Order #{trip.orderNumber}</strong>
                <small>{trip.customerAddress.split(",")[0]} • Completed</small>
              </div>
              <div className="delivery-trip-amount">
                <strong>+₹{payout(trip).toFixed(0)}</strong>
                <small>Pushed to wallet</small>
              </div>
            </article>
          ))}
        </div>
      )}

      <a className="touch-btn btn-neutral delivery-support-button" href="tel:+919800011111">
        📞 Call Admin Support (+91 98000 11111)
      </a>
    </main>
  );
}
