-- =====================================================================
--  Hank 4번째 SQL: 관리자(교수님·조교·진로국) 계정, 접속 기록, 개인정보 동의, 방출 보강
--  SQL Editor → 붙여넣기 → Run. 한 번만 실행해요.
--
--  관리자 화면 규칙
--   · 교수님·조교: 사이트에서 "관리자 가입" → 이메일 인증 → 진로국이 승인하면 사용
--   · 진로국: 공용 이메일 계정 1개 (Supabase에서 직접 만들고 아래 맨 끝 SQL로 지정)
--   · 관리자는 로그인할 때마다 ① 이메일 인증번호 ② 접속한 사람 이름 ③ 개인정보 보호 서약 체크를 해야
--     학생 실명·연락처를 볼 수 있어요. 매 접속은 staff_access_log 에 기록돼요.
-- =====================================================================

-- 1. 개인정보 동의 시각
alter table public.profiles add column if not exists privacy_agreed_at timestamptz;

-- 2. 관리자 계정
create table if not exists public.staff (
  id                uuid primary key references auth.users (id) on delete cascade,
  email             text,
  name              text not null default '',
  phone             text,
  role              text not null check (role in ('career', 'professor', 'assistant')),  -- 진로국 / 교수님 / 조교
  approved          boolean not null default false,
  privacy_agreed_at timestamptz,
  created_at        timestamptz not null default now(),
  approved_at       timestamptz
);

-- 3. 관리자 접속 기록 (개인정보 유출 사고 대비)
create table if not exists public.staff_access_log (
  id            bigint generated always as identity primary key,
  staff_id      uuid references public.staff (id) on delete set null,
  email         text,
  role          text,
  operator_name text not null,          -- 실제로 접속한 사람 이름 (진로국 공용 계정이면 그날 접속한 사람)
  session_id    text,
  user_agent    text,
  created_at    timestamptz not null default now()
);

-- 4. "관리자 권한" 판단을 새 규칙으로 바꿔요
--    승인된 관리자 + 이번 로그인(세션)에서 이메일 인증·서약을 마친 경우에만 true
create or replace function public.is_staff() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from staff s where s.id = auth.uid() and s.approved)
     and exists (select 1 from staff_access_log l
                 where l.staff_id = auth.uid() and l.session_id = (auth.jwt() ->> 'session_id'));
$$;

-- 진로국(방출·관리자 승인 권한)인가요?
create or replace function public.is_career() returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_staff() and exists (select 1 from staff where id = auth.uid() and role = 'career');
$$;

-- 내 관리자 상태: 'none' | 'pending'(승인 대기) | 'need_checkin'(이번 접속 인증 필요) | 'active'
create or replace function public.staff_status() returns text
language sql stable security definer set search_path = public as $$
  select case
    when not exists (select 1 from staff where id = auth.uid()) then 'none'
    when not (select approved from staff where id = auth.uid()) then 'pending'
    when public.is_staff() then 'active'
    else 'need_checkin' end;
$$;

