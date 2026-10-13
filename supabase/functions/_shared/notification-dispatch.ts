import {channelNotificationCopy} from './channel-notification-copy.ts';
import {groupNotificationCopy} from './group-notification-copy.ts';
type Admin = { from: (table: string) => any; rpc: (name: string, args: Record<string, unknown>) => PromiseLike<any> };
type Job = { id: string; notification_id: string; lease_id: string };
const expoToken = (value: unknown): value is string => typeof value === 'string' && /^(ExponentPushToken|ExpoPushToken)\[[^\]]+\]$/.test(value);
export function groupPushCopy(notification: any, language: string = 'en') {
  const copy = groupNotificationCopy[language as keyof typeof groupNotificationCopy] ?? groupNotificationCopy.en;
  const metadata = notification.metadata ?? {};
  if (['channel_post','channel_request','channel_result'].includes(notification.type)) {
    const channelCopy=channelNotificationCopy[language as keyof typeof channelNotificationCopy]??channelNotificationCopy.en;
    return {title:channelCopy[notification.type==='channel_post'?'newPost':notification.type==='channel_request'?'newRequest':metadata.status==='approved'?'approved':'rejected'],body:typeof metadata.channelTitle==='string'?metadata.channelTitle:''};
  }
  const group = typeof metadata.groupTitle === 'string' ? metadata.groupTitle : copy.groupName;
  if (notification.type === 'group_notice') return {title: copy.groupNotice, body: group};
  if (notification.type === 'group_join_request') return {title: copy.groupPendingRequests, body: group};
  if (notification.type === 'group_join_result') return {title: metadata.status === 'approved' ? copy.groupJoinApproved : copy.groupJoinDeclined, body: group};
  if (notification.type === 'group_invite') {
    const name = typeof metadata.actorName === 'string' ? metadata.actorName : copy.member;
    return {title: copy.groupInvitation, body: copy.groupInvitedBy.replace(/{{(name|group)}}/g, (_match,key) => key === 'name' ? name : group)};
  }
  if (notification.type === 'message' && typeof metadata.groupTitle === 'string') return {title: group, body: copy.groupNewMessage};
  return {title: notification.title, body: notification.message};
}
async function expo(path: string, body: unknown) {
  const response = await fetch(`https://exp.host/--/api/v2/push/${path}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(body), signal: AbortSignal.timeout(15000)
  });
  if (!response.ok) throw Error(`expo_http_${response.status}`);
  return response.json();
}
async function finish(admin: Admin, job: Job, completed: boolean, error_code: string | null = null) {
  const result = await admin.rpc('finish_notification_job', { target: job.id, lease: job.lease_id, completed, error_code });
  if (result.error) throw Error('queue_finish_failed');
}
async function sendJob(admin: Admin, job: Job) {
  const { data: notification, error } = await admin.from('notifications').select('id,user_id,type,title,message,metadata').eq('id', job.notification_id).maybeSingle();
  if (error) throw Error('notification_read_failed');
  if (!notification) { await finish(admin, job, true); return 0; }
  const allowed = await admin.rpc('chat_notification_push_allowed', { target: notification.id });
  if (allowed.error) throw Error('eligibility_check_failed');
  if (!allowed.data) { await finish(admin, job, true); return 0; }
  const tokens = await admin.from('notification_push_tokens').select('token,preferred_language').eq('user_id', notification.user_id).eq('registration_version', 1);
  if (tokens.error) throw Error('token_read_failed');
  const valid: string[] = [...new Set<string>((tokens.data ?? []).map((row: { token: string }) => row.token).filter(expoToken))];
  const languages = new Map<string,string>((tokens.data ?? []).map((row: any) => [row.token,row.preferred_language]));
  if (!valid.length) { await finish(admin, job, false, 'no_device_token'); return 0; }
  const prior = await admin.from('notification_device_deliveries').select('token,status').eq('queue_id', job.id);
  if (prior.error) throw Error('delivery_read_failed');
  const terminal = new Set((prior.data ?? []).filter((row: any) => row.status === 'accepted' || row.status === 'rejected').map((row: any) => row.token));
  const pending = valid.filter(token => !terminal.has(token));
  let accepted = 0, failed = false;
  for (let start = 0; start < pending.length; start += 100) {
    const chunk = pending.slice(start, start + 100);
    const payload = await expo('send', chunk.map(to => ({ to, sound: 'default', ...groupPushCopy(notification,languages.get(to)), data: { peefitNotificationId: notification.id } })));
    const tickets = Array.isArray(payload?.data) ? payload.data : [];
    for (let index = 0; index < chunk.length; index++) {
      const ticket = tickets[index], token = chunk[index];
      const ok = ticket?.status === 'ok' && typeof ticket.id === 'string';
      const invalid = ticket?.details?.error === 'DeviceNotRegistered';
      const result = await admin.from('notification_device_deliveries').upsert({ queue_id: job.id, token,
        status: ok ? 'accepted' : invalid ? 'rejected' : 'failed', ticket_id: ok ? ticket.id : null,
        accepted_at: ok ? new Date().toISOString() : null, last_error: ok ? null : invalid ? 'device_not_registered' : 'expo_ticket_rejected'
      }, { onConflict: 'queue_id,token' });
      if (result.error) throw Error('delivery_save_failed');
      if (invalid) await admin.from('notification_push_tokens').delete().eq('user_id', notification.user_id).eq('token', token);
      if (ok) accepted++; else if (!invalid) failed = true;
    }
  }
  await finish(admin, job, !failed, failed ? 'device_delivery_retry' : null);
  return accepted;
}
export async function dispatchNotifications(admin: Admin, recipient: string | null = null) {
  const claimed = await admin.rpc('claim_notification_jobs', { recipient });
  if (claimed.error) throw Error('queue_claim_failed');
  const jobs: Job[] = claimed.data ?? []; let cursor = 0, accepted = 0;
  // Bound connections; database leases prevent overlap with client requests and cron runs.
  await Promise.all(Array.from({ length: Math.min(5, jobs.length) }, async () => {
    while (cursor < jobs.length) {
      const job = jobs[cursor++];
      try { const count = await sendJob(admin, job); accepted += count; }
      catch { await finish(admin, job, false, 'dispatch_retry').catch(() => undefined); }
    }
  }));
  return { accepted, processed: jobs.length };
}
export async function reconcileNotificationReceipts(admin: Admin) {
  const pending = await admin.from('notification_device_deliveries').select('queue_id,token,ticket_id,accepted_at')
    .eq('status', 'accepted').is('receipt_checked_at', null).lt('accepted_at', new Date(Date.now() - 15 * 60000).toISOString()).limit(1000);
  if (pending.error) throw Error('receipt_read_failed');
  if (!pending.data?.length) return { checked: 0 };
  const payload = await expo('getReceipts', { ids: pending.data.map((row: any) => row.ticket_id) }); let checked = 0;
  for (const row of pending.data) {
    const receipt = payload?.data?.[row.ticket_id];
    if (!receipt && Date.now() - new Date(row.accepted_at).getTime() < 23 * 3600000) continue;
    const result = await admin.from('notification_device_deliveries').update({ receipt_status: receipt?.status === 'ok' ? 'provider_accepted' : receipt ? 'provider_error' : 'receipt_expired', receipt_checked_at: new Date().toISOString(), last_error: receipt?.status === 'error' ? String(receipt.details?.error ?? 'provider_error').slice(0, 100) : null }).eq('queue_id', row.queue_id).eq('token', row.token);
    if (result.error) continue;
    if (receipt?.details?.error === 'DeviceNotRegistered') await admin.from('notification_push_tokens').delete().eq('token', row.token);
    if (receipt?.details?.error === 'MessageRateExceeded') {
      const retry = await admin.from('notification_device_deliveries').update({ status: 'failed', ticket_id: null, accepted_at: null, receipt_checked_at: null }).eq('queue_id', row.queue_id).eq('token', row.token);
      if (!retry.error) await admin.from('notification_delivery_queue').update({ status: 'failed', next_attempt_at: new Date(Date.now() + 5 * 60000).toISOString() }).eq('id', row.queue_id).eq('status', 'sent');
    }
    checked++;
  }
  return { checked };
}
