-- Movra 22: zamanı gelen paylaşımları dakikada bir yayınlar, eski çalışma kayıtlarını her gece siler
create extension if not exists pg_cron;
select cron.schedule('movra-planli', '* * * * *', 'select private.planli_yayinla()');
select cron.schedule('movra-temizle', '17 3 * * *', $$delete from cron.job_run_details where end_time < now() - interval '1 day'$$);
