-- =====================================================================
--  Hank 6번째 SQL: 탈퇴(2년 보관 후 삭제), 방출·탈퇴 회원의 Q&A 남기기,
--                  재학생·졸업생 모두 질문·답변, 학번(입학 연도) 표시,
--                  7일 미답변 질문 무작위 재배정, 개선 건의함, 진로국 메일 알림 대기열
--  SQL Editor → 붙여넣기 → Run. 여러 번 실행해도 괜찮아요.
-- =====================================================================

-- 1. 새 칸: 탈퇴한 시각, 입학 연도(예: 2019 → 화면에 '19학번')
alter table public.profiles add column if not exists withdrawn_at timestamptz;
alter table public.profiles add column if not exists entry_year smallint;

-- 2. 지금 Hank를 쓰는 회원인가요? (방출·탈퇴하지 않은 회원)
create or replace function public.is_active_member() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and not banned and withdrawn_at is null);
$$;
-- 방출됐거나 탈퇴한 회원인가요?
create or replace function public.is_gone(uid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select banned or withdrawn_at is not null from profiles where id = uid), true);
$$;

-- 3. 회원 정보: 방출·탈퇴한 사람의 프로필은 다른 회원에게 안 보여요 (진로국·교수님·조교는 보여요)
drop policy if exists "회원 정보 보기" on public.profiles;
create policy "회원 정보 보기" on public.profiles for select to authenticated
  using ((not banned and withdrawn_at is null) or id = auth.uid() or public.is_staff());

-- 4. 답변: 방출·탈퇴한 사람이 쓴 답변도 남겨 둬요. 신고로 숨긴 답변만 안 보여요
drop policy if exists "답변 보기" on public.answers;
create policy "답변 보기" on public.answers for select to authenticated
  using (
    exists (select 1 from public.questions q where q.id = question_id)
    and (public.is_staff() or author_id = auth.uid() or not hidden)
  );
-- 공개 질문에는 재학생·졸업생 누구나 답할 수 있어요 (비공개 질문은 받은 사람만)
drop policy if exists "답변 쓰기" on public.answers;
create policy "답변 쓰기" on public.answers for insert to authenticated
  with check (
    author_id = auth.uid() and public.is_active_member()
    and exists (select 1 from public.questions q where q.id = question_id
                and (q.kind = 'public' or q.to_id = auth.uid() or public.is_staff()))
  );

-- 진로 타래 사례: 방출·탈퇴한 사람의 사례는 숨겨요
drop policy if exists "사례 보기" on public.career_cases;
create policy "사례 보기" on public.career_cases for select to authenticated
  using (public.is_staff() or not public.is_gone(author_id));
drop policy if exists "사례 쓰기" on public.career_cases;
create policy "사례 쓰기" on public.career_cases for insert to authenticated
  with check (author_id = auth.uid() and public.is_active_member()
              and exists (select 1 from public.profiles p where p.id = auth.uid() and p.type = 'alumni'));

-- 5. 학번에서 입학 연도만 꺼내 프로필에 적어요 (학번 전체는 계속 진로국만 봐요)
create or replace function public.fill_entry_year() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.student_id ~ '^(19|20)\d{2}' then
    update profiles set entry_year = substring(new.student_id, 1, 4)::smallint where id = new.id;
  end if;
  return new;
end $$;
drop trigger if exists private_info_entry_year on public.private_info;
create trigger private_info_entry_year after insert or update of student_id on public.private_info
  for each row execute function public.fill_entry_year();
update public.profiles p set entry_year = substring(pi.student_id, 1, 4)::smallint
  from public.private_info pi where pi.id = p.id and pi.student_id ~ '^(19|20)\d{2}' and p.entry_year is null;

-- 6. 비공개 질문 받을 사람 고르기
-- 처음 보낼 때(자동): 나와 실이 가장 많이 겹치는 졸업생
create or replace function public.best_senior_for(uid uuid, exclude uuid default null) returns uuid
language sql stable security definer set search_path = public as $$
  select p.id
  from profiles p, profiles me
  where me.id = uid and p.type = 'alumni' and not p.banned and p.withdrawn_at is null and p.id <> uid
    and (exclude is null or p.id <> exclude)
  order by (
    select count(*) from unnest(p.jobs || p.fields || p.certs || p.careers || p.keywords
                                || p.cert_keywords || p.career_keywords) t
    where t = any (me.jobs || me.fields || me.certs || me.careers || me.keywords
                   || me.cert_keywords || me.career_keywords)
  ) desc, random()
  limit 1;
