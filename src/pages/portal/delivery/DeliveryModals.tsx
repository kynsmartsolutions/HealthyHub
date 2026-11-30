import { useDeliveryPortal } from "../../../context/DeliveryPortalContext";

export function DeliveryModals() {
  const portal = useDeliveryPortal();

  return (
    <>
      {portal.sosOpen && (
        <div className="delivery-modal-backdrop" onClick={() => portal.setSosOpen(false)}>
          <div className="delivery-modal" onClick={(event) => event.stopPropagation()}>
            <div className="delivery-modal-icon delivery-modal-icon-danger">🚨</div>
            <h3>Emergency SOS Assistance</h3>
            <p>Need urgent on-road safety or medical assistance? Tap a hotline below to dial immediately.</p>
            <div className="delivery-modal-actions">
              <a className="touch-btn btn-danger" href="tel:112">🚓 Police Emergency (112)</a>
              <a className="touch-btn btn-orange" href="tel:108">🚑 Ambulance Medical Emergency (108)</a>
              <a className="touch-btn btn-emerald" href="tel:+919800011111">🛡️ HealthyHub Safety Desk (+91 98000 11111)</a>
              <button type="button" className="touch-btn btn-neutral" onClick={() => portal.setSosOpen(false)}>
                Cancel &amp; Return
              </button>
            </div>
          </div>
        </div>
      )}

      {portal.otpOpen && portal.activeOrder && (
        <div className="delivery-modal-backdrop" onClick={portal.closeOtpModal}>
          <div className="delivery-modal" onClick={(event) => event.stopPropagation()}>
            <div className="delivery-modal-icon">🔐</div>
            <h3>Confirm Drop: #{portal.activeOrder.orderNumber}</h3>
            <p>
              Ask <strong>{portal.activeOrder.customerName}</strong> for their 4-digit delivery confirmation code.
            </p>
            <input
              className="delivery-otp-input"
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              maxLength={6}
              autoFocus
              value={portal.otpInput}
              onChange={(event) => portal.setOtpInput(event.target.value)}
              placeholder="• • • •"
              aria-label="Delivery OTP"
            />
            {portal.mode === "demo" && (
              <span className="delivery-otp-hint">Demo PIN: 1234</span>
            )}
            {portal.otpError && <div className="delivery-error-banner">{portal.otpError}</div>}
            <div className="delivery-modal-actions delivery-modal-actions-row">
              <button type="button" className="touch-btn btn-neutral" onClick={portal.closeOtpModal}>
                Cancel
              </button>
              <button
                type="button"
                className="touch-btn btn-emerald"
                onClick={() => void portal.confirmDelivery()}
                disabled={portal.busy}
              >
                ✓ Complete Drop
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
