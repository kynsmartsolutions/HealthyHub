import React, { createContext, useCallback, useContext, useMemo, useState } from "react";
import {
  detectBrowserLocation,
  formatLocationLabel,
  geocodeAddress,
  lookupPincode,
  readStoredLocation,
  writeStoredLocation,
  type CustomerLocation,
} from "../lib/location";

interface LocationContextValue {
  location: CustomerLocation | null;
  busy: boolean;
  error: string | null;
  setLocation: (location: CustomerLocation) => void;
  detectLocation: () => Promise<CustomerLocation>;
  resolvePincode: (pincode: string) => Promise<CustomerLocation>;
  resolveAddress: (query: string) => Promise<CustomerLocation>;
  clearLocation: () => void;
}

const LocationContext = createContext<LocationContextValue | undefined>(undefined);

export function LocationProvider({ children }: { children: React.ReactNode }) {
  const [location, setLocationState] = useState<CustomerLocation | null>(() => readStoredLocation());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const setLocation = useCallback((next: CustomerLocation) => {
    const normalized = {
      ...next,
      label: next.label?.trim() || formatLocationLabel(next),
    };
    setLocationState(normalized);
    writeStoredLocation(normalized);
    setError(null);
  }, []);

  const runLookup = useCallback(
    async (task: () => Promise<CustomerLocation>) => {
      setBusy(true);
      setError(null);
      try {
        const next = await task();
        setLocation(next);
        return next;
      } catch (lookupError) {
        const message = lookupError instanceof Error ? lookupError.message : "Location lookup failed";
        setError(message);
        throw lookupError;
      } finally {
        setBusy(false);
      }
    },
    [setLocation],
  );

  const detectLocation = useCallback(
    () => runLookup(detectBrowserLocation),
    [runLookup],
  );

  const resolvePincode = useCallback(
    (pincode: string) => runLookup(() => lookupPincode(pincode)),
    [runLookup],
  );

  const resolveAddress = useCallback(
    (query: string) => runLookup(() => geocodeAddress(query)),
    [runLookup],
  );

  const clearLocation = useCallback(() => {
    setLocationState(null);
    writeStoredLocation(null);
    setError(null);
  }, []);

  const value = useMemo<LocationContextValue>(
    () => ({
      location,
      busy,
      error,
      setLocation,
      detectLocation,
      resolvePincode,
      resolveAddress,
      clearLocation,
    }),
    [
      location,
      busy,
      error,
      setLocation,
      detectLocation,
      resolvePincode,
      resolveAddress,
      clearLocation,
    ],
  );

  return <LocationContext.Provider value={value}>{children}</LocationContext.Provider>;
}

export function useLocation() {
  const context = useContext(LocationContext);
  if (!context) throw new Error("useLocation must be used within LocationProvider");
  return context;
}
