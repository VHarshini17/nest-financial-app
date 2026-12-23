/* ============================================================================
   NEST Supabase Client Initialization (Project-scoped public credentials)
   ============================================================================ */
(function () {
  window.NEST = window.NEST || {};

  const SUPABASE_URL = 'https://nrbdzhqpukerikptlcdz.supabase.co';
  const SUPABASE_KEY = 'sb_publishable_5-sit0JAq56eS3Wz63Rxdg_KCabLXkQ';

  let client = null;
  if (window.supabase && typeof window.supabase.createClient === 'function') {
    client = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        storageKey: 'nest_supabase_auth'
      }
    });
  }

  NEST.sb = client;
  NEST.SUPABASE_CONFIG = { url: SUPABASE_URL };
})();
