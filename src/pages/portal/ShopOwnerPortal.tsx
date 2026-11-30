import { useEffect, useState } from "react";
import { shopSupabase as supabase } from "../../lib/supabase";
import { useShopOwnerData } from "../../hooks/useShopOwnerData";
import { ShopOnboarding } from "./shop/Onboarding";
import { ShopOwner15App } from "./shop/ShopOwner15App";
import { Icon } from "./shop/ui";

export function ShopOwnerPortal() {
  const [ownerId, setOwnerId] = useState<string | null | undefined>(undefined);

  useEffect(() => {
    let alive = true;
    supabase.auth.getUser().then(({ data }) => {
      if (alive) setOwnerId(data.user?.id || null);
    });
    return () => {
      alive = false;
    };
  }, []);

  const data = useShopOwnerData(ownerId || undefined);

  if (ownerId === undefined || data.loading) {
    return (
      <div className="so-splash">
        <div className="so-splash__card">
          <span className="so-splash__loader">
            <span />
          </span>
          <h1>Warming up your kitchen</h1>
          <p>Loading live orders, menu and earnings…</p>
          <div className="so-splash__steps">
            <span>
              <Icon name="check" size={13} /> Shop data
            </span>
            <span>
              <Icon name="check" size={13} /> Realtime channel
            </span>
          </div>
        </div>
      </div>
    );
  }

  if (!data.shop) {
    return <ShopOnboarding ownerId={ownerId || "local-shop-owner"} data={data} />;
  }

  return <ShopOwner15App data={data} />;
}
