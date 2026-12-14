-- =====================================================================
--  Hank 11번째 SQL: 1:1 질문 3일째 다시 알리기 (메일)
--   1:1 비공개 질문을 받은 사람이 3일 동안 답하지 않으면,
--   그 사람에게 "답을 기다리고 있어요" 메일을 한 번 더 보내요.
--   - 받은 지 3일이 지나고 7일이 되기 전, 숨겨지지 않은 질문, 보이는 답변이 하나도 없을 때
--   - 받는 사람마다 한 번만 (7일 뒤 다른 졸업생에게 넘어가면, 새로 받은 사람에게도 3일째에 한 번)
--   - 메일 알림을 끈 사람, 방출·탈퇴한 사람에게는 가지 않아요
--   메일은 기존과 같이 career_notices 표 → Webhook → notify-career 함수로 나가요.
--   (notify-career·Webhook·Secrets는 이미 설정돼 있으면 따로 할 일이 없어요)
--  SQL Editor → 붙여넣기 → Run. 여러 번 실행해도 괜찮아요.
-- =====================================================================

-- 1. 다시 알린 시각 (지금 받는 사람에게 알렸는지 확인하는 칸)
alter table public.questions add column if not exists reminded_at timestamptz;

-- 2. 3일째 다시 알리기
create or replace function public.remind_unanswered_questions() returns int
language plpgsql security definer set search_path = public as $$
declare
  q record;
  n int := 0;
  site text := 'https://hank-theta.vercel.app/';
begin
  for q in
    select qq.id, qq.title, qq.to_id
    from questions qq
    where qq.kind = 'private' and not qq.hidden and qq.to_id is not null
      and qq.assigned_at < now() - interval '3 days'
      and qq.assigned_at > now() - interval '7 days'
      and (qq.reminded_at is null or qq.reminded_at < qq.assigned_at)
      and not public.is_gone(qq.to_id)
      and not exists (select 1 from answers a where a.question_id = qq.id and not a.hidden)
  loop
    perform public.queue_member_mail(q.to_id, 'private_reminder', '1:1 질문이 답을 기다리고 있어요',
      '질문: ' || q.title
        || E'\n3일 전에 받은 1:1 질문에 아직 답이 없어요. 한 줄이라도 답해 주시면 후배에게 큰 도움이 돼요.'
        || E'\n받은 지 7일이 지나면 다른 졸업생에게 넘어가요.',
      site || 'question.html?id=' || q.id);
    update questions set reminded_at = now() where id = q.id;
    n := n + 1;
  end loop;
  return n;
end $$;
revoke execute on function public.remind_unanswered_questions() from public, anon, authenticated;

-- 3. 매시간 30분에 자동으로 (Supabase의 pg_cron, 10번째 SQL에서 켠 것과 같아요)
do $$
begin
  begin
    create extension if not exists pg_cron;
  exception when others then
    raise notice 'pg_cron을 켤 수 없어요: %. Database → Extensions에서 pg_cron을 켠 뒤 이 SQL을 다시 실행해 주세요.', sqlerrm;
    return;
  end;
  perform cron.unschedule(jobid) from cron.job where jobname = 'hank-remind';
  perform cron.schedule('hank-remind', '30 * * * *', 'select public.remind_unanswered_questions()');
  raise notice '3일째 다시 알리기를 매시간 30분에 자동으로 돌려요.';
end $$;

notify pgrst, 'reload schema';
-- 끝! "Success" 가 나오면 성공이에요.
-- 확인: Integrations(또는 Database) → Cron 에 hank-remind 작업이 보이면 돼요.
