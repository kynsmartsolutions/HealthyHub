import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  calculateMetrics,
  type ComputedMetrics,
  type HealthProfile,
} from "../lib/nutrition";

const STORAGE_KEY = "healthyhub_health_profile";

interface HealthProfileContextValue {
  profile: HealthProfile | null;
  isConfigured: boolean;
  metrics: ComputedMetrics | null;
  isOpen: boolean;
  openProfileModal: () => void;
  closeProfileModal: () => void;
  saveProfile: (profile: HealthProfile) => void;
  clearProfile: () => void;
}

const defaultProfile: HealthProfile = {
  age: 26,
  gender: "prefer-not-to-say",
  height: 172,
  weight: 68,
  targetWeight: 65,
  activityLevel: "moderate",
  dietaryPreference: "all",
  allergens: [],
  preferredIngredients: [],
  dislikedIngredients: [],
  goal: "healthy-eating",
};

const HealthProfileContext = createContext<HealthProfileContextValue | null>(null);

export function HealthProfileProvider({ children }: { children: ReactNode }) {
  const [profile, setProfile] = useState<HealthProfile | null>(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        return JSON.parse(stored) as HealthProfile;
      }
    } catch {
      // ignore
    }
    return null;
  });

  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    try {
      if (profile) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
      } else {
        localStorage.removeItem(STORAGE_KEY);
      }
    } catch {
      // ignore
    }
  }, [profile]);

  const saveProfile = useCallback((newProfile: HealthProfile) => {
    setProfile(newProfile);
    setIsOpen(false);
  }, []);

  const clearProfile = useCallback(() => {
    setProfile(null);
  }, []);

  const openProfileModal = useCallback(() => setIsOpen(true), []);
  const closeProfileModal = useCallback(() => setIsOpen(false), []);

  const metrics = useMemo(() => {
    if (!profile) return null;
    return calculateMetrics(profile);
  }, [profile]);

  const value = useMemo<HealthProfileContextValue>(
    () => ({
      profile,
      isConfigured: Boolean(profile),
      metrics,
      isOpen,
      openProfileModal,
      closeProfileModal,
      saveProfile,
      clearProfile,
    }),
    [profile, metrics, isOpen, openProfileModal, closeProfileModal, saveProfile, clearProfile],
  );

  return (
    <HealthProfileContext.Provider value={value}>
      {children}
    </HealthProfileContext.Provider>
  );
}

export function useHealthProfile(): HealthProfileContextValue {
  const ctx = useContext(HealthProfileContext);
  if (!ctx) {
    throw new Error("useHealthProfile must be used inside <HealthProfileProvider>");
  }
  return ctx;
}

export { defaultProfile };

