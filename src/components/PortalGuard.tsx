import { useEffect, useState, type ReactNode } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { portalSupabase } from "../lib/supabase";
import {
  canAccessPortal,
  getPortalUser,
  portalClientKind,
  portalLoginPath,
  type PortalKind,
} from "../lib/portalAuth";

interface Props {
  kind: PortalKind;
  children: ReactNode;
}

export function PortalGuard({ kind, children }: Props) {
  const location = useLocation();
  const [status, setStatus] = useState<"checking" | "allowed" | "denied">("checking");

  useEffect(() => {
    let alive = true;
    const check = async () => {
      const user = await getPortalUser(kind);
      const allowed = user ? await canAccessPortal(user, kind) : false;
      if (alive) setStatus(allowed ? "allowed" : "denied");
    };

    void check();
    const { data } = portalSupabase(portalClientKind(kind)).auth.onAuthStateChange(() => {
      void check();
    });

    return () => {
      alive = false;
      data.subscription?.unsubscribe();
    };
  }, [kind]);

  if (status === "checking") {
    return <div className="portal-login__boot">Checking your session…</div>;
  }

  if (status === "denied") {
    return (
      <Navigate
        to={portalLoginPath(kind)}
        replace
        state={{ from: `${location.pathname}${location.search}` }}
      />
    );
  }

  return <>{children}</>;
}
