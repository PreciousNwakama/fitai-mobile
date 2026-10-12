begin;
-- Preserve the inbox, without replaying pre-rollout alerts onto phones.
update public.notification_delivery_queue set status='sent',processed_at=now(),last_error='pre_scheduler_backlog',lease_id=null,lease_until=null
where created_at<transaction_timestamp() and status in ('pending','failed','processing');
select cron.schedule('peefit-notification-dispatch','* * * * *','select public.invoke_notification_worker();');
commit;
