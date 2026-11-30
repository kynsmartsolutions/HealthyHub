import { useEffect, useRef, useState } from "react";
import { AddressAutocomplete } from "./AddressAutocomplete";
import { GoogleMap } from "./GoogleMap";
import {
  DEFAULT_MAP_CENTER,
  GoogleMapsError,
  getCurrentPosition,
  reverseGeocode,
  type LatLngLiteral,
  type MapAddress,
} from "../../lib/googleMaps";

export interface MapLocationPickerProps {
  value: LatLngLiteral | null;
  address?: string;
  onChange: (point: LatLngLiteral, address?: MapAddress) => void;
  height?: number;
  searchLabel?: string;
  helperText?: string;
  disabled?: boolean;
  showCurrentLocation?: boolean;
  markerColor?: string;
}

export function MapLocationPicker({
  value,
  address,
  onChange,
  height = 260,
  searchLabel = "Search address",
  helperText = "Search for an address or tap the map to place the pin exactly.",
  disabled,
  showCurrentLocation = true,
  markerColor = "#047857",
}: MapLocationPickerProps) {
  const [query, setQuery] = useState(address || "");
  const [point, setPoint] = useState<LatLngLiteral | null>(value);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const lastExternalAddress = useRef(address || "");

  useEffect(() => {
    setPoint(value);
  }, [value?.lat, value?.lng]);

  useEffect(() => {
    if (!address) return;
    if (address === lastExternalAddress.current) return;
    lastExternalAddress.current = address;
    setQuery(address);
  }, [address]);

  const resolvePoint = async (nextPoint: LatLngLiteral) => {
    setPoint(nextPoint);
    onChange(nextPoint);
    setBusy(true);
    setError(null);
    try {
      const resolved = await reverseGeocode(nextPoint.lat, nextPoint.lng);
      if (resolved) {
        lastExternalAddress.current = resolved.formattedAddress;
        setQuery(resolved.formattedAddress);
        onChange(nextPoint, resolved);
      }
    } catch (lookupError) {
      const message =
        lookupError instanceof GoogleMapsError ? lookupError.message : "Could not resolve this location.";
      setError(message);
    } finally {
      setBusy(false);
    }
  };

  const useCurrentLocation = async () => {
    setBusy(true);
    setError(null);
    try {
      const current = await getCurrentPosition();
      await resolvePoint(current);
    } catch (locationError) {
      const message =
        locationError instanceof GoogleMapsError ? locationError.message : "Could not read your location.";
      setError(message);
      setBusy(false);
    }
  };

  return (
    <div style={{ display: "grid", gap: "0.6rem" }}>
      <AddressAutocomplete
        label={searchLabel}
        value={query}
        disabled={disabled}
        onChange={(next) => setQuery(next)}
        onSelect={(selected) => {
          setPoint({ lat: selected.latitude, lng: selected.longitude });
          setQuery(selected.formattedAddress);
          lastExternalAddress.current = selected.formattedAddress;
          onChange({ lat: selected.latitude, lng: selected.longitude }, selected);
        }}
        onError={setError}
      />

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.5rem", flexWrap: "wrap" }}>
        <small style={{ color: "#64748b", fontSize: "0.75rem" }}>{helperText}</small>
        {showCurrentLocation && (
          <button
            type="button"
            onClick={() => void useCurrentLocation()}
            disabled={disabled || busy}
            style={{
              border: "1px solid #a7f3d0",
              background: "#ecfdf5",
              color: "#047857",
              borderRadius: 999,
              padding: "0.35rem 0.7rem",
              fontSize: "0.75rem",
              fontWeight: 700,
              cursor: disabled || busy ? "not-allowed" : "pointer",
            }}
          >
            {busy ? "Locating…" : "Use my current location"}
          </button>
        )}
      </div>

      <GoogleMap
        center={point || DEFAULT_MAP_CENTER}
        zoom={point ? 16 : 12}
        height={height}
        markers={
          point
            ? [
                {
                  id: "selected-location",
                  position: point,
                  title: query || "Selected location",
                  color: markerColor,
                  draggable: !disabled,
                },
              ]
            : []
        }
        onMapClick={(nextPoint) => {
          if (!disabled) void resolvePoint(nextPoint);
        }}
        onMarkerDragEnd={(_, nextPoint) => {
          if (!disabled) void resolvePoint(nextPoint);
        }}
        emptyMessage="Tap the map or search for an address to set the pin."
      />

      {error && (
        <p role="alert" style={{ margin: 0, color: "#b45309", fontSize: "0.75rem" }}>
          {error}
        </p>
      )}
    </div>
  );
}
