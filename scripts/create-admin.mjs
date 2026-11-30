#!/usr/bin/env node
/**
 * Provision (or repair) the HealthyHub admin account.
 *
 * Requires a Supabase service_role key. Keep it server-side only:
 *   $env:SUPABASE_SERVICE_ROLE_KEY="sb_secret_..."; npm run admin:create
 *
 * Required:
 *   $env:ADMIN_PASSWORD="<strong-unique-password>"
 *
 * Optional overrides:
 *   $env:ADMIN_EMAIL="admin@healthyhub.in"
 *   $env:ADMIN_NAME="HealthyHub Super Admin"
 */
import { readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";
import { createClient } from "@supabase/supabase-js";

function parseEnvFile(path) {
  if (!existsSync(path)) return {};
  const out = {};
  for (const rawLine of readFileSync(path, "utf8").split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq === -1) continue;
    const key = line.slice(0, eq).trim();
    let value = line.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    out[key] = value;
  }
  return out;
}

const fileEnv = {
  ...parseEnvFile(resolve(process.cwd(), ".env")),
  ...parseEnvFile(resolve(process.cwd(), ".env.local")),
};

function env(name, fallback) {
  return process.env[name] ?? fileEnv[name] ?? fallback;
}

const SUPABASE_URL = env("SUPABASE_URL") || env("VITE_SUPABASE_URL");
const ANON_KEY =
  env("SUPABASE_ANON_KEY") ||
  env("VITE_SUPABASE_ANON_KEY") ||
  env("VITE_SUPABASE_PUBLISHABLE_KEY");
const SERVICE_ROLE_KEY = env("SUPABASE_SERVICE_ROLE_KEY") || env("SUPABASE_SECRET_KEY");

const ADMIN_EMAIL = env("ADMIN_EMAIL", "admin@healthyhub.in");
const ADMIN_PASSWORD = env("ADMIN_PASSWORD");
const ADMIN_NAME = env("ADMIN_NAME", "HealthyHub Super Admin");
const ADMIN_PHONE = env("ADMIN_PHONE", "+91 88860 49132");

function fail(message) {
  console.error(`\n[create-admin] ${message}\n`);
  process.exit(1);
}

if (!SUPABASE_URL) fail("SUPABASE_URL / VITE_SUPABASE_URL is missing.");
if (!ANON_KEY) fail("Supabase publishable/anon key is missing.");
if (!SERVICE_ROLE_KEY) {
  fail(
    "SUPABASE_SERVICE_ROLE_KEY is missing.\n" +
      'Set it for this shell only, e.g.: $env:SUPABASE_SERVICE_ROLE_KEY="sb_secret_..."\n' +
      "Never commit the service_role key or expose it to the Vite frontend."
  );
}
if (!ADMIN_PASSWORD) {
  fail(
    "ADMIN_PASSWORD is required.\n" +
      'Set a strong unique password for this shell only, e.g.: $env:ADMIN_PASSWORD="<strong-unique-password>"'
  );
}
if (ADMIN_PASSWORD.length < 12) fail("ADMIN_PASSWORD must be at least 12 characters.");

const admin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

async function findUserByEmail(email) {
  const normalized = email.toLowerCase();
  for (let page = 1; page <= 20; page += 1) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 200 });
    if (error) throw error;
    const match = data.users.find((user) => user.email?.toLowerCase() === normalized);
    if (match) return match;
    if (data.users.length < 200) return null;
  }
  return null;
}

async function main() {
  console.log(`[create-admin] Supabase: ${SUPABASE_URL}`);
  console.log(`[create-admin] Looking up ${ADMIN_EMAIL}...`);

  const existing = await findUserByEmail(ADMIN_EMAIL);
  let userId;

  if (existing) {
    userId = existing.id;
    const { error } = await admin.auth.admin.updateUserById(userId, {
      password: ADMIN_PASSWORD,
      email_confirm: true,
      user_metadata: {
        ...(existing.user_metadata ?? {}),
        full_name: ADMIN_NAME,
        phone: ADMIN_PHONE,
        role: "admin",
      },
    });
    if (error) throw error;
    console.log(`[create-admin] Updated existing auth user ${userId}.`);
  } else {
    const { data, error } = await admin.auth.admin.createUser({
      email: ADMIN_EMAIL,
      password: ADMIN_PASSWORD,
      email_confirm: true,
      user_metadata: {
        full_name: ADMIN_NAME,
        phone: ADMIN_PHONE,
        role: "admin",
      },
    });
    if (error) throw error;
    userId = data.user.id;
    console.log(`[create-admin] Created auth user ${userId}.`);
  }

  const { error: profileError } = await admin.from("profiles").upsert(
    {
      id: userId,
      email: ADMIN_EMAIL,
      full_name: ADMIN_NAME,
      phone: ADMIN_PHONE,
      role: "admin",
    },
    { onConflict: "id" }
  );
  if (profileError) throw profileError;
  console.log("[create-admin] Ensured profiles.role = admin.");

  const verifier = createClient(SUPABASE_URL, ANON_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { data: signIn, error: signInError } = await verifier.auth.signInWithPassword({
    email: ADMIN_EMAIL,
    password: ADMIN_PASSWORD,
  });
  if (signInError) throw signInError;

  const { data: profile, error: readError } = await verifier
    .from("profiles")
    .select("id, email, full_name, role")
    .eq("id", signIn.user.id)
    .single();
  if (readError) throw readError;

  await verifier.auth.signOut();

  if (profile.role !== "admin") {
    fail(`Login works but profile role is "${profile.role}" instead of "admin".`);
  }

  console.log("\n[create-admin] Success - admin credentials verified server-side.\n");
  console.log(`  Admin entry point:  http://localhost:5173/admin`);
  console.log(`  Email:      ${ADMIN_EMAIL}`);
  console.log(`  Role:       ${profile.role}`);
  console.log("  Password:   the ADMIN_PASSWORD you supplied (not printed).");
  console.log("");
}

main().catch((error) => {
  const message = error?.message || String(error);
  if (/Invalid API key|JWT|service_role/i.test(message)) {
    fail(
      `${message}\nThe service_role key was rejected. Copy the secret key from Supabase → Project Settings → API.`
    );
  }
  if (/schema cache|column .* does not exist/i.test(message)) {
    fail(
      `${message}\nRun supabase/migrations/20261102120000_admin_schema_sync.sql in the Supabase SQL Editor first.`
    );
  }
  fail(message);
});
