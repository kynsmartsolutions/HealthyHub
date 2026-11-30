import type { CSSProperties } from "react";

export interface LatLngLiteral {
  lat: number;
  lng: number;
}

export interface MapAddress {
  formattedAddress: string;
  line1?: string;
  area?: string;
  city?: string;
  district?: string;
  state?: string;
  postalCode?: string;
  country?: string;
  latitude: number;
  longitude: number;
  placeId?: string;
}

export interface AddressSuggestion {
  placeId: string;
  mainText: string;
  secondaryText: string;
  description: string;
}

export interface MapRoute {
  distanceMeters: number;
  durationSeconds: number;
  encodedPolyline: string;
  path: LatLngLiteral[];
  bounds?: { north: number; south: number; east: number; west: number };
}

export type GoogleMapsErrorCode =
  | "missing-key"
  | "load-failed"
  | "auth-failed"
  | "request-failed"
  | "not-configured"
  | "geolocation-unavailable"
  | "permission-denied";

export class GoogleMapsError extends Error {
  code: GoogleMapsErrorCode;
  details?: string;

  constructor(code: GoogleMapsErrorCode, message: string, details?: string) {
    super(message);
    this.name = "GoogleMapsError";
    this.code = code;
    this.details = details;
  }
}

const SCRIPT_ID = "healthyhub-google-maps";
const LOAD_TIMEOUT_MS = 20000;
const REQUEST_TIMEOUT_MS = 15000;

export const DEFAULT_MAP_CENTER: LatLngLiteral = { lat: 12.9716, lng: 77.5946 };

export function getGoogleMapsApiKey(): string {
  const envKey = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined)?.trim();
  return envKey || "";
}

export function isGoogleMapsConfigured(): boolean {
  return getGoogleMapsApiKey().length > 0;
}

let loadPromise: Promise<typeof google> | null = null;
let authFailureMessage: string | null = null;
const authFailureListeners = new Set<(message: string) => void>();

declare global {
  interface Window {
    __healthyhubGoogleMapsInit?: () => void;
    __healthyhubGoogleMapsReady?: boolean;
    gm_authFailure?: () => void;
  }
}

function notifyAuthFailure(message: string) {
  authFailureMessage = message;
  authFailureListeners.forEach((listener) => listener(message));
}

export function onGoogleMapsAuthFailure(listener: (message: string) => void): () => void {
  authFailureListeners.add(listener);
  if (authFailureMessage) listener(authFailureMessage);
  return () => authFailureListeners.delete(listener);
}

export function getGoogleMapsAuthFailure(): string | null {
  return authFailureMessage;
}

