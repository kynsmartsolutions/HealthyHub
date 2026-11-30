import { supabase } from "./supabase";

export type LocationSource = "gps" | "pincode" | "manual" | "saved";

export interface CustomerLocation {
  id?: string;
  label: string;
  country: string;
  state?: string;
  district?: string;
  city?: string;
  area?: string;
  pincode?: string;
  latitude?: number;
  longitude?: number;
  source: LocationSource;
}

export interface PincodeLookupResult extends CustomerLocation {
  displayName?: string;
  postOffices: Array<{
    name: string;
    branchType: string;
    deliveryStatus: string;
    district: string;
    state: string;
    block: string;
  }>;
}

export interface CountryOption {
  name: string;
  iso2: string;
}

const STORAGE_KEY = "healthyhub:location:v1";
const CACHE_PREFIX = "healthyhub:location-cache:v1:";
const CACHE_TTL = 30 * 24 * 60 * 60 * 1000;
const INDIA_DISTRICTS_URL =
  "https://raw.githubusercontent.com/sab99r/Indian-States-And-Districts/master/states-and-districts.json";

function hasWindow(): boolean {
  return typeof window !== "undefined" && typeof window.localStorage !== "undefined";
}

function readCache<T>(key: string): T | null {
  if (!hasWindow()) return null;
  try {
    const raw = window.localStorage.getItem(`${CACHE_PREFIX}${key}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { expiresAt: number; value: T };
    if (!parsed || parsed.expiresAt < Date.now()) {
      window.localStorage.removeItem(`${CACHE_PREFIX}${key}`);
      return null;
    }
    return parsed.value;
  } catch {
    return null;
  }
}

function writeCache<T>(key: string, value: T): void {
  if (!hasWindow()) return;
  try {
    window.localStorage.setItem(
      `${CACHE_PREFIX}${key}`,
      JSON.stringify({ expiresAt: Date.now() + CACHE_TTL, value }),
    );
  } catch {
    // Cache is best effort; location lookups still work without it.
  }
}

async function postJson<T>(url: string, body: unknown): Promise<T> {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw new Error("Location data service is unavailable");
  return (await response.json()) as T;
}

export function formatLocationLabel(
  location:
    | (Partial<Omit<CustomerLocation, "latitude" | "longitude">> & {
        latitude?: number | null;
        longitude?: number | null;
      })
    | null
    | undefined,
): string {
  if (!location) return "";
  const parts = [location.area, location.city, location.district, location.state, location.pincode]
    .map((part) => (part || "").trim())
    .filter(Boolean);
  const unique = parts.filter((part, index) => parts.findIndex((item) => item.toLowerCase() === part.toLowerCase()) === index);
  return unique.join(", ") || location.country || "Selected location";
}

export function readStoredLocation(): CustomerLocation | null {
  if (!hasWindow()) return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CustomerLocation;
    if (!parsed || !parsed.country) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function writeStoredLocation(location: CustomerLocation | null): void {
  if (!hasWindow()) return;
  try {
    if (!location) window.localStorage.removeItem(STORAGE_KEY);
    else window.localStorage.setItem(STORAGE_KEY, JSON.stringify(location));
  } catch {
    // Ignore storage quota/private-mode failures.
  }
}

export async function loadCountries(): Promise<CountryOption[]> {
  const cached = readCache<CountryOption[]>("countries");
  if (cached) return cached;
  const response = await fetch("https://countriesnow.space/api/v0.1/countries/iso", {
    headers: { Accept: "application/json" },
  });
  if (!response.ok) throw new Error("Could not load countries");
  const body = (await response.json()) as { data?: Array<{ name?: string; Iso2?: string }> };
  const rows = Array.isArray(body.data) ? body.data : [];
  const countries = rows
    .map((row) => ({ name: (row.name || "").trim(), iso2: (row.Iso2 || "").trim() }))
    .filter((row) => row.name)
    .sort((a, b) => (a.name === "India" ? -1 : b.name === "India" ? 1 : a.name.localeCompare(b.name)));
  writeCache("countries", countries);
  return countries;
}

export async function loadStates(country: string): Promise<string[]> {
  if (!country.trim()) return [];
  const key = `states:${country.trim().toLowerCase()}`;
  const cached = readCache<string[]>(key);
  if (cached) return cached;
  const body = await postJson<{ data?: { states?: Array<{ name?: string }> } }>(
    "https://countriesnow.space/api/v0.1/countries/states",
    { country },
  );
  const states = (body.data?.states || [])
    .map((row) => (row.name || "").trim())
    .filter(Boolean)
    .sort((a, b) => a.localeCompare(b));
  writeCache(key, states);
  return states;
}

let indiaDistrictsPromise: Promise<Array<{ state: string; districts: string[] }>> | null = null;

async function loadIndiaDistricts(): Promise<Array<{ state: string; districts: string[] }>> {
  if (!indiaDistrictsPromise) {
    indiaDistrictsPromise = (async () => {
      const cached = readCache<Array<{ state: string; districts: string[] }>>("india-districts");
      if (cached) return cached;
      const response = await fetch(INDIA_DISTRICTS_URL, { headers: { Accept: "application/json" } });
      if (!response.ok) throw new Error("Could not load district data");
      const body = (await response.json()) as {
        states?: Array<{ state?: string; districts?: string[] }>;
      };
      const rows = (body.states || [])
        .map((row) => ({
          state: (row.state || "").trim(),
          districts: (row.districts || []).map((district) => district.trim()).filter(Boolean).sort(),
        }))
        .filter((row) => row.state);
      writeCache("india-districts", rows);
      return rows;
    })().catch((error) => {
      indiaDistrictsPromise = null;
      throw error;
    });
  }
  return indiaDistrictsPromise;
}

export async function loadDistricts(country: string, state: string): Promise<string[]> {
  if (!country.trim() || !state.trim()) return [];
  if (country.trim().toLowerCase() !== "india") return [];
  const rows = await loadIndiaDistricts();
  return rows.find((row) => row.state.toLowerCase() === state.trim().toLowerCase())?.districts || [];
}

export async function loadCities(country: string, state: string): Promise<string[]> {
  if (!country.trim() || !state.trim()) return [];
  const key = `cities:${country.trim().toLowerCase()}:${state.trim().toLowerCase()}`;
  const cached = readCache<string[]>(key);
  if (cached) return cached;
  const body = await postJson<{ data?: string[] }>(
    "https://countriesnow.space/api/v0.1/countries/state/cities",
    { country, state },
  );
  const cities = (body.data || [])
    .map((city) => city.trim())
    .filter(Boolean)
    .sort((a, b) => a.localeCompare(b));
  writeCache(key, cities);
  return cities;
}

interface LocationApiResponse {
  country?: string;
  state?: string;
  district?: string;
  city?: string;
  area?: string;
  pincode?: string;
  latitude?: number | null;
  longitude?: number | null;
  displayName?: string;
  postOffices?: PincodeLookupResult["postOffices"];
  error?: string;
}

async function invokeLocation<T extends LocationApiResponse>(body: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke("location-lookup", { body });
  if (error) throw new Error(error.message || "Location lookup failed");
  const result = data as T;
  if (!result || result.error) throw new Error(result?.error || "Location lookup failed");
  return result;
}

export async function lookupPincode(pincode: string): Promise<PincodeLookupResult> {
  const clean = pincode.replace(/\D/g, "").slice(0, 6);
  if (clean.length !== 6) throw new Error("Enter a valid 6-digit PIN code");
  const result = await invokeLocation<LocationApiResponse>({ action: "pincode", pincode: clean });
  const location: PincodeLookupResult = {
    label: formatLocationLabel({
      country: result.country || "India",
      state: result.state,
      district: result.district,
      city: result.city,
      area: result.area,
      pincode: result.pincode || clean,
    }),
    country: result.country || "India",
    state: result.state,
    district: result.district,
    city: result.city,
    area: result.area,
    pincode: result.pincode || clean,
    latitude: result.latitude ?? undefined,
    longitude: result.longitude ?? undefined,
    source: "pincode",
    displayName: result.displayName,
    postOffices: result.postOffices || [],
  };
  return location;
}

export async function geocodeAddress(query: string): Promise<CustomerLocation> {
  if (query.trim().length < 4) throw new Error("Enter a more complete address");
  const result = await invokeLocation<LocationApiResponse>({ action: "geocode", query: query.trim() });
  return {
    label: formatLocationLabel(result),
    country: result.country || "India",
    state: result.state,
    district: result.district,
    city: result.city,
    area: result.area,
    pincode: result.pincode,
    latitude: result.latitude ?? undefined,
    longitude: result.longitude ?? undefined,
    source: "manual",
  };
}

export function getBrowserCoordinates(): Promise<{ latitude: number; longitude: number }> {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error("Location is not supported by this browser"));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (position) =>
        resolve({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        }),
      (error) => {
        const message =
          error.code === error.PERMISSION_DENIED
            ? "Location permission was denied. Enter your PIN code instead."
            : "We could not detect your location. Enter your PIN code instead.";
        reject(new Error(message));
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 5 * 60 * 1000 },
    );
  });
}

export async function reverseGeocode(latitude: number, longitude: number): Promise<CustomerLocation> {
  const result = await invokeLocation<LocationApiResponse>({
    action: "reverse",
    latitude,
    longitude,
  });
  return {
    label: formatLocationLabel(result),
    country: result.country || "India",
    state: result.state,
    district: result.district,
    city: result.city,
    area: result.area,
    pincode: result.pincode,
    latitude,
    longitude,
    source: "gps",
  };
}

export async function detectBrowserLocation(): Promise<CustomerLocation> {
  const coords = await getBrowserCoordinates();
  try {
    return await reverseGeocode(coords.latitude, coords.longitude);
  } catch {
    return {
      label: "Current location",
      country: "India",
      latitude: coords.latitude,
      longitude: coords.longitude,
      source: "gps",
    };
  }
}

interface SavedLocationRow {
  id: string;
  label: string;
  country: string;
  state: string | null;
  district: string | null;
  city: string | null;
  area: string | null;
  pincode: string | null;
  latitude: number | string | null;
  longitude: number | string | null;
  is_default: boolean;
}

function mapSavedLocation(row: SavedLocationRow): CustomerLocation {
  return {
    id: row.id,
    label: row.label || "Saved location",
    country: row.country || "India",
    state: row.state || undefined,
    district: row.district || undefined,
    city: row.city || undefined,
    area: row.area || undefined,
    pincode: row.pincode || undefined,
    latitude: row.latitude == null ? undefined : Number(row.latitude),
    longitude: row.longitude == null ? undefined : Number(row.longitude),
    source: "saved",
  };
}

export async function loadSavedLocations(userId: string): Promise<CustomerLocation[]> {
  const { data, error } = await supabase
    .from("customer_locations")
    .select("*")
    .eq("user_id", userId)
    .order("is_default", { ascending: false })
    .order("created_at", { ascending: false });
  if (error || !data) return [];
  return (data as SavedLocationRow[]).map(mapSavedLocation);
}

export async function saveSavedLocation(
  userId: string,
  location: CustomerLocation,
  makeDefault = false,
): Promise<CustomerLocation> {
  if (makeDefault) {
    await supabase.from("customer_locations").update({ is_default: false }).eq("user_id", userId);
  }
  const { data, error } = await supabase
    .from("customer_locations")
    .insert({
      user_id: userId,
      label: location.label || formatLocationLabel(location),
      country: location.country || "India",
      state: location.state || null,
      district: location.district || null,
      city: location.city || null,
      area: location.area || null,
      pincode: location.pincode || null,
      latitude: location.latitude ?? null,
      longitude: location.longitude ?? null,
      is_default: makeDefault,
    })
    .select("*")
    .single();
  if (error || !data) throw new Error(error?.message || "Could not save this location");
  return mapSavedLocation(data as SavedLocationRow);
}

export async function deleteSavedLocation(userId: string, locationId: string): Promise<void> {
  const { error } = await supabase
    .from("customer_locations")
    .delete()
    .eq("user_id", userId)
    .eq("id", locationId);
  if (error) throw new Error(error.message);
}
