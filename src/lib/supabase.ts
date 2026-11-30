import { createClient } from "@supabase/supabase-js";

export const SUPABASE_URL =
  import.meta.env.VITE_SUPABASE_URL || "https://ysyfasyzngabwutrmyan.supabase.co";
export const SUPABASE_ANON_KEY =
  import.meta.env.VITE_SUPABASE_ANON_KEY ||
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  "sb_publishable_GIOS8iyGzdovrMYJiEPY5g_xegopXuw";

export type PortalSessionRole = "customer" | "shop" | "delivery" | "admin";

export const SESSION_STORAGE_KEYS: Record<PortalSessionRole, string> = {
  customer: "healthyhub-auth-customer",
  shop: "healthyhub-auth-shop",
  delivery: "healthyhub-auth-delivery",
  admin: "healthyhub-auth-admin",
};

function createPortalClient(role: PortalSessionRole, detectSessionInUrl = false) {
  return createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl,
      storageKey: SESSION_STORAGE_KEYS[role],
    },
  });
}

function createPublicClient() {
  return createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}

export const publicSupabase = createPublicClient();
export const customerSupabase = createPortalClient("customer");
export const shopSupabase = createPortalClient("shop");
export const deliverySupabase = createPortalClient("delivery");
export const adminSupabase = createPortalClient("admin");

export function portalSupabase(role: PortalSessionRole) {
  switch (role) {
    case "customer":
      return customerSupabase;
    case "shop":
      return shopSupabase;
    case "delivery":
      return deliverySupabase;
    case "admin":
      return adminSupabase;
  }
}

export const supabase = publicSupabase;

export const isSupabaseConfigured = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);

export const BUCKETS = {
  PRODUCT_IMAGES: "product-images",
  SHOP_IMAGES: "shop-images",
  VERIFICATION_DOCUMENTS: "verification-documents",
} as const;

export async function uploadImage(
  bucket: string,
  path: string,
  file: File
): Promise<{ url: string | null; error: Error | null }> {
  try {
    const { error: uploadError } = await shopSupabase.storage
      .from(bucket)
      .upload(path, file, { upsert: true });

    if (uploadError) throw uploadError;
    const { data } = shopSupabase.storage.from(bucket).getPublicUrl(path);

    return { url: data.publicUrl, error: null };
  } catch (err: unknown) {
    const error = err instanceof Error ? err : new Error(String(err));
    return { url: null, error };
  }
}

export async function deleteFile(bucket: string, path: string): Promise<Error | null> {
  const { error } = await shopSupabase.storage.from(bucket).remove([path]);
  return error ? new Error(error.message) : null;
}

export async function removeUpload(bucket: string, path: string): Promise<Error | null> {
  return deleteFile(bucket, path);
}

export function storagePathFromUrl(url: string | undefined | null, bucket: string): string | null {
  if (!url) return null;
  const marker = `/storage/v1/object/public/${bucket}/`;
  const idx = url.indexOf(marker);
  if (idx === -1) return null;
  return decodeURIComponent(url.slice(idx + marker.length).split("?")[0]);
}

export async function logAuditAction(
  userId: string,
  userRole: string,
  action: string,
  entity: string,
  entityId?: string,
  details?: Record<string, unknown> | string
) {
  try {
    await supabase.from("audit_logs").insert([
      {
        user_id: userId,
        user_role: userRole,
        action,
        entity,
        entity_id: entityId,
        details: typeof details === "object" ? JSON.stringify(details) : details,
      },
    ]);
  } catch {
  }
}
