import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Dispatch, SetStateAction } from "react";
import { shopSupabase as supabase } from "../lib/supabase";
import {
  mapCustomerSubscription,
  mapInventoryItem,
  mapNotification,
  mapOrder,
  mapPayout,
  mapPayoutAccount,
  mapProduct,
  mapProductCategory,
  mapReview,
  mapShop,
  mapShopDocument,
  mapShopOffer,
  mapSubscriptionDelivery,
  mapSubscriptionPayment,
  mapSubscriptionPlan,
} from "../lib/shopowner";
import type {
  PortalCustomerSubscription,
  PortalInventoryItem,
  PortalNotification,
  PortalOrder,
  PortalPayout,
  PortalProduct,
  PortalProductCategory,
  PortalReview,
  PortalShop,
  PortalShopDocument,
  PortalShopOffer,
  PortalShopPayoutAccount,
  PortalSubscriptionDelivery,
  PortalSubscriptionPayment,
  PortalSubscriptionPlan,
} from "../types/portal";

export interface ShopOwnerData {
  loading: boolean;
  refreshing: boolean;
  error: string | null;
  shop: PortalShop | null;
  products: PortalProduct[];
  orders: PortalOrder[];
  notifications: PortalNotification[];
  payouts: PortalPayout[];
  documents: PortalShopDocument[];
  reviews: PortalReview[];
  inventory: PortalInventoryItem[];
  categories: PortalProductCategory[];
  subscriptionPlans: PortalSubscriptionPlan[];
  subscriptions: PortalCustomerSubscription[];
  subscriptionPayments: PortalSubscriptionPayment[];
  subscriptionDeliveries: PortalSubscriptionDelivery[];
  offers: PortalShopOffer[];
  payoutAccount: PortalShopPayoutAccount | null;
  reload: (options?: { silent?: boolean }) => Promise<void>;
  setShop: Dispatch<SetStateAction<PortalShop | null>>;
  setProducts: Dispatch<SetStateAction<PortalProduct[]>>;
  setOrders: Dispatch<SetStateAction<PortalOrder[]>>;
  setNotifications: Dispatch<SetStateAction<PortalNotification[]>>;
  setPayouts: Dispatch<SetStateAction<PortalPayout[]>>;
  setDocuments: Dispatch<SetStateAction<PortalShopDocument[]>>;
  setReviews: Dispatch<SetStateAction<PortalReview[]>>;
  setInventory: Dispatch<SetStateAction<PortalInventoryItem[]>>;
  setCategories: Dispatch<SetStateAction<PortalProductCategory[]>>;
  setSubscriptionPlans: Dispatch<SetStateAction<PortalSubscriptionPlan[]>>;
  setSubscriptions: Dispatch<SetStateAction<PortalCustomerSubscription[]>>;
  setSubscriptionPayments: Dispatch<SetStateAction<PortalSubscriptionPayment[]>>;
  setSubscriptionDeliveries: Dispatch<SetStateAction<PortalSubscriptionDelivery[]>>;
  setOffers: Dispatch<SetStateAction<PortalShopOffer[]>>;
  setPayoutAccount: Dispatch<SetStateAction<PortalShopPayoutAccount | null>>;
  onNewOrder: (handler: (order: PortalOrder) => void) => () => void;
}

const ORDER_SELECT = `
  *,
  order_items(*),
  order_events(*),
  shops(name, address, latitude, longitude, phone)
`;