export function loadGoogleMaps(): Promise<typeof google> {
  if (typeof window === "undefined") {
    return Promise.reject(new GoogleMapsError("not-configured", "Google Maps can only load in a browser."));
  }
  if (window.google?.maps) return Promise.resolve(window.google);
  if (loadPromise) return loadPromise;

  const apiKey = getGoogleMapsApiKey();
  if (!apiKey) {
    return Promise.reject(
      new GoogleMapsError(
        "missing-key",
        "Google Maps is not configured. Add VITE_GOOGLE_MAPS_API_KEY to your environment.",
      ),
    );
  }

  if (authFailureMessage) {
    return Promise.reject(new GoogleMapsError("auth-failed", authFailureMessage));
  }

  loadPromise = new Promise<typeof google>((resolve, reject) => {
    let settled = false;
    const timer = window.setTimeout(() => {
      if (settled) return;
      settled = true;
      loadPromise = null;
      reject(new GoogleMapsError("load-failed", "Google Maps took too long to load. Check your connection."));
    }, LOAD_TIMEOUT_MS);

    const finish = (error?: GoogleMapsError) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      if (error) {
        loadPromise = null;
        reject(error);
        return;
      }
      window.__healthyhubGoogleMapsReady = true;
      resolve(window.google);
    };

    window.__healthyhubGoogleMapsInit = () => finish();
    window.gm_authFailure = () => {
      const message =
        "Google Maps rejected this API key. Enable billing, the Maps JavaScript API, and check the key's HTTP referrer restrictions.";
      notifyAuthFailure(message);
      finish(new GoogleMapsError("auth-failed", message));
    };

    const existing = document.getElementById(SCRIPT_ID) as HTMLScriptElement | null;
    if (existing) {
      existing.addEventListener("error", () =>
        finish(new GoogleMapsError("load-failed", "Google Maps could not be loaded.")),
      );
      return;
    }

    const script = document.createElement("script");
    script.id = SCRIPT_ID;
    script.async = true;
    script.defer = true;
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(
      apiKey,
    )}&v=weekly&libraries=places,geometry&loading=async&auth_referrer_policy=origin&callback=__healthyhubGoogleMapsInit`;
    script.addEventListener("error", () => {
      finish(new GoogleMapsError("load-failed", "Google Maps could not be loaded. Check your network connection."));
    });
    document.head.appendChild(script);
  });

  return loadPromise;
}

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const response = await fetch(url, { ...init, signal: controller.signal });
    const body = (await response.json().catch(() => null)) as
      | (T & { error?: { message?: string; status?: string }; status?: string; error_message?: string })
      | null;
    if (!response.ok) {
      const message =
        body?.error?.message || body?.error_message || `Google Maps request failed (${response.status}).`;
      throw new GoogleMapsError("request-failed", message, body?.error?.status);
    }
    if (body?.status && body.status !== "OK" && body.status !== "ZERO_RESULTS") {
      throw new GoogleMapsError(
        "request-failed",
        body.error_message || `Google Maps returned ${body.status}.`,
        body.status,
      );
    }
    return body as T;
  } catch (error) {
    if (error instanceof GoogleMapsError) throw error;
    if (error instanceof DOMException && error.name === "AbortError") {
      throw new GoogleMapsError("request-failed", "Google Maps request timed out.");
    }
    throw new GoogleMapsError(
      "request-failed",
      error instanceof Error ? error.message : "Google Maps request failed.",
    );
  } finally {
    window.clearTimeout(timer);
  }
}

function readAddressComponents(
  components: Array<{ longText?: string; shortText?: string; types?: string[] }> | undefined,
): Omit<MapAddress, "formattedAddress" | "latitude" | "longitude" | "placeId"> {
  const find = (...types: string[]) =>
    components?.find((component) => types.some((type) => component.types?.includes(type)));
  const streetNumber = find("street_number")?.longText || "";
  const route = find("route")?.longText || "";
  const sublocality = find("sublocality_level_1", "sublocality")?.longText || "";
  const locality = find("locality", "postal_town")?.longText || "";
  const district = find("administrative_area_level_2")?.longText || "";
  const state = find("administrative_area_level_1")?.longText || "";
  const postalCode = find("postal_code")?.longText || "";
  const country = find("country")?.longText || "";
  return {
    line1: [streetNumber, route].filter(Boolean).join(" ") || undefined,
    area: sublocality || locality || undefined,
    city: locality || sublocality || district || undefined,
    district: district || undefined,
    state: state || undefined,
    postalCode: postalCode || undefined,
    country: country || undefined,
  };
}

interface GeocodeApiResponse {
  status: string;
  error_message?: string;
  results: Array<{
    place_id: string;
    formatted_address: string;
    geometry: { location: { lat: number; lng: number } };
    address_components: Array<{ long_name: string; short_name: string; types: string[] }>;
  }>;
}

function mapGeocodeResult(result: GeocodeApiResponse["results"][number]): MapAddress {
  const components = result.address_components.map((component) => ({
    longText: component.long_name,
    shortText: component.short_name,
    types: component.types,
  }));
  return {
    formattedAddress: result.formatted_address,
    latitude: result.geometry.location.lat,
    longitude: result.geometry.location.lng,
    placeId: result.place_id,
    ...readAddressComponents(components),
  };
}

export async function geocodeAddress(query: string): Promise<MapAddress[]> {
  const clean = query.trim();
  if (clean.length < 3) return [];
  const apiKey = getGoogleMapsApiKey();
  if (!apiKey) {
    throw new GoogleMapsError("missing-key", "Google Maps is not configured for geocoding.");
  }
  const url = new URL("https://maps.googleapis.com/maps/api/geocode/json");
  url.searchParams.set("address", clean);
  url.searchParams.set("key", apiKey);
  url.searchParams.set("language", "en");
  url.searchParams.set("region", "in");
  const body = await requestJson<GeocodeApiResponse>(url.toString());
  return (body.results || []).map(mapGeocodeResult);
}

export async function reverseGeocode(latitude: number, longitude: number): Promise<MapAddress | null> {
  const apiKey = getGoogleMapsApiKey();
  if (!apiKey) {
    throw new GoogleMapsError("missing-key", "Google Maps is not configured for reverse geocoding.");
  }
  const url = new URL("https://maps.googleapis.com/maps/api/geocode/json");
  url.searchParams.set("latlng", `${latitude},${longitude}`);
  url.searchParams.set("key", apiKey);
  url.searchParams.set("language", "en");
  url.searchParams.set("region", "in");
  const body = await requestJson<GeocodeApiResponse>(url.toString());
  const first = body.results?.[0];
  return first ? mapGeocodeResult(first) : null;
}

interface PlacesAutocompleteResponse {
  suggestions?: Array<{
    placePrediction?: {
      placeId: string;
      text?: { text?: string };
      structuredFormat?: {
        mainText?: { text?: string };
        secondaryText?: { text?: string };
      };
    };
  }>;
}

export async function searchAddressSuggestions(
  input: string,
  sessionToken?: string,
): Promise<AddressSuggestion[]> {
  const clean = input.trim();
  if (clean.length < 3) return [];
  const apiKey = getGoogleMapsApiKey();
  if (!apiKey) return [];
  const body = await requestJson<PlacesAutocompleteResponse>(
    "https://places.googleapis.com/v1/places:autocomplete",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Goog-Api-Key": apiKey,
        "X-Goog-FieldMask":
          "suggestions.placePrediction.placeId,suggestions.placePrediction.text.text,suggestions.placePrediction.structuredFormat.mainText.text,suggestions.placePrediction.structuredFormat.secondaryText.text",
      },
      body: JSON.stringify({
        input: clean,
        languageCode: "en",
        regionCode: "IN",
        includedRegionCodes: ["in"],
        sessionToken,
      }),
    },
  );
  return (body.suggestions || [])
    .map((suggestion) => suggestion.placePrediction)
    .filter((prediction): prediction is NonNullable<typeof prediction> => Boolean(prediction?.placeId))
    .map((prediction) => ({
      placeId: prediction.placeId,
      mainText: prediction.structuredFormat?.mainText?.text || prediction.text?.text || "",
      secondaryText: prediction.structuredFormat?.secondaryText?.text || "",
      description: prediction.text?.text || "",
    }));
}

interface PlaceDetailsResponse {
  id?: string;
  formattedAddress?: string;
  location?: { latitude: number; longitude: number };
  addressComponents?: Array<{ longText?: string; shortText?: string; types?: string[] }>;
}

export async function getPlaceDetails(placeId: string, sessionToken?: string): Promise<MapAddress | null> {
  const apiKey = getGoogleMapsApiKey();
  if (!apiKey) {
    throw new GoogleMapsError("missing-key", "Google Maps is not configured for place details.");
  }
  const url = new URL(`https://places.googleapis.com/v1/places/${encodeURIComponent(placeId)}`);
  if (sessionToken) url.searchParams.set("sessionToken", sessionToken);
  url.searchParams.set("languageCode", "en");
  url.searchParams.set("regionCode", "IN");
  const body = await requestJson<PlaceDetailsResponse>(url.toString(), {
    headers: {
      "X-Goog-Api-Key": apiKey,
      "X-Goog-FieldMask": "id,formattedAddress,location,addressComponents",
    },
  });
  if (!body.location) return null;
  return {
    formattedAddress: body.formattedAddress || "",
    latitude: body.location.latitude,
    longitude: body.location.longitude,
    placeId: body.id || placeId,
    ...readAddressComponents(body.addressComponents),
  };
}

