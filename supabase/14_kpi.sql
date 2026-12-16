-- =====================================================================
-- 14. 관리자 '성과 지표(KPI)' 화면용 접속 기록 (12-16)
--   가입자 수, 질문 대비 답변율, 평균 답변 소요 시간은 이미 있는 기록
--   (profiles, questions, answers)으로 계산해요.
--   월간 활성 이용자(MAU)와 재방문율은 '언제 들어왔는지' 기록이 있어야 해서
--   이 표를 새로 만들어요. 이 SQL을 실행한 날부터 집계돼요.
--   한 회원이 하루에 여러 번 들어와도 하루 한 줄만 남아요 (날짜만, 시각·기기 정보는 남기지 않아요).
-- =====================================================================

create table if not exists public.visits (
  member_id uuid not null references public.profiles (id) on delete cascade,
  day       date not null,
  primary key (member_id, day)
);
alter table public.visits enable row level security;
-- 표를 직접 읽거나 쓰는 권한은 주지 않아요. 아래 두 함수로만 써요.

-- 회원이 사이트를 열면 하루 한 번 기록 (한국 날짜 기준)
create or replace function public.log_visit() returns void
language sql security definer set search_path = public as $$
  insert into visits (member_id, day)
  select auth.uid(), (now() at time zone 'Asia/Seoul')::date
  where exists (select 1 from profiles where id = auth.uid())
  on conflict do nothing;
$$;
grant execute on function public.log_visit() to authenticated;

-- 관리자: 접속 지표 (MAU, 재방문율, 월별 방문자). 관리자만 볼 수 있어요.
create or replace function public.visit_stats() returns json
language plpgsql security definer set search_path = public as $$
declare
  today date := (now() at time zone 'Asia/Seoul')::date;
  result json;
begin
  if not public.is_staff() then raise exception 'NOT_ALLOWED'; end if;
  with recent as (
    select member_id, count(*) as days
    from visits v join profiles p on p.id = v.member_id
    where v.day > today - 30 and not p.banned and p.withdrawn_at is null
    group by member_id
  )
  select json_build_object(
    'since',   (select min(day) from visits),
    'mau',     (select count(*) from recent),
    'revisit', (select count(*) from recent where days >= 2),
    'months',  coalesce((
      select json_agg(json_build_object('month', to_char(m, 'YYYY-MM'), 'active', n) order by m)
      from (select date_trunc('month', day)::date as m, count(distinct member_id) as n from visits group by 1) t
    ), '[]'::json)
  ) into result;
  return result;
end;
$$;
grant execute on function public.visit_stats() to authenticated;
