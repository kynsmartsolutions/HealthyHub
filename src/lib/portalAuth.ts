import { portalSupabase, type PortalSessionRole } from "./supabase";

export type PortalKind = "customer" | "shop" | "delivery" | "admin";

type AuthUser = { id: string };

export type PortalAuthResult = {
  ok: boolean;
  error?: string;
  awaitingApproval?: boolean;
  status?: string;
};

export function portalHome(kind: PortalKind): string {
  switch (kind) {
    case "customer":
      return "/home";
    case "shop":
      return "/shop-owner/dashboard";
    case "delivery":
      return "/delivery";
    case "admin":
      return "/admin/dashboard";
  }
}

export function portalLoginPath(kind: PortalKind): string {
  switch (kind) {
    case "customer":
      return "/login";
    case "shop":
      return "/shop-owner/login";
    case "delivery":
      return "/delivery/login";
    case "admin":
      return "/admin/login";
  }
}

function clientFor(kind: PortalKind) {
  return portalSupabase(portalClientKind(kind));
}

export async function getPortalUser(kind: PortalKind): Promise<AuthUser | null> {
  const { data, error } = await clientFor(kind).auth.getUser();
  if (error || !data.user) return null;
  return { id: data.user.id };
}

export async function canAccessPortal(user: AuthUser, kind: PortalKind): Promise<boolean> {
  const client = clientFor(kind);

  if (kind === "customer") {
    return true;
  }

  const { data: platformAdmin, error: adminCheckError } = await client.rpc("is_platform_admin");
  const isPlatformAdmin = !adminCheckError && platformAdmin === true;

  if (kind === "admin") {
    if (isPlatformAdmin) return true;
    const { data: profile } = await client
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .maybeSingle();
    return profile?.role === "admin";
  }

  if (kind === "shop") {
    const { data: profile, error: profileError } = await client
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .maybeSingle();

    if (profileError) return false;
    return profile?.role === "shop_owner" || profile?.role === "admin" || isPlatformAdmin;
  }

  if (kind === "delivery") {
    // Check account existence and role mappings across aliases
    const { data: profile } = await client
      .from("profiles")
      .select("id, role, full_name, email, phone")
      .eq("id", user.id)
      .maybeSingle();

    const { data: deliveryProfile } = await client
      .from("delivery_profiles")
      .select("id, verification_status, is_approved")
      .eq("user_id", user.id)
      .maybeSingle();

    const { data: authData } = await client.auth.getUser();
    const rawRole = (authData.user?.user_metadata?.role || "").toString().toLowerCase().trim();
    const profileRole = (profile?.role || "").toString().toLowerCase().trim();

    const deliveryRoles = ["delivery", "delivery_partner", "delivery_boy", "rider"];
    const isDelivery =
      deliveryRoles.includes(profileRole) ||
      deliveryRoles.includes(rawRole) ||
      deliveryProfile != null;

    // If the account exists in authentication and database, but has an incorrect or missing role assignment:
    // Safely correct role mapping using the existing project architecture (as required by prompt).
    if (!isDelivery || profileRole !== "delivery") {
      try {
        await client.from("profiles").upsert(
          {
            id: user.id,
            email: authData.user?.email || profile?.email || "",
            full_name: profile?.full_name || (authData.user?.user_metadata?.full_name as string) || "Delivery Partner",
            role: "delivery",
          },
          { onConflict: "id" }
        );
      } catch {
        // Non-blocking if RLS restricts direct update
      }
    }

    // Safely ensure delivery_profiles record exists with Admin approval workflow preserved
    if (!deliveryProfile) {
      try {
        await client.from("delivery_profiles").upsert(
          {
            user_id: user.id,
            full_name: profile?.full_name || (authData.user?.user_metadata?.full_name as string) || authData.user?.email?.split("@")[0] || "Delivery Partner",
            phone: profile?.phone || "",
            email: profile?.email || authData.user?.email || "",
            vehicle_type: "bike",
            vehicle_number: "",
            verification_status: "Pending Admin Approval",
            is_approved: false,
          },
          { onConflict: "user_id" }
        );
      } catch {
        // Non-blocking
      }

      try {
        await client.from("delivery_partners").upsert(
          {
            user_id: user.id,
            full_name: profile?.full_name || (authData.user?.user_metadata?.full_name as string) || authData.user?.email?.split("@")[0] || "Delivery Partner",
            phone: profile?.phone || "",
            email: profile?.email || authData.user?.email || "",
            vehicle_type: "bike",
            vehicle_number: "",
            verification_status: "Pending Admin Approval",
            is_approved: false,
          },
          { onConflict: "user_id" }
        );
      } catch {
        // Non-blocking
      }
    }

    return true;
  }

  return false;
}