-- 교수님·조교 가입 (이메일 인증을 마친 뒤 호출)
create or replace function public.staff_register(p_name text, p_phone text, p_role text, p_agree boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'NOT_ALLOWED'; end if;
  if p_role not in ('professor', 'assistant') then raise exception 'BAD_ROLE'; end if;
  if not coalesce(p_agree, false) then raise exception 'NEED_AGREE'; end if;
  if exists (select 1 from profiles where id = auth.uid()) then raise exception 'ALREADY_MEMBER'; end if;
  insert into staff (id, email, name, phone, role, privacy_agreed_at)
  values (auth.uid(), auth.jwt() ->> 'email', trim(p_name), regexp_replace(coalesce(p_phone, ''), '\D', '', 'g'), p_role, now())
  on conflict (id) do nothing;
end $$;

-- 관리자 접속 확인: 이메일 인증번호로 로그인한 세션에서만, 이름과 서약을 받아 기록해요
create or replace function public.staff_checkin(p_operator_name text, p_agree boolean) returns void
language plpgsql security definer set search_path = public as $$
declare
  s record;
begin
  select * into s from staff where id = auth.uid() and approved;
  if s.id is null then raise exception 'NOT_STAFF'; end if;
  if not coalesce(p_agree, false) then raise exception 'NEED_AGREE'; end if;
  if coalesce(trim(p_operator_name), '') = '' then raise exception 'NEED_NAME'; end if;
  if not exists (select 1 from jsonb_array_elements(coalesce(auth.jwt() -> 'amr', '[]'::jsonb)) a
                 where a ->> 'method' in ('otp', 'magiclink', 'email/signup')) then
    raise exception 'NEED_EMAIL_CODE';
  end if;
  insert into staff_access_log (staff_id, email, role, operator_name, session_id, user_agent)
  values (s.id, s.email, s.role, trim(p_operator_name), auth.jwt() ->> 'session_id',
          left(coalesce(current_setting('request.headers', true)::json ->> 'user-agent', ''), 300));
end $$;

-- 5. 방출: 진로국만. 학번과 전화번호를 모두 막아요
create or replace function public.ban_member(p_target uuid, p_reason text default null) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_career() then raise exception 'NOT_ALLOWED'; end if;
  update profiles set banned = true where id = p_target;
  insert into banned_students (student_id, nickname, name, phone, reason)
    select pi.student_id, p.nickname, pi.name, regexp_replace(pi.phone, '\D', '', 'g'), p_reason
    from private_info pi join profiles p on p.id = pi.id where pi.id = p_target
  on conflict (student_id) do nothing;
end $$;

create or replace function public.unban_member(p_target uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_career() then raise exception 'NOT_ALLOWED'; end if;
  update profiles set banned = false where id = p_target;
  delete from banned_students where student_id = (select student_id from private_info where id = p_target);
end $$;

-- 방출된 학번 또는 전화번호로는 가입할 수 없어요
create or replace function public.block_banned_signup() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.student_id := trim(new.student_id);
  if exists (select 1 from banned_students b
             where b.student_id = new.student_id
                or (b.phone <> '' and regexp_replace(b.phone, '\D', '', 'g') = regexp_replace(coalesce(new.phone, ''), '\D', '', 'g'))) then
    raise exception 'BANNED_STUDENT_ID';
  end if;
  return new;
end $$;
drop trigger if exists private_info_block_banned on public.private_info;
create trigger private_info_block_banned before insert or update of student_id, phone on public.private_info
  for each row execute function public.block_banned_signup();

drop function if exists public.signup_check(text, text);
create or replace function public.signup_check(p_student_id text, p_nickname text, p_phone text default null) returns text
language sql stable security definer set search_path = public as $$
  select case
    when exists (select 1 from banned_students b where b.student_id = trim(p_student_id)
                 or (p_phone is not null and b.phone <> ''
                     and regexp_replace(b.phone, '\D', '', 'g') = regexp_replace(p_phone, '\D', '', 'g'))) then 'banned'
    when exists (select 1 from private_info where student_id = trim(p_student_id)) then 'student_id_taken'
    when exists (select 1 from profiles where nickname = trim(p_nickname)) then 'nickname_taken'
    else 'ok' end;
$$;

-- 진로국이 비공개 질문을 다른 선배에게 넘기기
create or replace function public.reassign_question(p_id bigint) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  q record;
  target uuid;
begin
  if not public.is_staff() then raise exception 'NOT_ALLOWED'; end if;
  select qq.id, qq.to_id, o.owner_id into q
    from questions qq join question_owners o on o.question_id = qq.id where qq.id = p_id;
  if q.id is null then return null; end if;
  target := public.best_senior_for(q.owner_id, q.to_id);
  update questions set to_id = target, assigned_at = now() where id = p_id;
  return target;
end $$;

-- 6. 보안 규칙
alter table public.staff enable row level security;
alter table public.staff_access_log enable row level security;

drop policy if exists "관리자 보기" on public.staff;
create policy "관리자 보기" on public.staff for select to authenticated
  using (id = auth.uid() or public.is_staff());
drop policy if exists "진로국 관리자 승인" on public.staff;
create policy "진로국 관리자 승인" on public.staff for update to authenticated
  using (public.is_career()) with check (public.is_career());
drop policy if exists "진로국 관리자 삭제" on public.staff;
create policy "진로국 관리자 삭제" on public.staff for delete to authenticated
  using (public.is_career() and id <> auth.uid());
drop policy if exists "접속 기록 보기" on public.staff_access_log;
create policy "접속 기록 보기" on public.staff_access_log for select to authenticated
  using (public.is_career());

-- 7. 사이트에서 쓸 수 있게 열기
grant select, update, delete on public.staff to authenticated;
grant select on public.staff_access_log to authenticated;
grant execute on function public.is_staff() to authenticated;
grant execute on function public.is_career() to authenticated;
grant execute on function public.staff_status() to authenticated;
grant execute on function public.staff_register(text, text, text, boolean) to authenticated;
grant execute on function public.staff_checkin(text, boolean) to authenticated;
grant execute on function public.ban_member(uuid, text) to authenticated;
grant execute on function public.unban_member(uuid) to authenticated;
grant execute on function public.reassign_question(bigint) to authenticated;
grant execute on function public.signup_check(text, text, text) to anon, authenticated;
revoke execute on function public.staff_register(text, text, text, boolean) from anon;
revoke execute on function public.staff_checkin(text, boolean) from anon;

-- 사이트가 새 표·칸을 바로 알아보도록 새로고침
notify pgrst, 'reload schema';

-- 끝! "Success. No rows returned" 가 나오면 성공이에요.
-- (진로국 계정 지정은 가이드의 안내대로 따로 한 줄 실행해요)
