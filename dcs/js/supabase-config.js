/* ==========================================================================
   DREAM CAR SALES – SUPABASE CONFIGURATION
   --------------------------------------------------------------------------
   THIS IS THE ONLY FILE YOU NEED TO EDIT TO CONNECT THE WEBSITE TO SUPABASE.

   Replace TWO things below:
     1. PASTE_YOUR_PROJECT_URL_HERE      -> your Supabase "Project URL"
     2. PASTE_YOUR_ANON_PUBLIC_KEY_HERE  -> your Supabase "anon public" key
        (newer projects call it the "publishable" key)
   
   WHERE TO FIND THEM: Supabase -> your project -> Project Settings (gear)
   -> API.   Project URL looks like  https://abcdefghijklmnop.supabase.co
             anon key starts with     eyJ...   or   sb_publishable_...

   !!! NEVER paste the "service_role" or any "secret" key here. !!!
   The anon/publishable key is SAFE to be public because Row Level Security
   protects the data. Keep the quote marks. Change nothing else.
   ========================================================================== */

window.DCS_CONFIG = {
  SUPABASE_URL: "https://fwkiixbvbtwptllmrabh.supabase.co",
  SUPABASE_ANON_KEY: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZ3a2lpeGJ2YnR3cHRsbG1yYWJoIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY4NDkwNDMsImV4cCI6MjExMjQyNTA0M30.rSXmvemOrt0ucjeexN8rGdasBSGGBOMJKUym8sALDJE",

  // Storage bucket for vehicle photos (created by database/storage-policies.sql).
  STORAGE_BUCKET: "vehicle-images",

  // Photos bigger than this are shrunk automatically in the browser before upload.
  MAX_IMAGE_MB: 5,
  // Largest photo file the admin may pick (phone cameras can be big).
  MAX_INPUT_MB: 25,
  // Most photos allowed per vehicle.
  MAX_IMAGES_PER_VEHICLE: 12,
  // Vehicles shown per page in the inventory ("Load more" button).
  PAGE_SIZE: 12
};

/* ---------- Do not edit below this line ---------- */
(function () {
  var cfg = window.DCS_CONFIG;
  cfg.isConfigured =
    typeof cfg.SUPABASE_URL === "string" &&
    /^https:\/\/[a-z0-9-]+\.supabase\.(co|in)\/?$/i.test(cfg.SUPABASE_URL.trim()) &&
    typeof cfg.SUPABASE_ANON_KEY === "string" &&
    cfg.SUPABASE_ANON_KEY.length > 30 &&
    cfg.SUPABASE_ANON_KEY.indexOf("PASTE_YOUR") === -1;

  cfg.db = null;
  cfg.initError = null;

  if (!cfg.isConfigured) { cfg.initError = "NOT_CONFIGURED"; return; }
  if (!window.supabase || typeof window.supabase.createClient !== "function") { cfg.initError = "LIBRARY_MISSING"; return; }
  try {
    cfg.SUPABASE_URL = cfg.SUPABASE_URL.trim().replace(/\/$/, "");
    cfg.db = window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY.trim(), {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false }
    });
  } catch (e) {
    cfg.initError = "INIT_FAILED";
    console.error("Supabase could not start:", e);
  }
})();
