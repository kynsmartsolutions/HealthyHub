import { useState } from "react";
import { shopSupabase as supabase, uploadImage, BUCKETS } from "../../../lib/supabase";
import { slugify } from "../../../lib/shopowner";
import { useShopCategories } from "../../../hooks/useShopCategories";
import { detectBrowserLocation } from "../../../lib/location";
import { useToast } from "../../../context/ToastContext";
import type { ShopOwnerData } from "../../../hooks/useShopOwnerData";
import { Field, Icon } from "./ui";

const STEPS = ["Kitchen", "Service", "Documents", "Review"];

export function ShopOnboarding({
  ownerId,
  data,
  onBack,
}: {
  ownerId: string;
  data: ShopOwnerData;
  onBack?: () => void;
}) {
  const shop = data.shop;
  const ownerName = shop?.ownerName || "Shop Owner";
  const ownerEmail = shop?.ownerEmail || "owner@healthyhub.in";
  const ownerPhone = shop?.phone || "";
  const { notify } = useToast();
  const { categories: shopCategories } = useShopCategories();
  const [step, setStep] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [detecting, setDetecting] = useState(false);
  const [form, setForm] = useState({
    name: shop?.name || "",
    ownerName: shop?.ownerName || ownerName,
    ownerEmail: ownerEmail,
    phone: shop?.phone || ownerPhone,
    locality: shop?.locality || "",
    address: shop?.address || "",
    country: shop?.country || "India",
    state: shop?.state || "",
    district: shop?.district || "",
    city: shop?.city || "",
    area: shop?.area || "",
    pincode: shop?.pincode || "",
    latitude: shop?.latitude != null ? String(shop.latitude) : "",
    longitude: shop?.longitude != null ? String(shop.longitude) : "",
    minOrderAmount: shop?.minOrderAmount || 0,
    deliveryRadiusKm: shop?.deliveryRadiusKm || 5,
    description: shop?.description || "",
    openingHours: shop?.openingHours || "7:00 AM – 10:00 PM",
    prepTime: shop?.estimatedPrepTimeMinutes || 25,
    logoUrl: shop?.logoUrl || "",
    imageUrl: shop?.imageUrl || "",
    fssaiNumber: shop?.fssaiNumber || "",
    gstNumber: shop?.gstNumber || "",
    tradeLicenseNumber: shop?.tradeLicenseNumber || "",
    fssaiDocUrl: (shop as unknown as { fssaiDocUrl?: string })?.fssaiDocUrl || "",
    gstDocUrl: (shop as unknown as { gstDocUrl?: string })?.gstDocUrl || "",
    tradeLicenseDocUrl: (shop as unknown as { tradeLicenseDocUrl?: string })?.tradeLicenseDocUrl || "",
    accountHolderName: data.payoutAccount?.accountHolderName || "",
    bankName: data.payoutAccount?.bankName || "",
    accountNumber: data.payoutAccount?.accountNumber || "",
    ifscCode: data.payoutAccount?.ifscCode || "",
    upiId: data.payoutAccount?.upiId || "",
  });
  const [categories, setCategories] = useState<string[]>([]);
  const [accepted, setAccepted] = useState(false);
  const [uploadingDoc, setUploadingDoc] = useState<string | null>(null);

  const patch = (key: keyof typeof form, value: string | number) => setForm((prev) => ({ ...prev, [key]: value }));

  const handleDetectLocation = async () => {
    setDetecting(true);
    try {
      const location = await detectBrowserLocation();
      setForm((prev) => ({
        ...prev,
        country: location.country || prev.country,
        state: location.state || prev.state,
        district: location.district || prev.district,
        city: location.city || prev.city,
        area: location.area || prev.area,
        pincode: location.pincode || prev.pincode,
        locality: prev.locality || location.area || location.city || "",
        latitude: location.latitude != null ? String(location.latitude) : prev.latitude,
        longitude: location.longitude != null ? String(location.longitude) : prev.longitude,
      }));
      notify("Shop location detected", "success");
    } catch {
      notify("Could not detect location. Enter it manually.", "info");
    } finally {
      setDetecting(false);
    }
  };

  const toggleCategory = (category: string) =>
    setCategories((prev) => (prev.includes(category) ? prev.filter((c) => c !== category) : [...prev, category]));

  const handleFileUpload = async (field: "fssaiDocUrl" | "gstDocUrl" | "tradeLicenseDocUrl" | "logoUrl" | "imageUrl", file: File) => {
    setUploadingDoc(field);
    try {
      const ext = file.name.split(".").pop() || "png";
      const path = `${ownerId}/${field}-${Date.now()}.${ext}`;
      const bucket = field === "logoUrl" || field === "imageUrl" ? BUCKETS.SHOP_IMAGES : BUCKETS.VERIFICATION_DOCUMENTS;
      const res = await uploadImage(bucket, path, file);
      if (res.url) {
        patch(field, res.url);
        notify("File uploaded successfully", "success");
      } else {
        // Fallback to local Data URL
        const reader = new FileReader();
        reader.onload = (e) => {
          patch(field, e.target?.result as string);
          notify("Document attached", "info");
        };
        reader.readAsDataURL(file);
      }
    } catch {
      const reader = new FileReader();
      reader.onload = (e) => {
        patch(field, e.target?.result as string);
        notify("Document attached", "info");
      };
      reader.readAsDataURL(file);
    } finally {
      setUploadingDoc(null);
    }
  };

  const next = () => {
    if (step === 0) {
      if (form.name.trim().length < 2) return notify("Tell us your kitchen's name", "info");
      if (form.phone.trim().length < 8) return notify("Add a reachable contact number", "info");
      if (form.locality.trim().length < 2) return notify("Add your locality", "info");
      if (form.address.trim().length < 8) return notify("Add the full kitchen address", "info");
      if (form.state.trim().length < 2) return notify("Add your state", "info");
      if (form.city.trim().length < 2) return notify("Add your city", "info");
      if (form.pincode.trim().length < 4) return notify("Add your pincode", "info");
    }
    if (step === 1 && categories.length === 0) return notify("Pick at least one food category", "info");
    setStep((prev) => Math.min(STEPS.length - 1, prev + 1));
  };

  const submit = async () => {
    if (!accepted) {
      notify("Please accept the partner terms to continue", "info");
      return;
    }
    setSubmitting(true);
    try {
      let slug = slugify(form.name) || `kitchen-${Date.now().toString(36)}`;
      const { data: existing } = await supabase.from("shops").select("id").eq("slug", slug).maybeSingle();
      if (existing) slug = `${slug}-${Date.now().toString(36).slice(-4)}`;

      const { data: insertedShop, error } = await supabase.from("shops").insert([
        {
          owner_id: ownerId,
          owner_name: form.ownerName.trim(),
          owner_email: form.ownerEmail.trim(),
          name: form.name.trim(),
          slug,
          locality: form.locality.trim(),
          address: form.address.trim(),
          phone: form.phone.trim(),
          country: form.country.trim() || "India",
          state: form.state.trim() || null,
          district: form.district.trim() || null,
          city: form.city.trim() || null,
          area: form.area.trim() || null,
          pincode: form.pincode.trim() || null,
          latitude: form.latitude ? Number(form.latitude) : null,
          longitude: form.longitude ? Number(form.longitude) : null,
          min_order_amount: Math.max(0, form.minOrderAmount),
          delivery_radius_km: Math.max(1, form.deliveryRadiusKm),
          description: form.description.trim() || null,
          opening_hours: form.openingHours.trim(),
          food_categories: categories,
          estimated_prep_time_minutes: Math.max(1, Math.min(240, form.prepTime)),
          logo_url: form.logoUrl || null,
          image_url: form.imageUrl || form.logoUrl || null,
          cover_image_url: form.imageUrl || null,
          fssai_number: form.fssaiNumber.trim() || null,
          gst_number: form.gstNumber.trim() || null,
          trade_license_number: form.tradeLicenseNumber.trim() || null,
          fssai_doc_url: form.fssaiDocUrl || null,
          gst_doc_url: form.gstDocUrl || null,
          trade_license_doc_url: form.tradeLicenseDocUrl || null,
          status: "pending",
          availability_status: "closed",
          is_accepting_orders: false,
        },
      ]).select().single();

      if (error) throw error;

      if (form.accountHolderName.trim() || form.upiId.trim() || form.accountNumber.trim()) {
        const { error: payoutError } = await supabase.from("shop_payout_accounts").insert({
          shop_id: insertedShop.id,
          account_holder_name: form.accountHolderName.trim() || null,
          bank_name: form.bankName.trim() || null,
          account_number: form.accountNumber.trim() || null,
          ifsc_code: form.ifscCode.trim().toUpperCase() || null,
          upi_id: form.upiId.trim() || null,
        });
        if (payoutError) throw payoutError;
      }

      // Save documents to shop_documents table if uploaded
      const docsToInsert = [];
      if (form.fssaiDocUrl) {
        docsToInsert.push({
          shop_id: insertedShop.id,
          doc_type: "fssai",
          file_url: form.fssaiDocUrl,
          file_name: `FSSAI-${form.fssaiNumber || "Certificate"}`,
          status: "pending",
        });
      }
      if (form.gstDocUrl) {
        docsToInsert.push({
          shop_id: insertedShop.id,
          doc_type: "gst",
          file_url: form.gstDocUrl,
          file_name: `GST-${form.gstNumber || "Certificate"}`,
          status: "pending",
        });
      }
      if (form.tradeLicenseDocUrl) {
        docsToInsert.push({
          shop_id: insertedShop.id,
          doc_type: "trade_license",
          file_url: form.tradeLicenseDocUrl,
          file_name: `TradeLicense-${form.tradeLicenseNumber || "Certificate"}`,
          status: "pending",
        });
      }

      if (docsToInsert.length > 0) {
        await supabase.from("shop_documents").insert(docsToInsert);
      }

      notify("Registration saved as Pending Verification. Admin review in progress.", "success");
      await data.reload();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Could not create your shop", "info");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="so-onboarding">
      <div className="so-onboarding__aside">
        <div className="so-onboarding__brand">
          <span className="so-brand-mark">HH</span>
          <div>
            <strong>HealthyHub</strong>
            <small>Partner console</small>
          </div>
        </div>
        <div className="so-onboarding__pitch">
          <span className="so-eyebrow">Welcome, {ownerName.split(" ")[0]}</span>
          <h1>Turn your kitchen into a HealthyHub storefront</h1>
          <p>
            Join a marketplace built for fresh, wholesome food. Set up in minutes — then manage orders, menu,
            riders and earnings from one calm dashboard.
          </p>
          <ul>
            <li>
              <Icon name="check" size={15} /> Real-time orders with sound alerts
            </li>
            <li>
              <Icon name="check" size={15} /> Menu, availability and offers in your control
            </li>
            <li>
              <Icon name="check" size={15} /> Transparent commission and fast settlements
            </li>
            <li>
              <Icon name="check" size={15} /> Rider handoff tracking built in
            </li>
          </ul>
        </div>
        <div className="so-onboarding__foot">
          <div style={{ display: "flex", gap: "10px", alignItems: "center" }}>
            {onBack && (
              <button type="button" className="so-btn so-btn--ghost" style={{ padding: "4px 10px", fontSize: "0.8rem" }} onClick={onBack}>
                &larr; Back to Dashboard
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="so-onboarding__panel">
        {onBack && (
          <div style={{ marginBottom: "1rem", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <button type="button" className="shopx-btn shopx-btn--ghost" onClick={onBack}>
              &larr; Back to Dashboard
            </button>
            {shop && (
              <span className="shopx-pill shopx-pill--green">
                Status: {shop.status || "Under Review"}
              </span>
            )}
          </div>
        )}
        <div className="so-onboarding__steps">
          {STEPS.map((label, index) => (
            <div key={label} className={`${index === step ? "is-current" : ""} ${index < step ? "is-done" : ""}`}>
              <span>{index < step ? <Icon name="check" size={12} /> : index + 1}</span>
              <small>{label}</small>
            </div>
          ))}
        </div>

        {step === 0 && (
          <div className="so-onboarding__body">
            <h2>Tell us about your kitchen</h2>
            <p>This is what customers will see when they discover you nearby.</p>
            <div className="so-form-grid so-form-grid--plain">
              <Field label="Kitchen / brand name">
                <input value={form.name} onChange={(e) => patch("name", e.target.value)} placeholder="e.g. Green Bowl Kitchen" autoFocus />
              </Field>
              <Field label="Owner name">
                <input value={form.ownerName} onChange={(e) => patch("ownerName", e.target.value)} />
              </Field>
              <Field label="Contact phone">
                <input type="tel" value={form.phone} onChange={(e) => patch("phone", e.target.value)} placeholder="+91 98450 11001" />
              </Field>
              <Field label="Locality">
                <input value={form.locality} onChange={(e) => patch("locality", e.target.value)} placeholder="Indiranagar" />
              </Field>
              <Field label="Full address" className="so-field--wide">
                <textarea rows={2} value={form.address} onChange={(e) => patch("address", e.target.value)} placeholder="Building, street, landmark" />
              </Field>
              <Field label="Country">
                <input value={form.country} onChange={(e) => patch("country", e.target.value)} placeholder="India" />
              </Field>
              <Field label="State">
                <input value={form.state} onChange={(e) => patch("state", e.target.value)} placeholder="Andhra Pradesh" />
              </Field>
              <Field label="District">
                <input value={form.district} onChange={(e) => patch("district", e.target.value)} placeholder="Chittoor" />
              </Field>
              <Field label="City">
                <input value={form.city} onChange={(e) => patch("city", e.target.value)} placeholder="Chittoor" />
              </Field>
              <Field label="Area / locality">
                <input value={form.area} onChange={(e) => patch("area", e.target.value)} placeholder="Kuppam" />
              </Field>
              <Field label="Pincode">
                <input value={form.pincode} onChange={(e) => patch("pincode", e.target.value)} placeholder="517001" inputMode="numeric" />
              </Field>
              <Field label="Latitude" hint="Needed for nearby shop filtering.">
                <input value={form.latitude} onChange={(e) => patch("latitude", e.target.value)} placeholder="13.2244" inputMode="decimal" />
              </Field>
              <Field label="Longitude">
                <input value={form.longitude} onChange={(e) => patch("longitude", e.target.value)} placeholder="79.0882" inputMode="decimal" />
              </Field>
              <div className="so-field--wide">
                <button type="button" className="btn btn--ghost btn--sm" onClick={handleDetectLocation} disabled={detecting}>
                  {detecting ? "Detecting…" : "Use my current location"}
                </button>
              </div>
              <Field label="What makes your food special?" className="so-field--wide" hint="Optional, but customers love a good story.">
                <textarea
                  rows={3}
                  value={form.description}
                  onChange={(e) => patch("description", e.target.value)}
                  placeholder="Seasonal produce, slow-cooked grains, house-made dressings…"
                />
              </Field>
            </div>
          </div>
        )}

        {step === 1 && (
          <div className="so-onboarding__body">
            <h2>Set your service style</h2>
            <p>You can fine-tune all of this later from the dashboard.</p>
            <div className="so-subsection">
              <div className="so-subsection__head">
                <div>
                  <strong>Food categories</strong>
                  <span>Pick everything you serve</span>
                </div>
              </div>
              <div className="so-category-grid">
                {shopCategories.map((category) => (
                  <label key={category.id} className={`so-category ${categories.includes(category.name) ? "is-checked" : ""}`}>
                    <input type="checkbox" checked={categories.includes(category.name)} onChange={() => toggleCategory(category.name)} />
                    <span className="so-check">
                      <Icon name="check" size={11} />
                    </span>
                    {category.name}
                  </label>
                ))}
                {shopCategories.length === 0 && <small>Loading shop categories…</small>}
              </div>
            </div>
            <div className="so-form-row">
              <Field label="Opening hours">
                <input value={form.openingHours} onChange={(e) => patch("openingHours", e.target.value)} />
              </Field>
              <Field label="Prep time (minutes)">
                <input
                  type="number"
                  min="1"
                  max="240"
                  value={form.prepTime}
                  onChange={(e) => patch("prepTime", Number(e.target.value))}
                />
              </Field>
              <Field label="Minimum order (₹)">
                <input
                  type="number"
                  min="0"
                  value={form.minOrderAmount}
                  onChange={(e) => patch("minOrderAmount", Number(e.target.value))}
                />
              </Field>
              <Field label="Delivery radius (KM)">
                <input
                  type="number"
                  min="1"
                  max="100"
                  value={form.deliveryRadiusKm}
                  onChange={(e) => patch("deliveryRadiusKm", Number(e.target.value))}
                />
              </Field>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="so-onboarding__body">
            <h2>Shop Document Verification</h2>
            <p>
              Provide applicable business details. You can save registration as <strong>Pending Verification</strong>.
              Not all documents are mandatory if not legally applicable to your business.
            </p>

            <div className="so-form-grid so-form-grid--plain">
              <Field label="1. FSSAI License Number" hint="Required where applicable for food businesses (14-digit number)">
                <input
                  value={form.fssaiNumber}
                  onChange={(e) => patch("fssaiNumber", e.target.value)}
                  placeholder="e.g. 11223344556677"
                />
              </Field>

              <Field label="2. GST Number" hint="Optional, depending on your business entity / turnover">
                <input
                  value={form.gstNumber}
                  onChange={(e) => patch("gstNumber", e.target.value)}
                  placeholder="e.g. 29ABCDE1234F1Z5"
                />
              </Field>

              <Field label="3. Shop / Trade License Number" hint="Optional where applicable for local commercial compliance">
                <input
                  value={form.tradeLicenseNumber}
                  onChange={(e) => patch("tradeLicenseNumber", e.target.value)}
                  placeholder="e.g. TL-BLR-2026-9812"
                />
              </Field>

              <div className="so-field--wide" style={{ marginTop: "0.5rem" }}>
                <strong style={{ fontSize: "0.88rem", display: "block", marginBottom: "0.35rem", color: "#1e293b" }}>
                  Settlement details (private)
                </strong>
                <small style={{ display: "block", marginBottom: "0.65rem", color: "#64748b" }}>
                  Add a UPI ID or complete bank details for payouts. Only you and HealthyHub Finance can see this.
                </small>
                <div className="so-form-grid so-form-grid--plain">
                  <Field label="Account holder name">
                    <input
                      value={form.accountHolderName}
                      onChange={(e) => patch("accountHolderName", e.target.value)}
                      placeholder="Name as per bank account"
                    />
                  </Field>
                  <Field label="Bank name">
                    <input value={form.bankName} onChange={(e) => patch("bankName", e.target.value)} placeholder="HDFC Bank" />
                  </Field>
                  <Field label="Account number">
                    <input
                      value={form.accountNumber}
                      onChange={(e) => patch("accountNumber", e.target.value)}
                      inputMode="numeric"
                      autoComplete="off"
                    />
                  </Field>
                  <Field label="IFSC code">
                    <input
                      value={form.ifscCode}
                      onChange={(e) => patch("ifscCode", e.target.value.toUpperCase())}
                      placeholder="HDFC0001234"
                    />
                  </Field>
                  <Field label="UPI ID">
                    <input value={form.upiId} onChange={(e) => patch("upiId", e.target.value)} placeholder="shop@upi" />
                  </Field>
                </div>
              </div>

              <Field label="Shop Image / Storefront URL" hint="Display photo for customers in the User App">
                <input
                  value={form.imageUrl}
                  onChange={(e) => patch("imageUrl", e.target.value)}
                  placeholder="https://... or upload below"
                />
              </Field>

              <div className="so-field--wide" style={{ marginTop: "0.5rem" }}>
                <strong style={{ fontSize: "0.88rem", display: "block", marginBottom: "0.5rem", color: "#1e293b" }}>
                  Upload Verification Certificates (PDF / JPG / PNG)
                </strong>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "1rem" }}>
                  {/* FSSAI Certificate */}
                  <div style={{ padding: "0.9rem", border: "1px dashed #cbd5e1", borderRadius: 10, background: "#f8fafc" }}>
                    <span style={{ fontSize: "0.8rem", fontWeight: 700, display: "block", marginBottom: "0.3rem" }}>
                      5. FSSAI Certificate Upload
                    </span>
                    <input
                      type="file"
                      accept=".pdf,.png,.jpg,.jpeg"
                      onChange={(e) => e.target.files?.[0] && void handleFileUpload("fssaiDocUrl", e.target.files[0])}
                      style={{ fontSize: "0.78rem" }}
                    />
                    {uploadingDoc === "fssaiDocUrl" && <small style={{ color: "#047857" }}>Uploading…</small>}
                    {form.fssaiDocUrl && (
                      <small style={{ color: "#047857", display: "block", marginTop: "0.3rem" }}>✓ Attached</small>
                    )}
                  </div>

                  {/* GST Certificate */}
                  <div style={{ padding: "0.9rem", border: "1px dashed #cbd5e1", borderRadius: 10, background: "#f8fafc" }}>
                    <span style={{ fontSize: "0.8rem", fontWeight: 700, display: "block", marginBottom: "0.3rem" }}>
                      6. GST Certificate Upload
                    </span>
                    <input
                      type="file"
                      accept=".pdf,.png,.jpg,.jpeg"
                      onChange={(e) => e.target.files?.[0] && void handleFileUpload("gstDocUrl", e.target.files[0])}
                      style={{ fontSize: "0.78rem" }}
                    />
                    {uploadingDoc === "gstDocUrl" && <small style={{ color: "#047857" }}>Uploading…</small>}
                    {form.gstDocUrl && (
                      <small style={{ color: "#047857", display: "block", marginTop: "0.3rem" }}>✓ Attached</small>
                    )}
                  </div>

                  {/* Shop / Trade License */}
                  <div style={{ padding: "0.9rem", border: "1px dashed #cbd5e1", borderRadius: 10, background: "#f8fafc" }}>
                    <span style={{ fontSize: "0.8rem", fontWeight: 700, display: "block", marginBottom: "0.3rem" }}>
                      4. Shop License Document Upload
                    </span>
                    <input
                      type="file"
                      accept=".pdf,.png,.jpg,.jpeg"
                      onChange={(e) => e.target.files?.[0] && void handleFileUpload("tradeLicenseDocUrl", e.target.files[0])}
                      style={{ fontSize: "0.78rem" }}
                    />
                    {uploadingDoc === "tradeLicenseDocUrl" && <small style={{ color: "#047857" }}>Uploading…</small>}
                    {form.tradeLicenseDocUrl && (
                      <small style={{ color: "#047857", display: "block", marginTop: "0.3rem" }}>✓ Attached</small>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="so-onboarding__body">
            <h2>Ready for a quick review</h2>
            <p>After you submit, the HealthyHub team verifies your kitchen — usually within one business day.</p>
            <div className="so-review-card">
              <div className="so-review-card__top">
                <span className="so-cover-card__logo so-cover-card__logo--sm">
                  <span>{form.name.slice(0, 1).toUpperCase()}</span>
                </span>
                <div>
                  <strong>{form.name || "Your kitchen"}</strong>
                  <span>
                    {form.locality || "Locality"} · {categories.length} categories
                  </span>
                </div>
                <span className="so-status so-status--warning">
                  <span className="so-status__dot" />
                  Pending verification
                </span>
              </div>
              <ul className="so-facts">
                <li>
                  <span>Owner</span>
                  <strong>{form.ownerName}</strong>
                </li>
                <li>
                  <span>Phone</span>
                  <strong>{form.phone}</strong>
                </li>
                <li>
                  <span>Address</span>
                  <strong>{form.address}</strong>
                </li>
                <li>
                  <span>Hours</span>
                  <strong>{form.openingHours}</strong>
                </li>
                <li>
                  <span>FSSAI License</span>
                  <strong>{form.fssaiNumber || "Not provided / Pending"}</strong>
                </li>
                <li>
                  <span>GST Number</span>
                  <strong>{form.gstNumber || "Not applicable / Pending"}</strong>
                </li>
                <li>
                  <span>Trade License</span>
                  <strong>{form.tradeLicenseNumber || "Not applicable"}</strong>
                </li>
                <li>
                  <span>Prep promise</span>
                  <strong>{form.prepTime} minutes</strong>
                </li>
              </ul>
            </div>
            <label className="so-check-row">
              <input type="checkbox" checked={accepted} onChange={(e) => setAccepted(e.target.checked)} />
              <span className="so-check">
                <Icon name="check" size={11} />
              </span>
              I agree to the HealthyHub partner terms, food safety standards and commission policy.
            </label>
            <div className="so-note">
              <Icon name="shield" size={16} />
              <span>You can explore your console while verification is in progress. Customer orders will begin after admin approval.</span>
            </div>
          </div>
        )}

        <div className="so-onboarding__actions">
          {step > 0 ? (
            <button type="button" className="so-btn so-btn--ghost" onClick={() => setStep((prev) => prev - 1)}>
              Back
            </button>
          ) : (
            <span />
          )}
          {step < STEPS.length - 1 ? (
            <button type="button" className="so-btn so-btn--primary" onClick={next}>
              Continue <Icon name="chevron" size={16} />
            </button>
          ) : (
            <button type="button" className="so-btn so-btn--primary" disabled={submitting} onClick={() => void submit()}>
              {submitting ? "Creating kitchen…" : "Submit for verification"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
