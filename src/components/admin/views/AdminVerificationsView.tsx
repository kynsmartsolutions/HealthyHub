import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { formatINR } from "../../../lib/format";
import { Icon } from "../../../pages/portal/shop/ui";
import type { AdminDataState } from "../../../hooks/useAdminData";
import type { PortalShop } from "../../../types/portal";

type VerificationFilter =
  | "all"
  | "Submitted"
  | "Under Review"
  | "Resubmission Required"
  | "Approved"
  | "Rejected"
  | "Suspended";

export function AdminVerificationsView({ data }: { data: AdminDataState }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const { shops, payoutAccounts, deliveryRiders, reviewShop, reviewDeliveryRider, getSignedDocUrl } = data;

  const [partnerType, setPartnerType] = useState<"kitchens" | "riders">("kitchens");
  const [activeTab, setActiveTab] = useState<VerificationFilter>("Submitted");
  const [search, setSearch] = useState("");
  const [selectedShop, setSelectedShop] = useState<PortalShop | null>(null);
  const [actionModal, setActionModal] = useState<{
    shop: PortalShop;
    action: "approve" | "reject" | "resubmit" | "suspend" | "reactivate";
  } | null>(null);
  const [reviewNote, setReviewNote] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const [riderAction, setRiderAction] = useState<{
    riderId: string;
    riderName: string;
    decision: "approve" | "reject";
  } | null>(null);

  // Signed doc URLs cache
  const [docUrls, setDocUrls] = useState<Record<string, string>>({});
  const [riderDocUrls, setRiderDocUrls] = useState<Array<{ label: string; url: string }>>([]);

  // Auto-select shop from query param if provided
  useEffect(() => {
    const shopId = searchParams.get("shopId");
    if (shopId) {
      const found = shops.find((s) => s.id === shopId);
      if (found) {
        setSelectedShop(found);
      }
    }
  }, [searchParams, shops]);

  // Load signed URLs when selectedShop changes
  useEffect(() => {
    if (!selectedShop) return;
    const fetchSignedUrls = async () => {
      const urls: Record<string, string> = {};
      if (selectedShop.fssaiDocUrl) {
        urls.fssai = await getSignedDocUrl(selectedShop.fssaiDocUrl);
      }
      if (selectedShop.gstDocUrl) {
        urls.gst = await getSignedDocUrl(selectedShop.gstDocUrl);
      }
      if (selectedShop.tradeLicenseDocUrl) {
        urls.trade = await getSignedDocUrl(selectedShop.tradeLicenseDocUrl);
      }
      setDocUrls(urls);
    };
    void fetchSignedUrls();
  }, [selectedShop, getSignedDocUrl]);

  useEffect(() => {
    if (!riderAction) {
      setRiderDocUrls([]);
      return;
    }
    const rider = deliveryRiders.find((item) => item.userId === riderAction.riderId);
    if (!rider) return;
    const docs = [
      ["Driving licence", rider.drivingLicenseUrl],
      ["RC document", rider.rcDocUrl],
      ["Aadhaar", rider.aadhaarDocUrl],
      ["Selfie", rider.selfieUrl],
    ] as Array<[string, string | undefined]>;
    void Promise.all(
      docs
        .filter((entry): entry is [string, string] => Boolean(entry[1]))
        .map(async ([label, path]) => ({ label, url: await getSignedDocUrl(path) }))
    ).then(setRiderDocUrls);
  }, [riderAction, deliveryRiders, getSignedDocUrl]);

  // Filtered shops
  const filteredShops = useMemo(() => {
    return shops.filter((s) => {
      const status = s.verificationStatus || (s.status === "approved" ? "Approved" : "Submitted");
      if (activeTab !== "all" && status !== activeTab) {
        return false;
      }
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          s.name.toLowerCase().includes(q) ||
          s.locality.toLowerCase().includes(q) ||
          s.phone.includes(q) ||
          (s.fssaiNumber && s.fssaiNumber.toLowerCase().includes(q))
        );
      }
      return true;
    });
  }, [shops, activeTab, search]);

  // Tab counts
  const counts = useMemo(() => {
    const map: Record<string, number> = {
      all: shops.length,
      Submitted: 0,
      "Under Review": 0,
      "Resubmission Required": 0,
      Approved: 0,
      Rejected: 0,
      Suspended: 0,
    };
    shops.forEach((s) => {
      const status = s.verificationStatus || (s.status === "approved" ? "Approved" : "Submitted");
      if (map[status] !== undefined) map[status] += 1;
    });
    return map;
  }, [shops]);

  const handleReviewSubmit = async () => {
    if (!actionModal) return;
    const { shop, action } = actionModal;

    if ((action === "reject" || action === "resubmit") && !reviewNote.trim()) {
      alert("Please provide a note or reason explaining the decision to the shop partner.");
      return;
    }

    setSubmitting(true);
    let targetStatus = "Approved";
    if (action === "reject") targetStatus = "Rejected";
    if (action === "resubmit") targetStatus = "Resubmission Required";
    if (action === "suspend") targetStatus = "Suspended";
    if (action === "reactivate") targetStatus = "Approved";

    const ok = await reviewShop(shop.id, targetStatus, reviewNote.trim() || undefined);
    setSubmitting(false);

    if (ok) {
      setActionModal(null);
      setReviewNote("");
      if (selectedShop?.id === shop.id) {
        setSelectedShop(null);
        setSearchParams({});
      }
    } else {
      alert("Failed to update verification status. Please check your admin privileges.");
    }
  };

  const selectedShopPayout = selectedShop
    ? payoutAccounts.find((p) => p.shopId === selectedShop.id)
    : null;

  return (
    <div className="admin-view">
      <div className="admin-pagehead">
        <div>
          <h1>Partner KYC &amp; Verification Hub</h1>
          <p>Review legal credentials, FSSAI licenses, driving licenses, and approve platform partners.</p>
        </div>
      </div>

      {/* Partner Entity Switcher */}
      <div style={{ display: "flex", gap: "8px", marginBottom: "16px" }}>
        <button
          type="button"
          onClick={() => setPartnerType("kitchens")}
          style={{
            padding: "8px 16px",
            borderRadius: "8px",
            border: "none",
            fontSize: "13px",
            fontWeight: 700,
            cursor: "pointer",
            background: partnerType === "kitchens" ? "#059669" : "#e2e8f0",
            color: partnerType === "kitchens" ? "#ffffff" : "#475569",
          }}
        >
          Kitchen Partners ({shops.length})
        </button>
        <button
          type="button"
          onClick={() => setPartnerType("riders")}
          style={{
            padding: "8px 16px",
            borderRadius: "8px",
            border: "none",
            fontSize: "13px",
            fontWeight: 700,
            cursor: "pointer",
            background: partnerType === "riders" ? "#059669" : "#e2e8f0",
            color: partnerType === "riders" ? "#ffffff" : "#475569",
          }}
        >
          Delivery Fleet Partners ({deliveryRiders.length})
        </button>
      </div>

      {partnerType === "riders" ? (
        <>
          <div className="shopx-card" style={{ padding: 0, overflowX: "auto" }}>
            <div style={{ padding: "16px 20px", borderBottom: "1px solid #e2e8f0", background: "#f8fafc" }}>
              <h3 style={{ margin: 0, fontSize: "14px", fontWeight: 700, color: "#0f172a" }}>
                Delivery Partner Onboarding Verification Queue
              </h3>
            </div>
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Partner</th>
                  <th>Vehicle &amp; Reg</th>
                  <th>Driving License</th>
                  <th>Preferred Zone</th>
                  <th>Status</th>
                  <th style={{ textAlign: "right" }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {deliveryRiders.length === 0 && (
                  <tr>
                    <td colSpan={6} style={{ padding: "18px", textAlign: "center", color: "#64748b" }}>
                      No delivery partner profiles have been registered yet.
                    </td>
                  </tr>
                )}
                {deliveryRiders.map((r) => (
                  <tr key={r.id}>
                    <td>
                      <div style={{ fontWeight: 600, color: "#0f172a" }}>{r.fullName}</div>
                      <div style={{ fontSize: "12px", color: "#64748b" }}>{r.phone || r.email}</div>
                    </td>
                    <td>
                      <div style={{ fontWeight: 600, textTransform: "capitalize" }}>{r.vehicleType}</div>
                      <div style={{ fontSize: "11px", color: "#64748b" }}>{r.vehicleNumber || "—"}</div>
                    </td>
                    <td>
                      <div style={{ fontFamily: "monospace", fontSize: "12px", color: "#334155" }}>
                        {r.drivingLicenseNumber || "—"}
                      </div>
                      <div style={{ fontSize: "11px", color: "#94a3b8" }}>RC: {r.rcNumber || "—"}</div>
                    </td>
                    <td style={{ fontSize: "12px", color: "#475569" }}>{r.preferredZone || "—"}</td>
                    <td>
                      <span
                        className={`shopx-badge ${
                          r.verificationStatus === "Approved"
                            ? "shopx-badge--success"
                            : r.verificationStatus === "Rejected"
                            ? "shopx-badge--danger"
                            : "shopx-badge--muted"
                        }`}
                      >
                        {r.verificationStatus}
                      </span>
                      {r.rejectionReason && (
                        <div style={{ marginTop: "4px", fontSize: "11px", color: "#b91c1c" }}>{r.rejectionReason}</div>
                      )}
                    </td>
                    <td style={{ textAlign: "right", whiteSpace: "nowrap" }}>
                      {r.verificationStatus === "Pending Admin Approval" ? (
                        <>
                          <button
                            type="button"
                            className="hh-btn hh-btn--primary hh-btn--xs"
                            style={{ marginRight: "6px" }}
                            onClick={() => {
                              setReviewNote("");
                              setRiderAction({ riderId: r.userId || r.id, riderName: r.fullName, decision: "approve" });
                            }}
                          >
                            Approve Rider
                          </button>
                          <button
                            type="button"
                            className="hh-btn hh-btn--ghost hh-btn--xs"
                            style={{ color: "#dc2626" }}
                            onClick={() => {
                              setReviewNote("");
                              setRiderAction({ riderId: r.userId || r.id, riderName: r.fullName, decision: "reject" });
                            }}
                          >
                            Reject
                          </button>
                        </>
                      ) : (
                        <span style={{ fontSize: "12px", color: "#94a3b8" }}>No action available</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {riderAction && (
            <div style={{ position: "fixed", inset: 0, background: "rgba(15,23,42,.5)", display: "grid", placeItems: "center", zIndex: 1000, padding: "20px" }}>
              <div style={{ width: "min(520px, 100%)", background: "#ffffff", borderRadius: "14px", padding: "22px" }}>
                <h3 style={{ margin: "0 0 8px", color: "#0f172a" }}>
                  {riderAction.decision === "approve" ? "Approve" : "Reject"} {riderAction.riderName}
                </h3>
                <p style={{ margin: "0 0 14px", color: "#64748b", fontSize: "13px" }}>
                  {riderAction.decision === "approve"
                    ? "The rider will be able to go online and receive assignments immediately."
                    : "Provide a reason the rider can see and use to correct the profile."}
                </p>

                {riderDocUrls.length > 0 && (
                  <div style={{ marginBottom: "14px", display: "flex", gap: "8px", flexWrap: "wrap" }}>
                    {riderDocUrls.map((doc) => (
                      <a key={doc.label} href={doc.url} target="_blank" rel="noreferrer" style={{ fontSize: "12px", color: "#059669" }}>
                        {doc.label}
                      </a>
                    ))}
                  </div>
                )}

                {riderAction.decision === "reject" && (
                  <textarea
                    value={reviewNote}
                    onChange={(event) => setReviewNote(event.target.value)}
                    placeholder="Reason for rejection"
                    rows={4}
                    style={{ width: "100%", padding: "10px 12px", borderRadius: "8px", border: "1px solid #cbd5e1", marginBottom: "14px" }}
                  />
                )}

                <div style={{ display: "flex", gap: "10px", justifyContent: "flex-end" }}>
                  <button type="button" className="hh-btn hh-btn--ghost" onClick={() => setRiderAction(null)}>
                    Cancel
                  </button>
                  <button
                    type="button"
                    className={riderAction.decision === "reject" ? "hh-btn hh-btn--ghost" : "hh-btn hh-btn--primary"}
                    style={riderAction.decision === "reject" ? { color: "#dc2626" } : undefined}
                    disabled={submitting}
                    onClick={async () => {
                      if (riderAction.decision === "reject" && !reviewNote.trim()) {
                        alert("Please provide a rejection reason for the delivery partner.");
                        return;
                      }
                      setSubmitting(true);
                      const ok = await reviewDeliveryRider(
                        riderAction.riderId,
                        riderAction.decision,
                        reviewNote.trim() || undefined
                      );
                      setSubmitting(false);
                      if (!ok) {
                        alert("Failed to review the delivery partner profile. Please check your admin privileges.");
                        return;
                      }
                      setRiderAction(null);
                      setReviewNote("");
                    }}
                  >
                    {submitting ? "Saving…" : riderAction.decision === "approve" ? "Confirm Approval" : "Confirm Rejection"}
                  </button>
                </div>
              </div>
            </div>
          )}
        </>
      ) : (
        <>
      <div className="admin-subtabs">
        {(
          [
            "Submitted",
            "Under Review",
            "Resubmission Required",
            "Approved",
            "Rejected",
            "Suspended",
            "all",
          ] as VerificationFilter[]
        ).map((tab) => (
          <button
            key={tab}
            type="button"
            className={`admin-subtab ${activeTab === tab ? "is-active" : ""}`}
            onClick={() => setActiveTab(tab)}
          >
            <span>{tab === "all" ? "All Kitchens" : tab}</span>
            <span className="admin-subtab__badge">{counts[tab] ?? 0}</span>
          </button>
        ))}
      </div>

      {/* Search & Actions Bar */}
      <div style={{ display: "flex", gap: "12px", marginBottom: "16px" }}>
        <div className="shopx-search" style={{ flex: 1, maxWidth: "420px" }}>
          <Icon name="search" size={16} />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by kitchen name, phone, FSSAI..."
            aria-label="Search verifications"
          />
          {search && (
            <button type="button" className="shopx-search__clear" onClick={() => setSearch("")}>
              <Icon name="close" size={14} />
            </button>
          )}
        </div>
      </div>

      {/* Table */}
      <div className="shopx-card" style={{ padding: 0 }}>
        {filteredShops.length === 0 ? (
          <div style={{ padding: "48px 24px", textAlign: "center", color: "#64748b" }}>
            <div
              className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto mb-3"
              style={{
                width: "48px",
                height: "48px",
                borderRadius: "16px",
                backgroundColor: "#ecfdf5",
                color: "#059669",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                margin: "0 auto 12px",
              }}
            >
              <Icon name="check" size={24} />
            </div>
            <h3 style={{ margin: "12px 0 4px", fontSize: "16px", color: "#0f172a" }}>
              No kitchens found in this queue
            </h3>
            <p style={{ margin: 0, fontSize: "13px" }}>
              Try selecting a different status tab or adjusting your search.
            </p>
          </div>
        ) : (
          <div className="shopx-table-wrap">
            <table className="shopx-table">
              <thead>
                <tr>
                  <th>Kitchen Partner</th>
                  <th>Locality &amp; Address</th>
                  <th>FSSAI Number</th>
                  <th>GST Number</th>
                  <th>KYC Status</th>
                  <th>Date Joined</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {filteredShops.map((shop) => (
                  <tr key={shop.id}>
                    <td>
                      <strong>{shop.name}</strong>
                      <small style={{ display: "block", color: "#64748b" }}>
                        {shop.phone} · {shop.ownerEmail || "No email"}
                      </small>
                    </td>
                    <td>
                      {shop.locality}
                      <small style={{ display: "block", color: "#94a3b8" }}>{shop.address}</small>
                    </td>
                    <td>
                      <code>{shop.fssaiNumber || "Not submitted"}</code>
                    </td>
                    <td>
                      <code>{shop.gstNumber || "Not registered"}</code>
                    </td>
                    <td>
                      <span
                        className={`hh-badge ${
                          shop.verificationStatus === "Approved"
                            ? "hh-badge--success"
                            : shop.verificationStatus === "Rejected"
                              ? "hh-badge--danger"
                              : shop.verificationStatus === "Suspended"
                                ? "hh-badge--danger"
                                : "hh-badge--warning"
                        }`}
                      >
                        {shop.verificationStatus || "Pending"}
                      </span>
                    </td>
                    <td>
                      <small>
                        {new Date(shop.createdAt).toLocaleDateString("en-IN", {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                        })}
                      </small>
                    </td>
                    <td>
                      <button
                        type="button"
                        className="hh-btn hh-btn--xs hh-btn--primary"
                        onClick={() => {
                          setSelectedShop(shop);
                          setSearchParams({ shopId: shop.id });
                        }}
                      >
                        Inspect KYC
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Detailed Inspection Drawer */}
      {selectedShop && (
        <>
          <div
            className="admin-drawer__scrim"
            onClick={() => {
              setSelectedShop(null);
              setSearchParams({});
            }}
          />
          <aside className="admin-drawer" role="dialog" aria-modal="true" aria-label="Kitchen Verification">
            <div className="admin-drawer__head">
              <div>
                <h2>{selectedShop.name}</h2>
                <small style={{ color: "#64748b" }}>
                  Status: <strong>{selectedShop.verificationStatus || "Pending"}</strong> · ID: #{selectedShop.id.slice(0, 8)}
                </small>
              </div>
              <button
                type="button"
                className="hh-icon-btn"
                onClick={() => {
                  setSelectedShop(null);
                  setSearchParams({});
                }}
                aria-label="Close drawer"
              >
                <Icon name="close" size={18} />
              </button>
            </div>

            <div className="admin-drawer__body">
              {/* Partner Overview */}
              <div style={{ display: "flex", gap: "16px", alignItems: "center", marginBottom: "20px" }}>
                <span
                  style={{
                    width: "56px",
                    height: "56px",
                    borderRadius: "12px",
                    background: "#ecfdf5",
                    color: "#065f46",
                    display: "grid",
                    placeItems: "center",
                    fontWeight: 800,
                    fontSize: "20px",
                    border: "1px solid #a7f3d0",
                    overflow: "hidden",
                  }}
                >
                  {selectedShop.logoUrl ? (
                    <img
                      src={selectedShop.logoUrl}
                      alt=""
                      style={{ width: "100%", height: "100%", objectFit: "cover" }}
                    />
                  ) : (
                    selectedShop.name.slice(0, 1)
                  )}
                </span>
                <div>
                  <h3 style={{ margin: "0 0 4px", fontSize: "16px", color: "#0f172a" }}>
                    {selectedShop.name}
                  </h3>
                  <p style={{ margin: 0, fontSize: "13px", color: "#475569" }}>
                    Phone: {selectedShop.phone} · Min Order: {formatINR(selectedShop.minOrderAmount)}
                  </p>
                  <p style={{ margin: 0, fontSize: "12px", color: "#64748b" }}>
                    {selectedShop.address}, {selectedShop.locality}{" "}
                    {selectedShop.pincode ? `· ${selectedShop.pincode}` : ""}
                  </p>
                </div>
              </div>

              {/* Coordinates / Map link */}
              {selectedShop.latitude && selectedShop.longitude && (
                <div style={{ marginBottom: "20px" }}>
                  <a
                    href={`https://maps.google.com/?q=${selectedShop.latitude},${selectedShop.longitude}`}
                    target="_blank"
                    rel="noreferrer"
                    className="hh-btn hh-btn--xs hh-btn--ghost"
                  >
                    <Icon name="location" size={14} /> View GPS Location ({selectedShop.latitude}, {selectedShop.longitude})
                  </a>
                </div>
              )}

              {/* Verification Notes from previous review */}
              {selectedShop.verificationNotes && (
                <div
                  style={{
                    padding: "12px 14px",
                    background: "#fef3c7",
                    border: "1px solid #fde68a",
                    borderRadius: "8px",
                    marginBottom: "20px",
                    fontSize: "13px",
                    color: "#92400e",
                  }}
                >
                  <strong>Admin Note on File:</strong> {selectedShop.verificationNotes}
                </div>
              )}

              {/* Legal Credentials & Document Previews */}
              <h4 style={{ margin: "20px 0 10px", fontSize: "14px", color: "#0f172a", textTransform: "uppercase", letterSpacing: "0.04em" }}>
                1. Food Safety &amp; License Credentials
              </h4>

              {/* FSSAI */}
              <div className="admin-doc-card">
                <div className="admin-doc-card__head">
                  <div>
                    <strong>FSSAI Registration / License</strong>
                    <p>Number: {selectedShop.fssaiNumber ? <code>{selectedShop.fssaiNumber}</code> : "Not Provided"}</p>
                  </div>
                  {docUrls.fssai ? (
                    <a
                      href={docUrls.fssai}
                      target="_blank"
                      rel="noreferrer"
                      className="hh-btn hh-btn--xs hh-btn--primary"
                    >
                      <Icon name="download" size={13} /> View Certificate
                    </a>
                  ) : (
                    <span style={{ fontSize: "11px", color: "#94a3b8" }}>No document file</span>
                  )}
                </div>
              </div>

              {/* GSTIN */}
              <div className="admin-doc-card">
                <div className="admin-doc-card__head">
                  <div>
                    <strong>Goods &amp; Services Tax (GSTIN)</strong>
                    <p>Number: {selectedShop.gstNumber ? <code>{selectedShop.gstNumber}</code> : "Unregistered (Exempt)"}</p>
                  </div>
                  {docUrls.gst ? (
                    <a
                      href={docUrls.gst}
                      target="_blank"
                      rel="noreferrer"
                      className="hh-btn hh-btn--xs hh-btn--primary"
                    >
                      <Icon name="download" size={13} /> View Certificate
                    </a>
                  ) : (
                    <span style={{ fontSize: "11px", color: "#94a3b8" }}>No document file</span>
                  )}
                </div>
              </div>

              {/* Trade License */}
              <div className="admin-doc-card">
                <div className="admin-doc-card__head">
                  <div>
                    <strong>Municipal Trade License / Registration</strong>
                    <p>Number: {selectedShop.tradeLicenseNumber ? <code>{selectedShop.tradeLicenseNumber}</code> : "Not Provided"}</p>
                  </div>
                  {docUrls.trade ? (
                    <a
                      href={docUrls.trade}
                      target="_blank"
                      rel="noreferrer"
                      className="hh-btn hh-btn--xs hh-btn--primary"
                    >
                      <Icon name="download" size={13} /> View Certificate
                    </a>
                  ) : (
                    <span style={{ fontSize: "11px", color: "#94a3b8" }}>No document file</span>
                  )}
                </div>
              </div>

              {/* Bank Settlement Account Status */}
              <h4 style={{ margin: "24px 0 10px", fontSize: "14px", color: "#0f172a", textTransform: "uppercase", letterSpacing: "0.04em" }}>
                2. Linked Settlement Account
              </h4>
              {selectedShopPayout ? (
                <div className="admin-doc-card" style={{ background: "#ecfdf5", borderColor: "#a7f3d0" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <div>
                      <strong style={{ color: "#065f46" }}>{selectedShopPayout.bankName}</strong>
                      <p style={{ color: "#047857" }}>
                        Holder: {selectedShopPayout.accountHolderName} · A/C: {selectedShopPayout.accountNumber} · IFSC: {selectedShopPayout.ifscCode}
                      </p>
                      {selectedShopPayout.upiId && <p style={{ color: "#047857" }}>UPI ID: {selectedShopPayout.upiId}</p>}
                    </div>
                    <span className="hh-badge hh-badge--success">Verified Account</span>
                  </div>
                </div>
              ) : (
                <div className="admin-doc-card" style={{ background: "#fffbeb", borderColor: "#fde68a" }}>
                  <strong style={{ color: "#92400e" }}>No Payout Account Linked</strong>
                  <p style={{ color: "#78350f" }}>Shop owner has not yet submitted bank account or UPI settlement details.</p>
                </div>
              )}
            </div>

            {/* Decision Actions Foot */}
            <div className="admin-drawer__foot">
              {selectedShop.verificationStatus !== "Approved" && (
                <button
                  type="button"
                  className="hh-btn hh-btn--success"
                  onClick={() => setActionModal({ shop: selectedShop, action: "approve" })}
                >
                  <Icon name="check" size={15} /> Approve Kitchen
                </button>
              )}

              <button
                type="button"
                className="hh-btn hh-btn--ghost"
                onClick={() => setActionModal({ shop: selectedShop, action: "resubmit" })}
              >
                Request Resubmission
              </button>

              {selectedShop.verificationStatus === "Approved" ? (
                <button
                  type="button"
                  className="hh-btn hh-btn--danger"
                  onClick={() => setActionModal({ shop: selectedShop, action: "suspend" })}
                >
                  Suspend Kitchen
                </button>
              ) : selectedShop.verificationStatus === "Suspended" ? (
                <button
                  type="button"
                  className="hh-btn hh-btn--success"
                  onClick={() => setActionModal({ shop: selectedShop, action: "reactivate" })}
                >
                  Reactivate Kitchen
                </button>
              ) : (
                <button
                  type="button"
                  className="hh-btn hh-btn--danger"
                  onClick={() => setActionModal({ shop: selectedShop, action: "reject" })}
                >
                  Reject Kitchen
                </button>
              )}
            </div>
          </aside>
        </>
      )}

      {/* Confirmation / Review Modal */}
      {actionModal && (
        <div className="admin-modal-layer">
          <div className="admin-modal-box">
            <div className="admin-modal-head">
              <h3>
                {actionModal.action === "approve"
                  ? "Approve Kitchen Partner"
                  : actionModal.action === "reject"
                    ? "Reject Kitchen Partner"
                    : actionModal.action === "resubmit"
                      ? "Request Document Resubmission"
                      : actionModal.action === "suspend"
                        ? "Suspend Kitchen Partner"
                        : "Reactivate Kitchen Partner"}
              </h3>
              <button
                type="button"
                className="hh-icon-btn"
                onClick={() => setActionModal(null)}
              >
                <Icon name="close" size={16} />
              </button>
            </div>
            <div className="admin-modal-body">
              <p style={{ margin: "0 0 16px", fontSize: "14px", color: "#334155" }}>
                Target: <strong>{actionModal.shop.name}</strong> ({actionModal.shop.phone})
              </p>

              <label style={{ display: "block", marginBottom: "8px", fontSize: "13px", fontWeight: 600 }}>
                {actionModal.action === "approve"
                  ? "Approval Note (Optional):"
                  : actionModal.action === "resubmit"
                    ? "Mandatory instructions for required documents:"
                    : "Reason for rejection / suspension:"}
              </label>
              <textarea
                value={reviewNote}
                onChange={(e) => setReviewNote(e.target.value)}
                rows={4}
                style={{
                  width: "100%",
                  padding: "10px 12px",
                  borderRadius: "8px",
                  border: "1px solid #cbd5e1",
                  fontSize: "13px",
                  fontFamily: "inherit",
                }}
                placeholder={
                  actionModal.action === "approve"
                    ? "e.g. All documents verified. Welcome to HealthyHub!"
                    : actionModal.action === "resubmit"
                      ? "e.g. FSSAI certificate is blurry. Please upload a clear scan."
                      : "e.g. Invalid address or expired license credentials."
                }
              />
            </div>
            <div className="admin-modal-foot">
              <button
                type="button"
                className="hh-btn hh-btn--ghost"
                onClick={() => setActionModal(null)}
                disabled={submitting}
              >
                Cancel
              </button>
              <button
                type="button"
                className={`hh-btn ${
                  actionModal.action === "approve" || actionModal.action === "reactivate"
                    ? "hh-btn--primary"
                    : "hh-btn--danger"
                }`}
                onClick={() => void handleReviewSubmit()}
                disabled={submitting}
              >
                {submitting ? "Processing…" : "Confirm Decision"}
              </button>
            </div>
          </div>
        </div>
      )}
        </>
      )}
    </div>
  );
}
