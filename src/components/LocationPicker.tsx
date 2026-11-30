import { useEffect, useMemo, useState } from "react";
import { useLocation } from "../context/LocationContext";
import { useToast } from "../context/ToastContext";
import {
  formatLocationLabel,
  geocodeAddress,
  loadCities,
  loadCountries,
  loadDistricts,
  loadStates,
  type CountryOption,
  type CustomerLocation,
} from "../lib/location";

interface LocationPickerProps {
  open: boolean;
  onClose: () => void;
}

export function LocationPicker({ open, onClose }: LocationPickerProps) {
  const { notify } = useToast();
  const {
    location,
    busy,
    error,
    setLocation,
    detectLocation,
    resolvePincode,
  } = useLocation();

  const [countries, setCountries] = useState<CountryOption[]>([]);
  const [states, setStates] = useState<string[]>([]);
  const [districts, setDistricts] = useState<string[]>([]);
  const [cities, setCities] = useState<string[]>([]);
  const [loadingRegions, setLoadingRegions] = useState(false);
  const [pin, setPin] = useState("");
  const [form, setForm] = useState({
    country: "India",
    state: "",
    district: "",
    city: "",
    area: "",
    pincode: "",
  });

  useEffect(() => {
    if (!open) return;
    let alive = true;
    loadCountries()
      .then((items) => {
        if (alive) setCountries(items);
      })
      .catch(() => {
        if (alive) setCountries([{ name: "India", iso2: "IN" }]);
      });
    return () => {
      alive = false;
    };
  }, [open]);

  useEffect(() => {
    if (!open || !form.country) return;
    let alive = true;
    setLoadingRegions(true);
    setStates([]);
    loadStates(form.country)
      .then((items) => {
        if (alive) setStates(items);
      })
      .catch(() => {
        if (alive) setStates([]);
      })
      .finally(() => {
        if (alive) setLoadingRegions(false);
      });
    return () => {
      alive = false;
    };
  }, [form.country, open]);

  useEffect(() => {
    if (!open || !form.country || !form.state) {
      setDistricts([]);
      setCities([]);
      return;
    }
    let alive = true;
    setLoadingRegions(true);
    Promise.allSettled([loadDistricts(form.country, form.state), loadCities(form.country, form.state)])
      .then(([districtResult, cityResult]) => {
        if (!alive) return;
        setDistricts(districtResult.status === "fulfilled" ? districtResult.value : []);
        setCities(cityResult.status === "fulfilled" ? cityResult.value : []);
      })
      .finally(() => {
        if (alive) setLoadingRegions(false);
      });
    return () => {
      alive = false;
    };
  }, [form.country, form.state, open]);

  const manualLabel = useMemo(
    () =>
      formatLocationLabel({
        country: form.country,
        state: form.state,
        district: form.district,
        city: form.city,
        area: form.area,
        pincode: form.pincode,
      }),
    [form],
  );

  if (!open) return null;

  const finish = async (next: CustomerLocation, successMessage: string) => {
    setLocation(next);
    notify(successMessage, "success");
    onClose();
  };

  const handleDetect = async () => {
    try {
      const next = await detectLocation();
      await finish(next, `Location set to ${next.label}`);
    } catch (detectError) {
      notify(detectError instanceof Error ? detectError.message : "Could not detect your location", "info");
    }
  };

  const handlePin = async () => {
    try {
      const next = await resolvePincode(pin);
      await finish(next, `Location set to ${next.label}`);
    } catch (pinError) {
      notify(pinError instanceof Error ? pinError.message : "Could not find this PIN code", "info");
    }
  };

  const handleManual = async () => {
    if (!form.country || !form.state || !(form.city || form.area)) {
      notify("Select your state and enter a city or area", "info");
      return;
    }
    let next: CustomerLocation = {
      label: manualLabel,
      country: form.country,
      state: form.state,
      district: form.district || undefined,
      city: form.city || undefined,
      area: form.area || form.city || undefined,
      pincode: form.pincode || undefined,
      source: "manual",
    };
    try {
      const geocoded = await geocodeAddress(
        [form.area, form.city, form.district, form.state, form.country].filter(Boolean).join(", "),
      );
      next = {
        ...next,
        latitude: geocoded.latitude,
        longitude: geocoded.longitude,
        state: next.state || geocoded.state,
        district: next.district || geocoded.district,
        city: next.city || geocoded.city,
        pincode: next.pincode || geocoded.pincode,
      };
    } catch {
      // A manually selected city still works for browsing, but distance needs coordinates.
    }
    await finish(next, `Location set to ${next.label}`);
  };

  return (
    <div className="location-modal" role="dialog" aria-modal="true" aria-labelledby="location-modal-title">
      <button type="button" className="location-modal__backdrop" onClick={onClose} aria-label="Close location picker" />
      <div className="location-modal__panel">
        <div className="location-modal__head">
          <div>
            <span className="eyebrow">Set your area</span>
            <h2 id="location-modal-title">Find shops near you</h2>
            <p>Use your current location, a PIN code, or choose your area manually.</p>
          </div>
          <button type="button" className="location-modal__close" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </div>

        {location && (
          <div className="location-current">
            <span className="location-current__dot" aria-hidden="true" />
            <div>
              <strong>Current location</strong>
              <p>{formatLocationLabel(location)}</p>
            </div>
          </div>
        )}

        <div className="location-modal__section">
          <button type="button" className="location-detect-card" onClick={handleDetect} disabled={busy}>
            <span className="location-detect-card__icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 2a8 8 0 0 0-8 8c0 5.25 8 12 8 12s8-6.75 8-12a8 8 0 0 0-8-8z" />
                <circle cx="12" cy="10" r="3" />
              </svg>
            </span>
            <span>
              <strong>{busy ? "Locating…" : "Use my current location"}</strong>
              <small>Best for accurate nearby-shop distance.</small>
            </span>
          </button>

          <div className="location-pin-row">
            <label htmlFor="location-pin">Or enter PIN code</label>
            <div className="location-pin-input">
              <input
                id="location-pin"
                inputMode="numeric"
                autoComplete="postal-code"
                maxLength={6}
                placeholder="6-digit PIN code"
                value={pin}
                onChange={(event) => setPin(event.target.value.replace(/\D/g, "").slice(0, 6))}
                onKeyDown={(event) => {
                  if (event.key === "Enter") void handlePin();
                }}
              />
              <button type="button" className="btn btn--primary btn--sm" onClick={handlePin} disabled={busy || pin.length !== 6}>
                Find
              </button>
            </div>
          </div>
        </div>

        <div className="location-modal__divider"><span>or choose manually</span></div>

        <div className="location-form">
          <label>
            <span>Country</span>
            <select
              value={form.country}
              onChange={(event) => setForm({ country: event.target.value, state: "", district: "", city: "", area: "", pincode: "" })}
            >
              {countries.length === 0 && <option value="India">India</option>}
              {countries.map((country) => (
                <option key={country.iso2 || country.name} value={country.name}>{country.name}</option>
              ))}
            </select>
          </label>

          <label>
            <span>State</span>
            <select
              value={form.state}
              onChange={(event) => setForm((prev) => ({ ...prev, state: event.target.value, district: "", city: "" }))}
              disabled={loadingRegions || states.length === 0}
            >
              <option value="">{loadingRegions ? "Loading…" : "Select state"}</option>
              {states.map((state) => (
                <option key={state} value={state}>{state}</option>
              ))}
            </select>
          </label>

          <label>
            <span>District / County</span>
            {districts.length > 0 ? (
              <select
                value={form.district}
                onChange={(event) => setForm((prev) => ({ ...prev, district: event.target.value }))}
              >
                <option value="">Select district</option>
                {districts.map((district) => (
                  <option key={district} value={district}>{district}</option>
                ))}
              </select>
            ) : (
              <input
                value={form.district}
                onChange={(event) => setForm((prev) => ({ ...prev, district: event.target.value }))}
                placeholder={form.country === "India" ? "Select state first" : "Optional"}
              />
            )}
          </label>

          <label>
            <span>City / Town</span>
            <input
              list="location-city-options"
              value={form.city}
              onChange={(event) => setForm((prev) => ({ ...prev, city: event.target.value }))}
              placeholder={form.state ? "Type or select city" : "Select state first"}
            />
            <datalist id="location-city-options">
              {cities.map((city) => (
                <option key={city} value={city} />
              ))}
            </datalist>
          </label>

          <label>
            <span>Area / Locality</span>
            <input
              value={form.area}
              onChange={(event) => setForm((prev) => ({ ...prev, area: event.target.value }))}
              placeholder="Area, street or locality"
            />
          </label>

          <label>
            <span>PIN / Postal code</span>
            <input
              inputMode="numeric"
              value={form.pincode}
              onChange={(event) => setForm((prev) => ({ ...prev, pincode: event.target.value.replace(/[^\dA-Za-z -]/g, "").slice(0, 12) }))}
              placeholder="Postal code"
            />
          </label>
        </div>

        {error && <p className="location-error" role="alert">{error}</p>}

        <button type="button" className="btn btn--primary btn--block" onClick={handleManual} disabled={busy}>
          Use this location
        </button>
      </div>
    </div>
  );
}