interface ComputeRoutesResponse {
  routes?: Array<{
    distanceMeters?: number;
    duration?: string;
    polyline?: { encodedPolyline?: string };
    viewport?: {
      low?: { latitude: number; longitude: number };
      high?: { latitude: number; longitude: number };
    };
  }>;
}

export async function computeRoute(
  origin: LatLngLiteral,
  destination: LatLngLiteral,
  options?: { intermediates?: LatLngLiteral[]; travelMode?: "DRIVE" | "TWO_WHEELER" | "WALK" | "BICYCLE" },
): Promise<MapRoute | null> {
  const apiKey = getGoogleMapsApiKey();
  if (!apiKey) return null;
  const body = await requestJson<ComputeRoutesResponse>(
    "https://routes.googleapis.com/directions/v2:computeRoutes",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Goog-Api-Key": apiKey,
        "X-Goog-FieldMask":
          "routes.distanceMeters,routes.duration,routes.polyline.encodedPolyline,routes.viewport",
      },
      body: JSON.stringify({
        origin: { location: { latLng: { latitude: origin.lat, longitude: origin.lng } } },
        destination: { location: { latLng: { latitude: destination.lat, longitude: destination.lng } } },
        intermediates: (options?.intermediates || []).map((point) => ({
          location: { latLng: { latitude: point.lat, longitude: point.lng } },
        })),
        travelMode: options?.travelMode || "TWO_WHEELER",
        routingPreference: "TRAFFIC_AWARE",
        polylineQuality: "HIGH_QUALITY",
        computeAlternativeRoutes: false,
        languageCode: "en-IN",
        units: "METRIC",
      }),
    },
  );
  const route = body.routes?.[0];
  if (!route) return null;
  const encodedPolyline = route.polyline?.encodedPolyline || "";
  const path = decodePolyline(encodedPolyline);
  const durationSeconds = Number((route.duration || "0s").replace(/s$/, "")) || 0;
  const viewport = route.viewport;
  return {
    distanceMeters: route.distanceMeters || 0,
    durationSeconds,
    encodedPolyline,
    path,
    bounds:
      viewport?.low && viewport.high
        ? {
            north: viewport.high.latitude,
            south: viewport.low.latitude,
            east: viewport.high.longitude,
            west: viewport.low.longitude,
          }
        : undefined,
  };
}