$$;
-- 7일 동안 답이 없을 때(재배정): 질문 직무나 질문한 사람과 키워드가 하나라도 겹치는 졸업생 중에서 무작위로.
-- 겹치는 사람이 없으면 아무 졸업생 중에서 무작위로.
create or replace function public.random_senior_for(uid uuid, exclude uuid, p_tag text) returns uuid
language sql stable security definer set search_path = public as $$
  select p.id
  from profiles p left join profiles me on me.id = uid
  where p.type = 'alumni' and not p.banned and p.withdrawn_at is null
    and p.id is distinct from uid and p.id is distinct from exclude
  order by coalesce(
    p_tag = any (p.jobs) or (p.jobs || p.fields || p.certs || p.careers || p.keywords || p.cert_keywords || p.career_keywords)
      && (me.jobs || me.fields || me.certs || me.careers || me.keywords || me.cert_keywords || me.career_keywords), false
  ) desc, random()
  limit 1;
$$;

create or replace function public.reassign_question(p_id bigint) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  q record;
  target uuid;
begin
  if not public.is_staff() then raise exception 'NOT_ALLOWED'; end if;
  select qq.id, qq.to_id, qq.tag, o.owner_id into q
    from questions qq left join question_owners o on o.question_id = qq.id where qq.id = p_id;
  if q.id is null then return null; end if;
  target := public.random_senior_for(q.owner_id, q.to_id, q.tag);
  update questions set to_id = target, assigned_at = now() where id = p_id;
  return target;
end $$;

create or replace function public.reassign_stale_questions() returns int
language plpgsql security definer set search_path = public as $$
declare
  q record;
  n int := 0;
begin
  for q in
    select qq.id, qq.to_id, qq.tag, o.owner_id from questions qq left join question_owners o on o.question_id = qq.id
    where qq.kind = 'private' and not qq.hidden
      and (qq.assigned_at < now() - interval '7 days' or qq.to_id is null or public.is_gone(qq.to_id))
      and not exists (select 1 from answers a where a.question_id = qq.id and not a.hidden)
  loop
    update questions set to_id = public.random_senior_for(q.owner_id, q.to_id, q.tag), assigned_at = now() where id = q.id;
    n := n + 1;
  end loop;
  return n;
end $$;

-- 비공개 질문 보내기: 졸업생이든 재학생이든 고른 사람에게 보낼 수 있어요 (고르지 않으면 자동으로 졸업생에게)
create or replace function public.ask_question(
  p_tag text, p_title text, p_body text default '', p_anon boolean default false,
  p_kind text default 'public', p_to uuid default null
) returns bigint
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  target uuid := p_to;
  new_id bigint;
begin
  if uid is null or not public.is_active_member() then raise exception 'NOT_ALLOWED'; end if;
  if p_kind not in ('public', 'private') then raise exception 'BAD_KIND'; end if;
  if p_kind = 'private' then
    if target is not null and (target = uid or public.is_gone(target)) then target := null; end if;
    if target is null then target := public.best_senior_for(uid); end if;
    if target is null then raise exception 'NO_SENIOR'; end if;
  else
    target := null;
  end if;
  insert into questions (author_id, tag, title, body, anon, kind, to_id)
  values (case when p_anon then null else uid end, p_tag, trim(p_title), coalesce(trim(p_body), ''), p_anon, p_kind, target)
  returning id into new_id;
  insert into question_owners (question_id, owner_id) values (new_id, uid);
  return new_id;
end $$;

-- 7. 회원 탈퇴: 다른 회원에게는 바로 안 보이고, 진로국만 2년 동안 보관한 뒤 완전히 지워요
create or replace function public.delete_my_account() returns void
language plpgsql security definer set search_path = public, auth as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then raise exception 'NOT_ALLOWED'; end if;
  update profiles set withdrawn_at = now() where id = uid;
  delete from favorites where user_id = uid or senior_id = uid;
  -- 나에게 와 있던 답 안 한 비공개 질문은 다른 선배에게 넘겨요
  update questions q set to_id = public.random_senior_for(o.owner_id, uid, q.tag), assigned_at = now()
    from question_owners o
    where o.question_id = q.id and q.to_id = uid and q.kind = 'private'
      and not exists (select 1 from answers a where a.question_id = q.id and a.author_id = uid);
  -- 다시 로그인할 수 없게 막아요
  update auth.users set banned_until = '2999-12-31' where id = uid;
  delete from auth.sessions where user_id = uid;
end $$;

-- 탈퇴한 지 2년 지난 회원은 Hank에서 완전히 지워요
create or replace function public.purge_withdrawn() returns int
language plpgsql security definer set search_path = public, auth as $$
declare n int;
begin
  with gone as (
    delete from auth.users where id in (select id from profiles where withdrawn_at < now() - interval '2 years') returning 1
  ) select count(*) into n from gone;
  return n;
end $$;

