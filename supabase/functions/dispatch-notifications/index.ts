import 'jsr:@supabase/functions-js/edge-runtime.d.ts';
import { createClient } from 'jsr:@supabase/supabase-js@2';
import { dispatchNotifications, reconcileNotificationReceipts } from '../_shared/notification-dispatch.ts';
Deno.serve(async request => {
  if (request.method !== 'POST') return new Response(null, { status: 405 });
  const candidate = request.headers.get('x-peefit-worker');
  if (!candidate || !/^[a-f0-9]{64}$/.test(candidate)) return new Response(null, { status: 401 });
  const url = Deno.env.get('SUPABASE_URL'), key = Deno.env.get('SERVICE_ROLE_KEY') ?? Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !key) return new Response(null, { status: 503 });
  const admin = createClient(url, key);
  const verified = await admin.rpc('verify_notification_worker', { candidate });
  if (verified.error || !verified.data) return new Response(null, { status: 401 });
  try {
    const dispatch = await dispatchNotifications(admin);
    const receipts = await reconcileNotificationReceipts(admin);
    return Response.json({ ...dispatch, ...receipts });
  } catch { return Response.json({ error: 'dispatch_unavailable' }, { status: 503 }); }
});
