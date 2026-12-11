-- =====================================================================
--  Hank 5번째 SQL: 실타래(고마움), 진로 타래 사례, 신고된 답변 임시 숨김,
--                  회원 탈퇴, 이름·학번 잠금, 학기 초 학년 확인, 비공개 질문 배정 보강
--  SQL Editor → 붙여넣기 → Run. 여러 번 실행해도 괜찮아요.
-- =====================================================================

-- 1. 학년 확인 시각 (3월·9월 첫 평일부터 다시 물어봐요)
alter table public.profiles add column if not exists grade_checked_at timestamptz;

-- 2. 이름·학번은 본인이 못 바꿔요 (진로국·교수님·조교만)
create or replace function public.lock_private_info() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not public.is_staff() then
    new.name := old.name;
    new.student_id := old.student_id;
  end if;
  return new;
end $$;
drop trigger if exists private_info_lock on public.private_info;
create trigger private_info_lock before update on public.private_info
  for each row execute function public.lock_private_info();

-- 3. 실타래: 답변이 도움이 됐을 때 선배에게 보내는 고마움 (답변 하나에 한 번)
create table if not exists public.thanks (
  id          bigint generated always as identity primary key,
  answer_id   bigint not null references public.answers (id) on delete cascade,
  giver_id    uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  receiver_id uuid references public.profiles (id) on delete cascade,
  created_at  timestamptz not null default now(),
  unique (answer_id, giver_id)
);
create or replace function public.thanks_fill() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  select author_id into new.receiver_id from answers where id = new.answer_id;
  if new.receiver_id is null then raise exception 'NO_ANSWER'; end if;
  if new.receiver_id = new.giver_id then raise exception 'OWN_ANSWER'; end if;
  return new;
end $$;
drop trigger if exists thanks_fill on public.thanks;
create trigger thanks_fill before insert on public.thanks for each row execute function public.thanks_fill();

alter table public.thanks enable row level security;
drop policy if exists "실타래 보기" on public.thanks;
create policy "실타래 보기" on public.thanks for select to authenticated using (true);
drop policy if exists "실타래 보내기" on public.thanks;
create policy "실타래 보내기" on public.thanks for insert to authenticated
  with check (giver_id = auth.uid() and public.is_active_member()
              and exists (select 1 from public.answers a where a.id = answer_id));
drop policy if exists "실타래 취소" on public.thanks;
create policy "실타래 취소" on public.thanks for delete to authenticated using (giver_id = auth.uid());

-- 4. 진로 타래 사례: 선배 찾기에 있는 졸업생만 써요
create table if not exists public.career_cases (
  id         bigint generated always as identity primary key,
  author_id  uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  category   text not null,                         -- 공기업 / 공무원 / 사기업 / 병원·NGO·연구 / 기타
  job        text not null,
  steps      text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.career_cases enable row level security;
drop policy if exists "사례 보기" on public.career_cases;
create policy "사례 보기" on public.career_cases for select to authenticated
  using (public.is_staff() or not public.is_banned(author_id));
drop policy if exists "사례 쓰기" on public.career_cases;
create policy "사례 쓰기" on public.career_cases for insert to authenticated
  with check (author_id = auth.uid() and exists (select 1 from public.profiles p where p.id = auth.uid() and p.type = 'alumni' and not p.banned));
drop policy if exists "사례 고치기" on public.career_cases;
create policy "사례 고치기" on public.career_cases for update to authenticated
  using (author_id = auth.uid() or public.is_staff()) with check (author_id = auth.uid() or public.is_staff());
drop policy if exists "사례 지우기" on public.career_cases;
create policy "사례 지우기" on public.career_cases for delete to authenticated
  using (author_id = auth.uid() or public.is_staff());

-- 5. 신고된 답변은 바로 숨기고, 진로국이 '문제없음'을 누르면 다시 보여요
create or replace function public.report_hide_answer() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' and new.answer_id is not null then
    update answers set hidden = true where id = new.answer_id;
  elsif tg_op = 'UPDATE' and new.answer_id is not null and new.status = 'ok' then
    -- 같은 답변에 처리 안 한(또는 숨김 처리한) 다른 신고가 없을 때만 다시 공개
    if not exists (select 1 from reports r where r.answer_id = new.answer_id and r.id <> new.id and r.status in ('new', 'hidden', 'banned')) then
      update answers set hidden = false where id = new.answer_id;
    end if;
  end if;
  return new;
end $$;
drop trigger if exists reports_hide_answer on public.reports;
create trigger reports_hide_answer after insert or update of status on public.reports
  for each row execute function public.report_hide_answer();

-- 6. 비공개 질문: 받을 선배가 없으면 알려 줘요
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
    if target is not null and not exists (select 1 from profiles where id = target and type = 'alumni' and not banned and id <> uid) then
      target := null;
    end if;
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

-- 7. 회원 탈퇴: 내 계정과 내가 쓴 프로필·답변·사례가 지워져요 (방출 기록은 남아요)
create or replace function public.delete_my_account() returns void
language plpgsql security definer set search_path = public, auth as $$
begin
  if auth.uid() is null then raise exception 'NOT_ALLOWED'; end if;
  delete from auth.users where id = auth.uid();
end $$;

-- 8. 사이트에서 쓸 수 있게 열기
grant select, insert, delete on public.thanks to authenticated;
grant select, insert, update, delete on public.career_cases to authenticated;
grant usage, select on all sequences in schema public to authenticated;
grant execute on function public.ask_question(text, text, text, boolean, text, uuid) to authenticated;
grant execute on function public.delete_my_account() to authenticated;
revoke execute on function public.delete_my_account() from anon;

notify pgrst, 'reload schema';
-- 끝! "Success. No rows returned" 가 나오면 성공이에요.