-- 관리자 화면을 열 때마다 자동으로: 7일 미답변 질문 재배정 + 2년 지난 탈퇴 정보 삭제
create or replace function public.staff_housekeeping() returns json
language plpgsql security definer set search_path = public as $$
declare a int; b int;
begin
  if not public.is_staff() then raise exception 'NOT_ALLOWED'; end if;
  a := public.reassign_stale_questions();
  b := public.purge_withdrawn();
  return json_build_object('reassigned', a, 'purged', b);
end $$;

-- 8. 개선 건의함: 누구나 써서 보내고, 진로국·교수님·조교만 봐요
create table if not exists public.suggestions (
  id         bigint generated always as identity primary key,
  author_id  uuid default auth.uid() references public.profiles (id) on delete set null,
  page       text not null default '',
  body       text not null,
  done       boolean not null default false,
  created_at timestamptz not null default now()
);
alter table public.suggestions enable row level security;
drop policy if exists "건의 보내기" on public.suggestions;
create policy "건의 보내기" on public.suggestions for insert to authenticated
  with check (author_id = auth.uid() and length(trim(body)) between 1 and 2000);
drop policy if exists "건의 보기" on public.suggestions;
create policy "건의 보기" on public.suggestions for select to authenticated using (public.is_staff());
drop policy if exists "건의 처리" on public.suggestions;
create policy "건의 처리" on public.suggestions for update to authenticated using (public.is_staff()) with check (public.is_staff());

-- 9. 진로국 메일 알림 대기열: 신고·새 가입·관리자 가입 신청·건의가 생기면 한 줄씩 쌓여요.
--    Supabase의 Database Webhook이 이 표를 보고 진로국 메일로 보내요 (가이드 참고)
create table if not exists public.career_notices (
  id         bigint generated always as identity primary key,
  kind       text not null,
  title      text not null,
  body       text not null default '',
  created_at timestamptz not null default now()
);
alter table public.career_notices enable row level security;
drop policy if exists "알림 보기" on public.career_notices;
create policy "알림 보기" on public.career_notices for select to authenticated using (public.is_staff());

create or replace function public.queue_career_notice() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_table_name = 'reports' then
    insert into career_notices (kind, title, body) values ('report',
      case when new.auto then '자동 감지된 답변이 있어요' else '새 신고가 들어왔어요' end,
      '이유: ' || coalesce(new.reason, '') || E'\n내용: ' || left(coalesce(new.text, ''), 300));
  elsif tg_table_name = 'profiles' then
    insert into career_notices (kind, title, body) values ('signup', '새 회원이 가입했어요',
      '닉네임: ' || new.nickname || E'\n구분: ' || case when new.type = 'alumni' then '졸업생' else '재학생' end);
  elsif tg_table_name = 'staff' then
    if not new.approved then
      insert into career_notices (kind, title, body) values ('staff', '관리자 가입 신청이 들어왔어요',
        '이름: ' || coalesce(new.name, '') || E'\n관리자 화면 → 관리자 계정에서 승인해 주세요.');
    end if;
  elsif tg_table_name = 'suggestions' then
    insert into career_notices (kind, title, body) values ('suggestion', '개선 건의가 들어왔어요',
      coalesce(new.page, '') || E'\n' || left(new.body, 500));
  end if;
  return new;
end $$;
drop trigger if exists reports_notice on public.reports;
create trigger reports_notice after insert on public.reports for each row execute function public.queue_career_notice();
drop trigger if exists profiles_notice on public.profiles;
create trigger profiles_notice after insert on public.profiles for each row execute function public.queue_career_notice();
drop trigger if exists staff_notice on public.staff;
create trigger staff_notice after insert on public.staff for each row execute function public.queue_career_notice();
drop trigger if exists suggestions_notice on public.suggestions;
create trigger suggestions_notice after insert on public.suggestions for each row execute function public.queue_career_notice();

-- 10. 사이트에서 쓸 수 있게 열기
grant select, insert, update on public.suggestions to authenticated;
grant select on public.career_notices to authenticated;
grant usage, select on all sequences in schema public to authenticated;
grant execute on function public.is_gone(uuid) to authenticated;
grant execute on function public.ask_question(text, text, text, boolean, text, uuid) to authenticated;
grant execute on function public.delete_my_account() to authenticated;
grant execute on function public.staff_housekeeping() to authenticated;
grant execute on function public.reassign_question(bigint) to authenticated;
revoke execute on function public.purge_withdrawn() from public, anon, authenticated;
revoke execute on function public.reassign_stale_questions() from public, anon, authenticated;
revoke execute on function public.random_senior_for(uuid, uuid, text) from public, anon, authenticated;
revoke execute on function public.best_senior_for(uuid, uuid) from public, anon, authenticated;
revoke execute on function public.delete_my_account() from anon;
revoke execute on function public.staff_housekeeping() from anon;

notify pgrst, 'reload schema';
-- 끝! "Success. No rows returned" 가 나오면 성공이에요.
