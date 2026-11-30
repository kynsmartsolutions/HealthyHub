import { createClient } from "npm:@supabase/supabase-js@2.45.4";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function clean(value: unknown, max = 200): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function isEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (request.method !== "POST") {
    return jsonResponse({ error: "Method not allowed" }, 405);
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL") || "";
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY") || "";
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
  const authorization = request.headers.get("Authorization") || "";

  if (!supabaseUrl || !anonKey || !serviceRoleKey) {
    return jsonResponse({ error: "Server credentials are not configured" }, 500);
  }
  if (!authorization.toLowerCase().startsWith("bearer ")) {
    return jsonResponse({ error: "Authentication required" }, 401);
  }

  const userClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: userResult, error: userError } = await userClient.auth.getUser();
  if (userError || !userResult.user) {
    return jsonResponse({ error: "Invalid or expired session" }, 401);
  }

  const { data: caller, error: callerError } = await admin
    .from("profiles")
    .select("role, is_active")
    .eq("id", userResult.user.id)
    .maybeSingle();
  if (callerError || !caller || caller.role !== "admin" || caller.is_active === false) {
    return jsonResponse({ error: "Administrator access required" }, 403);
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return jsonResponse({ error: "Invalid JSON body" }, 400);
  }

  const action = clean(body.action, 60);

  if (action === "set_active") {
    const userId = clean(body.userId, 60);
    const active = body.active === true;

    if (!/^[0-9a-f-]{36}$/i.test(userId)) {
      return jsonResponse({ error: "A valid owner id is required" }, 400);
    }

    const { data: owner, error: ownerError } = await admin
      .from("profiles")
      .select("id, role, is_active")
      .eq("id", userId)
      .maybeSingle();
    if (ownerError || !owner || owner.role !== "shop_owner") {
      return jsonResponse({ error: "Shop owner account not found" }, 404);
    }

    const { error: authUpdateError } = await admin.auth.admin.updateUserById(userId, {
      ban_duration: active ? "none" : "876000h",
    });
    if (authUpdateError) {
      return jsonResponse({ error: authUpdateError.message }, 400);
    }

    const { error: profileUpdateError } = await admin
      .from("profiles")
      .update({ is_active: active, updated_at: new Date().toISOString() })
      .eq("id", userId);
    if (profileUpdateError) {
      return jsonResponse({ error: profileUpdateError.message }, 400);
    }

    return jsonResponse({ ok: true, userId, active });
  }

  if (action === "provision_demo_owners") {
    const owners = Array.isArray(body.owners) ? body.owners : [];
    if (owners.length === 0 || owners.length > 30) {
      return jsonResponse({ error: "Provide between 1 and 30 owners" }, 400);
    }

    const existingByEmail = new Map<string, string>();
    for (let page = 1; page <= 20; page += 1) {
      const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 1000 });
      if (error) return jsonResponse({ error: error.message }, 400);
      for (const entry of data.users) {
        if (entry.email) existingByEmail.set(entry.email.toLowerCase(), entry.id);
      }
      if (data.users.length < 1000) break;
    }

    const results: Array<{ email: string; userId: string; created: boolean }> = [];

    for (const raw of owners) {
      const entry = (raw || {}) as Record<string, unknown>;
      const email = clean(entry.email, 320).toLowerCase();
      const fullName = clean(entry.fullName, 120) || "Demo Shop Owner";
      const phone = clean(entry.phone, 30);

      if (!isEmail(email)) {
        return jsonResponse({ error: `Invalid owner email: ${email || "(empty)"}` }, 400);
      }

      const metadata = {
        full_name: fullName,
        phone,
        role: "shop_owner",
        is_demo: true,
      };

      let userId = existingByEmail.get(email) || "";
      let created = false;

      if (!userId) {
        const { data, error } = await admin.auth.admin.createUser({
          email,
          email_confirm: true,
          user_metadata: metadata,
          app_metadata: { is_demo: true, provider: "email" },
        });
        if (error || !data.user) {
          return jsonResponse({ error: `Could not create ${email}: ${error?.message || "unknown error"}` }, 400);
        }
        userId = data.user.id;
        created = true;
        existingByEmail.set(email, userId);
      } else {
        const { error } = await admin.auth.admin.updateUserById(userId, {
          email_confirm: true,
          ban_duration: "none",
          user_metadata: metadata,
        });
        if (error) {
          return jsonResponse({ error: `Could not update ${email}: ${error.message}` }, 400);
        }
      }

      const { error: profileError } = await admin.from("profiles").upsert(
        {
          id: userId,
          email,
          full_name: fullName,
          phone,
          role: "shop_owner",
          is_active: true,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "id" },
      );
      if (profileError) {
        return jsonResponse({ error: `Could not link profile for ${email}: ${profileError.message}` }, 400);
      }

      results.push({ email, userId, created });
    }

    return jsonResponse({ ok: true, owners: results });
  }

  return jsonResponse({ error: "Unknown action" }, 400);
});
