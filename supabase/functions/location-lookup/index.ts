const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const USER_AGENT = "HealthyHub/1.0 (location lookup; support@healthyhub.in)";
const rateLimits = new Map<string, { count: number; resetAt: number }>();

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      "Content-Type": "application/json",
      "Cache-Control": "public, max-age=300",
    },
  });
}

function clean(value: unknown, max = 160): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function isRateLimited(key: string): boolean {
  const now = Date.now();
  const current = rateLimits.get(key);
  if (!current || current.resetAt <= now) {
    rateLimits.set(key, { count: 1, resetAt: now + 60_000 });
    return false;
  }
  if (current.count >= 30) return true;
  current.count += 1;
  return false;
}

function pickAddress(parts: Record<string, unknown> | undefined) {
  if (!parts) return {};
  return {
    country: clean(parts.country),
    state: clean(parts.state || parts.region),
    district: clean(parts.state_district || parts.county || parts.city_district),
    city: clean(parts.city || parts.town || parts.village || parts.municipality || parts.hamlet),
    area: clean(parts.suburb || parts.neighbourhood || parts.quarter || parts.city_district),
    pincode: clean(parts.postcode, 12),
  };
}

function photonFeature(feature: Record<string, unknown> | undefined) {
  if (!feature) return null;
  const geometry = feature.geometry as Record<string, unknown> | undefined;
  const properties = (feature.properties || {}) as Record<string, unknown>;
  const coordinates = Array.isArray(geometry?.coordinates) ? geometry?.coordinates as number[] : [];
  const lon = Number(coordinates[0]);
  const lat = Number(coordinates[1]);
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  const name = clean(properties.name);
  return {
    latitude: lat,
    longitude: lon,
    displayName: [name, clean(properties.city || properties.locality), clean(properties.county), clean(properties.state), clean(properties.postcode), clean(properties.country)]
      .filter(Boolean)
      .join(", "),
    country: clean(properties.country),
    state: clean(properties.state),
    district: clean(properties.county || properties.district),
    city: clean(properties.city || properties.locality || name),
    area: clean(properties.district || properties.locality || name),
    pincode: clean(properties.postcode, 12),
  };
}

async function photonSearch(query: string, latitude?: number, longitude?: number) {
  const url = latitude != null && longitude != null
    ? new URL("https://photon.komoot.io/reverse")
    : new URL("https://photon.komoot.io/api/");
  if (latitude != null && longitude != null) {
    url.searchParams.set("lat", String(latitude));
    url.searchParams.set("lon", String(longitude));
  } else {
    url.searchParams.set("q", query);
  }
  url.searchParams.set("limit", "1");
  const response = await fetch(url.toString(), {
    headers: { "User-Agent": USER_AGENT, Accept: "application/json" },
  });
  if (!response.ok) throw new Error("Location service is unavailable");
  const body = (await response.json()) as Record<string, unknown>;
  const features = Array.isArray(body.features) ? body.features as Array<Record<string, unknown>> : [];
  return photonFeature(features[0]);
}

async function geocodePostalCode(pincode: string) {
  try {
    const geo = await photonSearch(`${pincode} India`);
    if (!geo) return null;
    return {
      latitude: geo.latitude,
      longitude: geo.longitude,
      displayName: geo.displayName,
      address: {
        country: geo.country,
        state: geo.state,
        district: geo.district,
        city: geo.city,
        area: geo.area,
        pincode: geo.pincode || pincode,
      },
    };
  } catch {
    return null;
  }
}

async function lookupPincode(pincode: string) {
  const response = await fetch(`https://api.postalpincode.in/pincode/${pincode}`, {
    headers: { Accept: "application/json" },
  });
  if (!response.ok) throw new Error("PIN code service is unavailable");
  const rows = (await response.json()) as Array<Record<string, unknown>>;
  const first = rows[0];
  if (!first || clean(first.Status).toLowerCase() !== "success") {
    throw new Error("No location found for this PIN code");
  }
  const offices = Array.isArray(first.PostOffice)
    ? (first.PostOffice as Array<Record<string, unknown>>)
    : [];
  if (offices.length === 0) throw new Error("No post office found for this PIN code");

  const preferred =
    offices.find((office) => clean(office.DeliveryStatus).toLowerCase() === "delivery") || offices[0];
  const geo = await geocodePostalCode(pincode).catch(() => null);
  const state = clean(preferred.State) || geo?.address.state || "";
  const district = clean(preferred.District) || geo?.address.district || "";
  const city = clean(preferred.Block) || clean(preferred.Name) || geo?.address.city || "";
  const area = clean(preferred.Name) || geo?.address.area || city;

  return {
    country: "India",
    state,
    district,
    city,
    area,
    pincode,
    latitude: geo?.latitude ?? null,
    longitude: geo?.longitude ?? null,
    displayName: geo?.displayName || [area, district, state, pincode].filter(Boolean).join(", "),
    postOffices: offices.map((office) => ({
      name: clean(office.Name),
      branchType: clean(office.BranchType),
      deliveryStatus: clean(office.DeliveryStatus),
      district: clean(office.District),
      state: clean(office.State),
      block: clean(office.Block),
    })),
  };
}

async function geocode(query: string) {
  const geo = await photonSearch(query);
  if (!geo) throw new Error("No coordinates found for this address");
  return geo;
}

async function reverse(lat: number, lng: number) {
  const geo = await photonSearch("", lat, lng);
  if (!geo) throw new Error("Could not resolve this location");
  return { ...geo, latitude: lat, longitude: lng };
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return jsonResponse({ error: "Method not allowed" }, 405);

  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    "unknown";
  if (isRateLimited(ip)) return jsonResponse({ error: "Too many location requests. Try again shortly." }, 429);

  try {
    const body = (await request.json()) as Record<string, unknown>;
    const action = clean(body.action, 20);

    if (action === "pincode") {
      const pincode = clean(body.pincode, 6);
      if (!/^\d{6}$/.test(pincode)) return jsonResponse({ error: "Enter a valid 6-digit PIN code" }, 400);
      return jsonResponse(await lookupPincode(pincode));
    }

    if (action === "geocode") {
      const query = clean(body.query, 300);
      if (query.length < 4) return jsonResponse({ error: "Enter a more complete address" }, 400);
      return jsonResponse(await geocode(query));
    }

    if (action === "reverse") {
      const lat = Number(body.latitude);
      const lng = Number(body.longitude);
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
        return jsonResponse({ error: "Valid coordinates are required" }, 400);
      }
      return jsonResponse(await reverse(lat, lng));
    }

    return jsonResponse({ error: "Unknown location action" }, 400);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Location lookup failed";
    return jsonResponse({ error: message }, 502);
  }
});
