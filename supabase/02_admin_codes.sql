-- =====================================================================
--  Hank 2번째 SQL: 관리자 코드 + 관리자 기능
--  schema.sql 을 실행한 뒤에 한 번 실행해요. (SQL Editor → 붙여넣기 → Run)
--  실행하면 아래 결과 칸에 "진로국 코드"와 "교수님 코드"가 나와요.
--  그 코드를 진로국·교수님 역할을 할 사람에게만 알려 주세요.
--  (코드는 나중에도 Table Editor → staff_codes 에서 다시 볼 수 있어요)
-- =====================================================================

-- 관리자 코드 보관함 (사이트에서는 아무도 직접 못 봐요)
create table public.staff_codes (
  code text primary key,
  role text not null check (role in ('admin', 'professor'))
);
alter table public.staff_codes enable row level security;

insert into public.staff_codes (code, role) values
  ('HANK-' || upper(substr(md5(random()::text || clock_timestamp()::text), 1, 6)), 'admin'),
  ('HANK-' || upper(substr(md5(random()::text || clock_timestamp()::text), 1, 6)), 'professor');

-- 권한 보호 규칙: 관리자 코드로 바꾸는 경우도 허용하도록 고쳐요
create or replace function public.protect_profile() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.updated_at := now();
  if auth.uid() is null or public.is_staff() or current_setting('hank.claim', true) = '1' then
    return new;
  end if;
  if tg_op = 'INSERT' then
    new.role := 'member';
    new.banned := false;
  else
    new.role := old.role;
    new.banned := old.banned;
  end if;
  return new;
end $$;

-- 관리자 코드 입력: 맞으면 내 계정이 진로국(admin) 또는 교수님(professor)이 돼요
create or replace function public.claim_staff(p_code text) returns text
language plpgsql security definer set search_path = public as $$
declare
  r text;
begin
  if auth.uid() is null or not public.is_active_member() then raise exception 'NOT_ALLOWED'; end if;
  select role into r from staff_codes where code = upper(trim(p_code));
  if r is null then return 'wrong'; end if;
  perform set_config('hank.claim', '1', true);
  update profiles set role = r where id = auth.uid();
  perform set_config('hank.claim', '0', true);
  return r;
end $$;
revoke execute on function public.claim_staff(text) from public, anon;

-- 방출은 진로국(admin)만 할 수 있어요
create or replace function public.ban_member(p_target uuid, p_reason text default null) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from profiles where id = auth.uid() and role = 'admin' and not banned) then
    raise exception 'NOT_ALLOWED';
  end if;
  update profiles set banned = true where id = p_target;
  insert into banned_students (student_id, nickname, name, phone, reason)
    select pi.student_id, p.nickname, pi.name, pi.phone, p_reason
    from private_info pi join profiles p on p.id = pi.id where pi.id = p_target
  on conflict (student_id) do nothing;
end $$;

create or replace function public.unban_member(p_target uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from profiles where id = auth.uid() and role = 'admin' and not banned) then
    raise exception 'NOT_ALLOWED';
  end if;
  update profiles set banned = false where id = p_target;
  delete from banned_students where student_id = (select student_id from private_info where id = p_target);
end $$;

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
revoke execute on function public.reassign_question(bigint) from public, anon;

-- 결과 칸에 코드 보여 주기
select role as "역할 (admin=진로국, professor=교수님)", code as "관리자 코드" from public.staff_codes;