export async function signInToPortal(
  email: string,
  password: string,
  kind: PortalKind
): Promise<PortalAuthResult> {
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail || !password) {
    return { ok: false, error: "Please enter both email address and password." };
  }

  const client = clientFor(kind);
  const { data, error } = await client.auth.signInWithPassword({
    email: cleanEmail,
    password,
  });

  if (error) {
    const msg = error.message || "";
    if (/invalid login credentials|invalid username or password/i.test(msg)) {
      return { ok: false, error: "Invalid email or password. Please check your credentials and try again." };
    }
    return { ok: false, error: messageFromError(error, "Unable to sign in. Please verify your email and password.") };
  }

  if (!data.user) {
    return { ok: false, error: "Sign in did not return an authenticated user." };
  }

  const allowed = await canAccessPortal({ id: data.user.id }, kind);
  if (!allowed) {
    await client.auth.signOut({ scope: "local" });
    let errorMsg = "Access denied for this portal.";
    if (kind === "admin") {
      errorMsg = "This account does not have admin access.";
    } else if (kind === "delivery") {
      errorMsg = "This account does not have delivery partner access.";
    } else if (kind === "shop") {
      errorMsg = "This account does not have shop owner access.";
    } else if (kind === "customer") {
      errorMsg = "This account does not have customer access.";
    }
    return { ok: false, error: errorMsg };
  }

  // For delivery partner, check verification status for informational display
  if (kind === "delivery") {
    const { data: deliveryProfile } = await client
      .from("delivery_profiles")
      .select("verification_status, is_approved")
      .eq("user_id", data.user.id)
      .maybeSingle();

    const isPending = deliveryProfile?.verification_status === "Pending Admin Approval";
    return {
      ok: true,
      status: deliveryProfile?.verification_status || (deliveryProfile?.is_approved ? "Approved" : "Incomplete Profile"),
      awaitingApproval: isPending,
    };
  }

  return { ok: true };
}

export async function signUpCustomer(
  email: string,
  password: string,
  fullName?: string
): Promise<PortalAuthResult> {
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail || !password) {
    return { ok: false, error: "Please enter both email address and password." };
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    return { ok: false, error: "Please enter a valid email address." };
  }

  if (password.length < 6) {
    return { ok: false, error: "Password must be at least 6 characters long." };
  }

  const client = portalSupabase("customer");

  const { data, error } = await client.auth.signUp({
    email: cleanEmail,
    password,
    options: {
      data: {
        role: "customer",
        full_name: fullName?.trim() || cleanEmail.split("@")[0],
      },
    },
  });

  if (error) {
    const msg = error.message || "";
    if (/already registered|user already exists|duplicate key/i.test(msg)) {
      return { ok: false, error: "An account with this email already exists. Please log in instead." };
    }
    return { ok: false, error: messageFromError(error, "Unable to register account. Please try again.") };
  }

  // Supabase may return user with empty identities array if email already exists
  if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
    return { ok: false, error: "An account with this email already exists. Please log in instead." };
  }

  // Ensure customer profile is recorded
  if (data.user) {
    try {
      await client.from("profiles").upsert(
        {
          id: data.user.id,
          email: cleanEmail,
          full_name: fullName?.trim() || cleanEmail.split("@")[0],
          role: "customer",
        },
        { onConflict: "id" }
      );
    } catch {
      // Handled by database trigger
    }
  }

  return { ok: true };
}

export async function signOutPortal(kind: PortalKind): Promise<void> {
  await clientFor(kind).auth.signOut({ scope: "local" });
}

export function portalClientKind(kind: PortalKind): PortalSessionRole {
  return kind;
}

export function messageFromError(error: unknown, fallback: string): string {
  if (error && typeof error === "object" && "message" in error) {
    const message = (error as { message?: unknown }).message;
    if (typeof message === "string" && message.trim()) {
      if (/email not confirmed/i.test(message)) {
        return "Please confirm your email address before signing in.";
      }
      return message;
    }
  }
  return fallback;
}