export function useShopOwnerData(profileId?: string): ShopOwnerData {
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [shop, setShop] = useState<PortalShop | null>(null);
  const [products, setProducts] = useState<PortalProduct[]>([]);
  const [orders, setOrders] = useState<PortalOrder[]>([]);
  const [notifications, setNotifications] = useState<PortalNotification[]>([]);
  const [payouts, setPayouts] = useState<PortalPayout[]>([]);
  const [documents, setDocuments] = useState<PortalShopDocument[]>([]);
  const [reviews, setReviews] = useState<PortalReview[]>([]);
  const [inventory, setInventory] = useState<PortalInventoryItem[]>([]);
  const [categories, setCategories] = useState<PortalProductCategory[]>([]);
  const [subscriptionPlans, setSubscriptionPlans] = useState<PortalSubscriptionPlan[]>([]);
  const [subscriptions, setSubscriptions] = useState<PortalCustomerSubscription[]>([]);
  const [subscriptionPayments, setSubscriptionPayments] = useState<PortalSubscriptionPayment[]>([]);
  const [subscriptionDeliveries, setSubscriptionDeliveries] = useState<PortalSubscriptionDelivery[]>([]);
  const [offers, setOffers] = useState<PortalShopOffer[]>([]);
  const [payoutAccount, setPayoutAccount] = useState<PortalShopPayoutAccount | null>(null);

  const reloadTimer = useRef<number | null>(null);
  const newOrderHandlers = useRef<Set<(order: PortalOrder) => void>>(new Set());
  const shopIdRef = useRef<string | null>(null);
  const shopNameRef = useRef<string>("");

  const onNewOrder = useCallback((handler: (order: PortalOrder) => void) => {
    newOrderHandlers.current.add(handler);
    return () => {
      newOrderHandlers.current.delete(handler);
    };
  }, []);

  const reload = useCallback(
    async (options?: { silent?: boolean }) => {
      if (!profileId) {
        shopIdRef.current = null;
        shopNameRef.current = "";
        setShop(null);
        setProducts([]);
        setOrders([]);
        setLoading(false);
        setRefreshing(false);
        return;
      }

      if (options?.silent) setRefreshing(true);
      else setLoading(true);
      setError(null);

      try {
        const { data: shopRow, error: shopError } = await supabase
          .from("shops")
          .select("*")
          .eq("owner_id", profileId)
          .order("created_at", { ascending: true })
          .limit(1)
          .maybeSingle();

        if (shopError) throw shopError;

        if (!shopRow) {
          shopIdRef.current = null;
          shopNameRef.current = "";
          setShop(null);
          setProducts([]);
          setOrders([]);
          setLoading(false);
          setRefreshing(false);
          return;
        }

        const mappedShop = mapShop(shopRow as Record<string, unknown>);
        shopIdRef.current = mappedShop.id;
        shopNameRef.current = mappedShop.name;
        setShop(mappedShop);

        const [
          productsRes,
          ordersRes,
          notificationsRes,
          payoutsRes,
          documentsRes,
          reviewsRes,
          inventoryRes,
          categoriesRes,
          plansRes,
          subscriptionsRes,
          paymentsRes,
          deliveriesRes,
          offersRes,
          payoutRes,
        ] = await Promise.allSettled([
          supabase.from("products").select("*").eq("shop_id", mappedShop.id).order("created_at", { ascending: false }),
          supabase.from("orders").select(ORDER_SELECT).eq("shop_id", mappedShop.id).order("created_at", { ascending: false }).limit(400),
          supabase
            .from("notifications")
            .select("*")
            .or(`user_id.eq.${profileId},shop_id.eq.${mappedShop.id},audience.eq.all_shops`)
            .order("created_at", { ascending: false })
            .limit(120),
          supabase.from("payouts").select("*").eq("shop_id", mappedShop.id).order("created_at", { ascending: false }),
          supabase.from("shop_documents").select("*").eq("shop_id", mappedShop.id).order("uploaded_at", { ascending: false }),
          supabase.from("reviews").select("*").eq("shop_id", mappedShop.id).order("created_at", { ascending: false }),
          supabase.from("inventory").select("*").eq("shop_id", mappedShop.id).order("ingredient_name", { ascending: true }),
          supabase.from("product_categories").select("*").eq("shop_id", mappedShop.id).order("sort_order", { ascending: true }),
          supabase.from("subscription_plans").select("*").eq("shop_id", mappedShop.id).order("created_at", { ascending: false }),
          supabase.from("customer_subscriptions").select("*").eq("shop_id", mappedShop.id).order("created_at", { ascending: false }).limit(500),
          supabase.from("subscription_payments").select("*").eq("shop_id", mappedShop.id).order("created_at", { ascending: false }).limit(500),
          supabase
            .from("subscription_deliveries")
            .select("*")
            .eq("shop_id", mappedShop.id)
            .order("scheduled_date", { ascending: true })
            .limit(800),
          supabase.from("shop_offers").select("*").eq("shop_id", mappedShop.id).order("created_at", { ascending: false }),
          supabase.from("shop_payout_accounts").select("*").eq("shop_id", mappedShop.id).maybeSingle(),
        ]);

        if (productsRes.status === "fulfilled" && !productsRes.value.error) {
          setProducts((productsRes.value.data || []).map((row) => mapProduct(row as Record<string, unknown>)));
        } else {
          setProducts([]);
        }

        if (ordersRes.status === "fulfilled" && !ordersRes.value.error) {
          const mappedOrders = (ordersRes.value.data || []).map((row) => {
            const order = mapOrder(row as Record<string, unknown>);
            order.shopName = mappedShop.name;
            return order;
          });
          setOrders(mappedOrders);
        } else {
          setOrders([]);
        }

        if (notificationsRes.status === "fulfilled" && !notificationsRes.value.error) {
          setNotifications(
            (notificationsRes.value.data || []).map((row) => mapNotification(row as Record<string, unknown>))
          );
        } else {
          setNotifications([]);
        }

        if (payoutsRes.status === "fulfilled" && !payoutsRes.value.error) {
          setPayouts((payoutsRes.value.data || []).map((row) => mapPayout(row as Record<string, unknown>)));
        } else {
          setPayouts([]);
        }

        if (documentsRes.status === "fulfilled" && !documentsRes.value.error) {
          setDocuments((documentsRes.value.data || []).map((row) => mapShopDocument(row as Record<string, unknown>)));
        } else {
          setDocuments([]);
        }

        if (reviewsRes.status === "fulfilled" && !reviewsRes.value.error) {
          setReviews((reviewsRes.value.data || []).map((row) => mapReview(row as Record<string, unknown>)));
        } else {
          setReviews([]);
        }

        if (inventoryRes.status === "fulfilled" && !inventoryRes.value.error) {
          setInventory((inventoryRes.value.data || []).map((row) => mapInventoryItem(row as Record<string, unknown>)));
        } else {
          setInventory([]);
        }

        if (categoriesRes.status === "fulfilled" && !categoriesRes.value.error) {
          setCategories((categoriesRes.value.data || []).map((row) => mapProductCategory(row as Record<string, unknown>)));
        } else {
          setCategories([]);
        }

        if (plansRes.status === "fulfilled" && !plansRes.value.error) {
          setSubscriptionPlans((plansRes.value.data || []).map((row) => mapSubscriptionPlan(row as Record<string, unknown>)));
        } else {
          setSubscriptionPlans([]);
        }

        if (subscriptionsRes.status === "fulfilled" && !subscriptionsRes.value.error) {
          setSubscriptions((subscriptionsRes.value.data || []).map((row) => mapCustomerSubscription(row as Record<string, unknown>)));
        } else {
          setSubscriptions([]);
        }

        if (paymentsRes.status === "fulfilled" && !paymentsRes.value.error) {
          setSubscriptionPayments((paymentsRes.value.data || []).map((row) => mapSubscriptionPayment(row as Record<string, unknown>)));
        } else {
          setSubscriptionPayments([]);
        }

        if (deliveriesRes.status === "fulfilled" && !deliveriesRes.value.error) {
          setSubscriptionDeliveries((deliveriesRes.value.data || []).map((row) => mapSubscriptionDelivery(row as Record<string, unknown>)));
        } else {
          setSubscriptionDeliveries([]);
        }

        if (offersRes.status === "fulfilled" && !offersRes.value.error) {
          setOffers((offersRes.value.data || []).map((row) => mapShopOffer(row as Record<string, unknown>)));
        } else {
          setOffers([]);
        }

        if (payoutRes.status === "fulfilled" && !payoutRes.value.error && payoutRes.value.data) {
          setPayoutAccount(mapPayoutAccount(payoutRes.value.data as Record<string, unknown>));
        } else {
          setPayoutAccount(null);
        }
      } catch (err) {
        const message = err instanceof Error ? err.message : "Unable to load kitchen data";
        setError(message);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [profileId]
  );

  const scheduleReload = useCallback(
    (silent = true) => {
      if (reloadTimer.current) window.clearTimeout(reloadTimer.current);
      reloadTimer.current = window.setTimeout(() => {
        void reload({ silent });
      }, 450);
    },
    [reload]
  );

  useEffect(() => {
    void reload();
  }, [reload]);

  useEffect(() => {
    const shopId = shop?.id;
    if (!shopId || !profileId) return;

    const channel = supabase
      .channel(`shop-owner-live-${shopId}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "orders", filter: `shop_id=eq.${shopId}` },
        (payload) => {
          const row = payload.new as Record<string, unknown>;
          if (row.shop_id === shopIdRef.current) {
            const order = mapOrder({ ...row, order_items: [], order_events: [] });
            order.shopName = shopNameRef.current;
            newOrderHandlers.current.forEach((handler) => handler(order));
            scheduleReload(true);
          }
        }
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "orders", filter: `shop_id=eq.${shopId}` },
        () => scheduleReload(true)
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "products", filter: `shop_id=eq.${shopId}` },
        () => scheduleReload(true)
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "notifications", filter: `shop_id=eq.${shopId}` },
        () => scheduleReload(true)
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "reviews", filter: `shop_id=eq.${shopId}` },
        () => scheduleReload(true)
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "inventory", filter: `shop_id=eq.${shopId}` },
        () => scheduleReload(true)
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "product_categories", filter: `shop_id=eq.${shopId}` },
        () => scheduleReload(true)
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "subscription_plans", filter: `shop_id=eq.${shopId}` },
        () => scheduleReload(true)
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "customer_subscriptions", filter: `shop_id=eq.${shopId}` },
        () => scheduleReload(true)
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "subscription_deliveries", filter: `shop_id=eq.${shopId}` },
        () => scheduleReload(true)
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "subscription_payments", filter: `shop_id=eq.${shopId}` },
        () => scheduleReload(true)
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "shop_offers", filter: `shop_id=eq.${shopId}` },
        () => scheduleReload(true)
      )
      .subscribe();

    return () => {
      if (reloadTimer.current) window.clearTimeout(reloadTimer.current);
      void supabase.removeChannel(channel);
    };
  }, [shop?.id, profileId, scheduleReload]);

  return useMemo(
    () => ({
      loading,
      refreshing,
      error,
      shop,
      products,
      orders,
      notifications,
      payouts,
      documents,
      reviews,
      inventory,
      categories,
      subscriptionPlans,
      subscriptions,
      subscriptionPayments,
      subscriptionDeliveries,
      offers,
      payoutAccount,
      reload,
      setShop,
      setProducts,
      setOrders,
      setNotifications,
      setPayouts,
      setDocuments,
      setReviews,
      setInventory,
      setCategories,
      setSubscriptionPlans,
      setSubscriptions,
      setSubscriptionPayments,
      setSubscriptionDeliveries,
      setOffers,
      setPayoutAccount,
      onNewOrder,
    }),
    [
      loading,
      refreshing,
      error,
      shop,
      products,
      orders,
      notifications,
      payouts,
      documents,
      reviews,
      inventory,
      categories,
      subscriptionPlans,
      subscriptions,
      subscriptionPayments,
      subscriptionDeliveries,
      offers,
      payoutAccount,
      reload,
      onNewOrder,
    ]
  );
}
