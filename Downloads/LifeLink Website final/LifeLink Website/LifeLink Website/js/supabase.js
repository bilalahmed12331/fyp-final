/* ==========================================================================
   supabase.js — Supabase client init. Loaded before storage.js on every
   page (after the @supabase/supabase-js CDN script), so the global
   `supabase` client below is available to DB.* calls in storage.js.
   Guarded against double-loading (e.g. a page accidentally including
   this file twice) so it can't crash the rest of the page's scripts.
   ========================================================================== */

if(!window.__lifelinkSupabaseClient){
  const supabaseUrl = "https://sgmykoicsajlzqluuxqz.supabase.co";
  const supabaseKey = "sb_publishable_IG7CvaIK_STnsZQuAbJUFQ_bX3962Ud";

  window.__lifelinkSupabaseClient = window.supabase.createClient(
    supabaseUrl,
    supabaseKey
  );
}

// `var` (not `const`) on purpose: safe to re-run this file more than once
// without throwing "already declared" errors.
var supabase = window.__lifelinkSupabaseClient;
