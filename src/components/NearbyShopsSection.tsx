import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ShopCard } from "./ShopCard";
import { LocationPicker } from "./LocationPicker";
import { useLocation } from "../context/LocationContext";
import {
  decorateCustomerShop,
  loadApprovedShops,
  loadShopCategories,
  shopMatchesCategory,
  type CustomerShop,
  type ShopCategory,
} from "../lib/customerShops";
import { formatLocationLabel } from "../lib/location";

const NEARBY_RADIUS_KM = 5;

export function NearbyShopsSection() {
  const { location } = useLocation();
  const [shops, setShops] = useState<CustomerShop[]>([]);
  const [categories, setCategories] = useState<ShopCategory[]>([]);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [pickerOpen, setPickerOpen] = useState(false);
  const [selectedLocality, setSelectedLocality] = useState("All Localities");
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");

  useEffect(() => {
    let alive = true;
    Promise.allSettled([loadApprovedShops(), loadShopCategories()])
      .then(([shopResult, categoryResult]) => {
        if (!alive) return;
        if (shopResult.status === "fulfilled") {
          setShops(shopResult.value);
          setStatus("ready");
        } else {
          setStatus("error");
        }
        setCategories(categoryResult.status === "fulfilled" ? categoryResult.value : []);
      })
      .catch(() => {
        if (alive) setStatus("error");
      });
    return () => {
      alive = false;
    };
  }, []);

  const userCoords = useMemo(
    () =>
      location?.latitude != null && location?.longitude != null
        ? { lat: location.latitude, lng: location.longitude }
        : null,
    [location],
  );

  const localities = useMemo(() => {
    const names = new Set<string>();
    shops.forEach((shop) => {
      if (shop.locality) names.add(shop.locality);
    });
    return ["All Localities", ...Array.from(names).sort((a, b) => a.localeCompare(b))];
  }, [shops]);

  const filteredShops = useMemo(() => {
    return shops
      .map((shop) =>
        decorateCustomerShop(shop, userCoords ? { lat: userCoords.lat, lng: userCoords.lng } : null),
      )
      .filter((shop) => {
        if (userCoords && !shop.isDemo) {
          const hasShopCoordinates = shop.latitude != null && shop.longitude != null;
          const withinRadius =
            hasShopCoordinates &&
            shop.distanceKm != null &&
            shop.distanceKm <= NEARBY_RADIUS_KM;
          if (!withinRadius) return false;
        }

        const matchesLocality =
          selectedLocality === "All Localities" ||
          shop.locality.toLowerCase() === selectedLocality.toLowerCase();

        const clean = searchQuery.trim().toLowerCase();
        const matchesSearch =
          !clean ||
          shop.name.toLowerCase().includes(clean) ||
          shop.locality.toLowerCase().includes(clean) ||
          shop.foodCategories.some((category) => category.toLowerCase().includes(clean));

        const matchesCategory =
          categoryFilter === "all" ||
          shopMatchesCategory(categoryFilter, shop.foodCategories);

        return matchesLocality && matchesSearch && matchesCategory;
      })
      .sort((a, b) => {
        if (a.isDemo !== b.isDemo) return a.isDemo ? 1 : -1;
        if (a.distanceKm != null && b.distanceKm != null) return a.distanceKm - b.distanceKm;
        if (a.distanceKm != null) return -1;
        if (b.distanceKm != null) return 1;
        return (b.rating ?? 0) - (a.rating ?? 0);
      });
  }, [shops, userCoords, selectedLocality, searchQuery, categoryFilter]);

  const locationLabel = location ? formatLocationLabel(location) : "";
  const hasCoordinates = Boolean(userCoords);
  const categoryTabs = useMemo(
    () => [
      { id: "all", label: "All Shops" },
      ...categories.map((category) => ({ id: category.name, label: category.name })),
    ],
    [categories],
  );

  return (
    <section className="nearby-shops-section" id="nearby-kitchens" aria-labelledby="nearby-shops-title">
      <div className="container">
        <div className="nearby-shops-header">
          <div>
            <span className="eyebrow">Approved HealthyHub Kitchens</span>
            <h2 id="nearby-shops-title">Order from a Verified Shop Near You</h2>
            <p>
              Browse live HealthyHub shops and order fresh dishes directly from the kitchen that
              prepares them.
            </p>
          </div>

          <div className="nearby-location-bar">
            <button
              type="button"
              className={`location-picker-trigger ${location ? "is-set" : ""}`}
              onClick={() => setPickerOpen(true)}
            >
              <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M12 2a8 8 0 0 0-8 8c0 5.25 8 12 8 12s8-6.75 8-12a8 8 0 0 0-8-8z" />
                <circle cx="12" cy="10" r="3" />
              </svg>
              <span>
                <small>{location ? "Finding kitchens near" : "Set your location"}</small>
                <strong>{location ? locationLabel : "Choose area or PIN code"}</strong>
              </span>
              <span className="location-picker-trigger__change">Change</span>
            </button>

            {location && (
              <span className={`location-radius-pill ${hasCoordinates ? "is-accurate" : ""}`}>
                {hasCoordinates ? "Within each shop's service radius" : "Distances need a PIN or GPS location"}
              </span>
            )}

            <div className="locality-select-wrap">
              <label htmlFor="nearby-locality-select" className="sr-only">
                Select your locality
              </label>
              <select
                id="nearby-locality-select"
                value={selectedLocality}
                onChange={(event) => setSelectedLocality(event.target.value)}
                className="locality-select"
              >
                {localities.map((locality) => (
                  <option key={locality} value={locality}>
                    {locality}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        <div className="nearby-filters-row">
          <div className="nearby-search-box">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <circle cx="11" cy="11" r="8" />
              <line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
            <input
              type="search"
              placeholder="Search by kitchen name, locality, or food category…"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              aria-label="Search nearby kitchens"
            />
            {searchQuery && (
              <button
                type="button"
                className="nearby-search-clear"
                onClick={() => setSearchQuery("")}
                aria-label="Clear search"
              >
                ✕
              </button>
            )}
          </div>

          <div className="nearby-category-tabs" role="tablist" aria-label="Kitchen category filters">
            {categoryTabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={categoryFilter === tab.id}
                className={`nearby-tab-btn ${categoryFilter === tab.id ? "is-active" : ""}`}
                onClick={() => setCategoryFilter(tab.id)}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {status === "loading" && (
          <p className="shops-page__status" role="status">
            Loading approved kitchens…
          </p>
        )}

        {status === "error" && (
          <div className="nearby-empty-state">
            <h3>We couldn’t load nearby kitchens</h3>
            <p>Please refresh the page to try again.</p>
          </div>
        )}

        {status === "ready" && filteredShops.length > 0 && (
          <div className="nearby-shops-grid">
            {filteredShops.map((shop) => (
              <ShopCard key={shop.id} shop={shop} />
            ))}
          </div>
        )}

        {status === "ready" && filteredShops.length === 0 && (
          <div className="nearby-empty-state">
            <div className="nearby-empty-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="48" height="48" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M3 9 5 3h14l2 6" />
                <path d="M3 9h18v11H3z" />
                <path d="M9 20v-6h6v6" />
              </svg>
            </div>
            <h3>
              {shops.length === 0
                ? "No approved kitchens are live yet"
                : userCoords && shops.length > 0
                  ? "No kitchens serve your selected location"
                  : `No kitchens found${selectedLocality !== "All Localities" ? ` in ${selectedLocality}` : ""}`}
            </h3>
            <p>
              {shops.length === 0
                ? "Verified HealthyHub shops will appear here as soon as they are approved."
                : userCoords && shops.length > 0
                  ? "Change your location or PIN code to find shops in another area."
                  : "Try another locality or clear your search and category filters."}
            </p>
            {shops.length > 0 && (
              <div className="nearby-empty-suggestions">
                <button
                  type="button"
                  className="btn btn--outline btn--sm"
                  onClick={() => {
                    setSelectedLocality("All Localities");
                    setSearchQuery("");
                    setCategoryFilter("all");
                  }}
                >
                  Clear filters
                </button>
                <button type="button" className="btn btn--primary btn--sm" onClick={() => setPickerOpen(true)}>
                  Change location
                </button>
                <Link to="/shops" className="btn btn--ghost btn--sm">
                  Browse all shops
                </Link>
              </div>
            )}
          </div>
        )}
      </div>
      <LocationPicker open={pickerOpen} onClose={() => setPickerOpen(false)} />
    </section>
  );
}