export function decodePolyline(encoded: string): LatLngLiteral[] {
  if (!encoded) return [];
  const points: LatLngLiteral[] = [];
  let index = 0;
  let lat = 0;
  let lng = 0;
  while (index < encoded.length) {
    let result = 0;
    let shift = 0;
    let byte: number;
    do {
      byte = encoded.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20);
    lat += result & 1 ? ~(result >> 1) : result >> 1;

    result = 0;
    shift = 0;
    do {
      byte = encoded.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20);
    lng += result & 1 ? ~(result >> 1) : result >> 1;

    points.push({ lat: lat / 1e5, lng: lng / 1e5 });
  }
  return points;
}

export function getCurrentPosition(): Promise<LatLngLiteral> {
  return new Promise((resolve, reject) => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      reject(new GoogleMapsError("geolocation-unavailable", "Location is not supported on this device."));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (position) =>
        resolve({
          lat: position.coords.latitude,
          lng: position.coords.longitude,
        }),
      (error) => {
        const message =
          error.code === error.PERMISSION_DENIED
            ? "Location permission was denied. Enable it in your browser settings or enter an address."
            : error.message || "Unable to read your current location.";
        reject(
          new GoogleMapsError(error.code === error.PERMISSION_DENIED ? "permission-denied" : "request-failed", message),
        );
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 30000 },
    );
  });
}

export function watchCurrentPosition(
  onPosition: (point: LatLngLiteral) => void,
  onError: (error: GoogleMapsError) => void,
): () => void {
  if (typeof navigator === "undefined" || !navigator.geolocation) {
    onError(new GoogleMapsError("geolocation-unavailable", "Location is not supported on this device."));
    return () => undefined;
  }
  const watchId = navigator.geolocation.watchPosition(
    (position) => onPosition({ lat: position.coords.latitude, lng: position.coords.longitude }),
    (error) => {
      const message =
        error.code === error.PERMISSION_DENIED
          ? "Location permission was denied."
          : error.message || "Unable to read your current location.";
      onError(
        new GoogleMapsError(error.code === error.PERMISSION_DENIED ? "permission-denied" : "request-failed", message),
      );
    },
    { enableHighAccuracy: true, timeout: 15000, maximumAge: 10000 },
  );
  return () => navigator.geolocation.clearWatch(watchId);
}

export function haversineKm(a: LatLngLiteral, b: LatLngLiteral): number {
  const radius = 6371;
  const toRadians = (value: number) => (value * Math.PI) / 180;
  const dLat = toRadians(b.lat - a.lat);
  const dLng = toRadians(b.lng - a.lng);
  const lat1 = toRadians(a.lat);
  const lat2 = toRadians(b.lat);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * radius * Math.asin(Math.sqrt(h));
}

export function formatDistance(meters: number): string {
  if (!Number.isFinite(meters) || meters <= 0) return "—";
  if (meters < 1000) return `${Math.round(meters)} m`;
  return `${(meters / 1000).toFixed(1)} km`;
}

export function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return "—";
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const remainder = minutes % 60;
  return remainder ? `${hours} hr ${remainder} min` : `${hours} hr`;
}

export function directionsUrl(
  origin: LatLngLiteral | null,
  destination: LatLngLiteral | null,
  options?: { destinationAddress?: string; travelMode?: "driving" | "walking" | "bicycling" | "transit" },
): string {
  const params = new URLSearchParams({ api: "1" });
  if (origin) params.set("origin", `${origin.lat},${origin.lng}`);
  if (destination) params.set("destination", `${destination.lat},${destination.lng}`);
  else if (options?.destinationAddress) params.set("destination", options.destinationAddress);
  if (options?.travelMode) params.set("travelmode", options.travelMode);
  return `https://www.google.com/maps/dir/?${params.toString()}`;
}

export function mapsSearchUrl(point: LatLngLiteral | null, address?: string): string {
  const params = new URLSearchParams({ api: "1" });
  if (point) params.set("query", `${point.lat},${point.lng}`);
  else if (address) params.set("query", address);
  return `https://www.google.com/maps/search/?${params.toString()}`;
}

export function markerLabelStyle(color: string): CSSProperties {
  return {
    color,
    fontWeight: 800,
    fontSize: "11px",
  };
}
