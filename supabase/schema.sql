-- =====================================================================
--  Hank 데이터베이스 만들기 (Supabase)
--  사용법: Supabase 왼쪽 메뉴 SQL Editor → 이 파일 내용을 전부 붙여넣기 → Run
--  한 번만 실행하면 돼요. (두 번 실행하면 "already exists" 오류가 나요. 그건 이미 만들어졌다는 뜻이에요.)
--
--  만들어지는 표
--   profiles        회원 공개 정보 (닉네임, 재학/졸업, 관심 직무 …) → 회원 누구나 볼 수 있어요
--   private_info    실명·학번·전화번호·회사 → 본인과 진로국(admin)·교수님(professor)만
--   questions       질문 (공개 게시판 + 비공개 질문)
--   question_owners 질문을 쓴 사람 (익명 질문도 진로국은 알 수 있게 따로 보관)
--   answers         답변
--   favorites       관심 선배
--   reports         신고 → 진로국·교수님만
--   banned_students 방출(재가입 금지) 학번 → 진로국·교수님만
-- =====================================================================


-- ---------------------------------------------------------------------
-- 1. 회원 공개 정보
-- ---------------------------------------------------------------------
create table public.profiles (
  id              uuid primary key references auth.users (id) on delete cascade,
  nickname        text not null unique check (char_length(nickname) between 1 and 20),
  type            text not null check (type in ('student', 'alumni')),          -- 재학생 / 졸업생
  role            text not null default 'member'
                  check (role in ('member', 'admin', 'professor')),             -- 일반 / 진로국 / 교수님
  grade           text,                                                         -- 재학생: 학년
  grad_year       int,                                                          -- 졸업생: 졸업 연도
  job             text,                                                         -- 졸업생: 지금 직무
  topics          text,                                                         -- 졸업생: 답해 줄 수 있는 주제
  jobs            text[] not null default '{}',                                 -- 관심(거쳐 온) 직무
  fields          text[] not null default '{}',                                 -- 관심 분야
  certs           text[] not null default '{}',                                 -- 자격증
  careers         text[] not null default '{}',                                 -- 경력
  cert_text       text,                                                         -- 자격증 줄글
  career_text     text,                                                         -- 경력 줄글
  keywords        text[] not null default '{}',                                 -- 줄글에서 찾은 키워드
  cert_keywords   text[] not null default '{}',
  career_keywords text[] not null default '{}',
  banned          boolean not null default false,                               -- 방출 여부
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- 2. 실명 정보 (본인 + 진로국·교수님만)
-- ---------------------------------------------------------------------
create table public.private_info (
  id         uuid primary key references public.profiles (id) on delete cascade,
  name       text not null,
  student_id text not null unique,
  phone      text not null,
  company    text,                                    -- 졸업생 회사·기관 이름
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- 3. 방출(재가입 금지) 학번
-- ---------------------------------------------------------------------
create table public.banned_students (
  student_id text primary key,
  nickname   text,
  name       text,
  phone      text,
  reason     text,
  banned_at  timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- 4. 질문 · 답변
-- ---------------------------------------------------------------------
create table public.questions (
  id          bigint generated always as identity primary key,
  author_id   uuid references public.profiles (id) on delete set null,   -- 익명 질문이면 비어 있어요
  tag         text not null,
  title       text not null check (char_length(title) between 1 and 200),
  body        text not null default '',
  anon        boolean not null default false,
  kind        text not null default 'public' check (kind in ('public', 'private')),
  to_id       uuid references public.profiles (id) on delete set null,   -- 비공개 질문을 받은 선배
  assigned_at timestamptz not null default now(),                         -- 선배에게 배정된 시각 (7일 재배정용)
  hidden      boolean not null default false,                             -- 진로국이 숨김
  created_at  timestamptz not null default now()
);

create table public.question_owners (
  question_id bigint primary key references public.questions (id) on delete cascade,
  owner_id    uuid not null references public.profiles (id) on delete cascade
);

create table public.answers (
  id          bigint generated always as identity primary key,
  question_id bigint not null references public.questions (id) on delete cascade,
  author_id   uuid not null references public.profiles (id) on delete cascade,
  body        text not null check (char_length(body) between 1 and 3000),
  hidden      boolean not null default false,       -- 자동 감지·진로국이 숨김
  created_at  timestamptz not null default now()
);
create index answers_question_idx on public.answers (question_id);

-- ---------------------------------------------------------------------
-- 5. 관심 선배
-- ---------------------------------------------------------------------
create table public.favorites (
  user_id    uuid not null references public.profiles (id) on delete cascade,
  senior_id  uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, senior_id)
);

-- ---------------------------------------------------------------------
-- 6. 신고
-- ---------------------------------------------------------------------
create table public.reports (
  id          bigint generated always as identity primary key,
  reporter_id uuid default auth.uid() references public.profiles (id) on delete set null,
  target_id   uuid references public.profiles (id) on delete cascade,     -- 신고당한 사람
  question_id bigint references public.questions (id) on delete cascade,
  answer_id   bigint references public.answers (id) on delete cascade,
  text        text,                                                       -- 신고된 글 내용
  reason      text not null,
  auto        boolean not null default false,                             -- 자동 감지
  status      text not null default 'new' check (status in ('new', 'ok', 'hidden', 'banned')),
  created_at  timestamptz not null default now()
);


-- =====================================================================
-- 도우미 함수
-- =====================================================================

-- 지금 로그인한 사람이 진로국·교수님인가요?
create function public.is_staff() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and role in ('admin', 'professor') and not banned);
$$;

-- 지금 로그인한 사람이 방출되지 않은 회원인가요?
create function public.is_active_member() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and not banned);
$$;

-- 이 사람이 방출됐나요?
create function public.is_banned(uid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select banned from profiles where id = uid), false);
$$;

-- 회원이 스스로 role(권한)과 banned(방출)를 바꾸지 못하게 막아요
create function public.protect_profile() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.updated_at := now();
  -- SQL Editor(관리자 화면)에서 바꾸거나 진로국·교수님이 바꾸는 건 허용
  if auth.uid() is null or public.is_staff() then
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
create trigger profiles_protect before insert or update on public.profiles
  for each row execute function public.protect_profile();

-- 방출된 학번은 가입할 수 없어요
create function public.block_banned_signup() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from banned_students where student_id = trim(new.student_id)) then
    raise exception 'BANNED_STUDENT_ID';
  end if;
  new.student_id := trim(new.student_id);
  return new;
end $$;
create trigger private_info_block_banned before insert or update of student_id on public.private_info
  for each row execute function public.block_banned_signup();

-- 가입 화면에서 미리 확인: 'ok' | 'banned' | 'student_id_taken' | 'nickname_taken'
create function public.signup_check(p_student_id text, p_nickname text) returns text
language sql stable security definer set search_path = public as $$
  select case
    when exists (select 1 from banned_students where student_id = trim(p_student_id)) then 'banned'
    when exists (select 1 from private_info where student_id = trim(p_student_id)) then 'student_id_taken'
    when exists (select 1 from profiles where nickname = trim(p_nickname)) then 'nickname_taken'
    else 'ok' end;
$$;

-- 나와 실(겹치는 키워드)이 가장 많이 이어진 선배 찾기
create function public.best_senior_for(uid uuid, exclude uuid default null) returns uuid
language sql stable security definer set search_path = public as $$
  select p.id
  from profiles p, profiles me
  where me.id = uid and p.type = 'alumni' and not p.banned and p.id <> uid
    and (exclude is null or p.id <> exclude)
  order by (
    select count(*) from unnest(p.jobs || p.fields || p.certs || p.careers || p.keywords
                                || p.cert_keywords || p.career_keywords) t
    where t = any (me.jobs || me.fields || me.certs || me.careers || me.keywords
                   || me.cert_keywords || me.career_keywords)
  ) desc, random()
  limit 1;
$$;

-- 질문 올리기 (사이트에서는 이 함수로 질문을 올려요). 새 질문 번호를 돌려줘요.
create function public.ask_question(
  p_tag text, p_title text, p_body text default '', p_anon boolean default false,
  p_kind text default 'public', p_to uuid default null
) returns bigint
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  target uuid := p_to;
  new_id bigint;
begin
  if uid is null or not public.is_active_member() then
    raise exception 'NOT_ALLOWED';
  end if;
  if p_kind = 'private' and target is null then
    target := public.best_senior_for(uid);
  end if;
  if p_kind = 'public' then target := null; end if;

  insert into questions (author_id, tag, title, body, anon, kind, to_id)
  values (case when p_anon then null else uid end, p_tag, trim(p_title), coalesce(trim(p_body), ''),
          p_anon, p_kind, target)
  returning id into new_id;

  insert into question_owners (question_id, owner_id) values (new_id, uid);
  return new_id;
end $$;

-- 7일 동안 답이 없는 비공개 질문을 다른 선배에게 넘겨요 (자동 실행은 가이드 참고)
create function public.reassign_stale_questions() returns int
language plpgsql security definer set search_path = public as $$
declare
  q record;
  n int := 0;
begin
  for q in
    select qq.id, qq.to_id, o.owner_id from questions qq join question_owners o on o.question_id = qq.id
    where qq.kind = 'private' and not qq.hidden and qq.assigned_at < now() - interval '7 days'
      and not exists (select 1 from answers a where a.question_id = qq.id and not a.hidden)
  loop
    update questions set to_id = public.best_senior_for(q.owner_id, q.to_id), assigned_at = now() where id = q.id;
    n := n + 1;
  end loop;
  return n;
end $$;

-- 진로국·교수님: 회원 방출 / 방출 취소
create function public.ban_member(p_target uuid, p_reason text default null) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_staff() then raise exception 'NOT_ALLOWED'; end if;
  update profiles set banned = true where id = p_target;
  insert into banned_students (student_id, nickname, name, phone, reason)
    select pi.student_id, p.nickname, pi.name, pi.phone, p_reason
    from private_info pi join profiles p on p.id = pi.id where pi.id = p_target
  on conflict (student_id) do nothing;
end $$;

create function public.unban_member(p_target uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_staff() then raise exception 'NOT_ALLOWED'; end if;
  update profiles set banned = false where id = p_target;
  delete from banned_students where student_id = (select student_id from private_info where id = p_target);
end $$;


-- =====================================================================
-- 보안 규칙 (RLS: 누가 무엇을 볼 수 있는지)
-- =====================================================================
alter table public.profiles        enable row level security;
alter table public.private_info    enable row level security;
alter table public.banned_students enable row level security;
alter table public.questions       enable row level security;
alter table public.question_owners enable row level security;
alter table public.answers         enable row level security;
alter table public.favorites       enable row level security;
alter table public.reports         enable row level security;

-- 회원 공개 정보: 로그인한 회원은 닉네임·관심사 등을 볼 수 있어요 (방출된 회원은 숨김)
create policy "회원 정보 보기" on public.profiles for select to authenticated
  using (not banned or id = auth.uid() or public.is_staff());
create policy "내 정보 만들기" on public.profiles for insert to authenticated
  with check (id = auth.uid());
create policy "내 정보 고치기" on public.profiles for update to authenticated
  using (id = auth.uid() or public.is_staff()) with check (id = auth.uid() or public.is_staff());
create policy "진로국 회원 삭제" on public.profiles for delete to authenticated
  using (public.is_staff());

-- 실명·학번·전화번호: 본인과 진로국·교수님만
create policy "실명 보기" on public.private_info for select to authenticated
  using (id = auth.uid() or public.is_staff());
create policy "실명 등록" on public.private_info for insert to authenticated
  with check (id = auth.uid());
create policy "실명 고치기" on public.private_info for update to authenticated
  using (id = auth.uid() or public.is_staff()) with check (id = auth.uid() or public.is_staff());

-- 방출 목록: 진로국·교수님만
create policy "방출 목록 관리" on public.banned_students for all to authenticated
  using (public.is_staff()) with check (public.is_staff());

-- 질문: 공개 질문은 모두, 비공개 질문은 쓴 사람·받은 선배·진로국만
create policy "질문 보기" on public.questions for select to authenticated
  using (
    public.is_staff()
    or (kind = 'public' and not hidden)
    or to_id = auth.uid()
    or exists (select 1 from public.question_owners o where o.question_id = id and o.owner_id = auth.uid())
  );
create policy "진로국 질문 숨김" on public.questions for update to authenticated
  using (public.is_staff()) with check (public.is_staff());
create policy "질문 삭제" on public.questions for delete to authenticated
  using (public.is_staff()
         or exists (select 1 from public.question_owners o where o.question_id = id and o.owner_id = auth.uid()));

-- 질문 쓴 사람 기록: 본인과 진로국만 (익명 질문도 진로국은 누가 썼는지 알 수 있어요)
create policy "내 질문 기록 보기" on public.question_owners for select to authenticated
  using (owner_id = auth.uid() or public.is_staff());

-- 답변: 볼 수 있는 질문의 답변만. 숨긴 답변·방출된 사람의 답변은 본인·진로국만 봐요
create policy "답변 보기" on public.answers for select to authenticated
  using (
    exists (select 1 from public.questions q where q.id = question_id)
    and (public.is_staff() or author_id = auth.uid() or (not hidden and not public.is_banned(author_id)))
  );
create policy "답변 쓰기" on public.answers for insert to authenticated
  with check (
    author_id = auth.uid() and public.is_active_member()
    and exists (select 1 from public.questions q where q.id = question_id
                and (q.kind = 'public' or q.to_id = auth.uid() or public.is_staff()))
  );
create policy "진로국 답변 숨김" on public.answers for update to authenticated
  using (public.is_staff()) with check (public.is_staff());
create policy "답변 삭제" on public.answers for delete to authenticated
  using (author_id = auth.uid() or public.is_staff());

-- 관심 선배: 나만
create policy "내 관심 선배" on public.favorites for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- 신고: 누구나 신고할 수 있고, 보고 처리하는 건 진로국·교수님만
create policy "신고하기" on public.reports for insert to authenticated
  with check (reporter_id = auth.uid() and status = 'new' and public.is_active_member());
create policy "신고 보기" on public.reports for select to authenticated
  using (public.is_staff());
create policy "신고 처리" on public.reports for update to authenticated
  using (public.is_staff()) with check (public.is_staff());
create policy "신고 삭제" on public.reports for delete to authenticated
  using (public.is_staff());

-- 로그인하지 않은 방문자는 가입 확인 함수만 쓸 수 있어요
revoke execute on function public.reassign_stale_questions() from public, anon, authenticated;
revoke execute on function public.best_senior_for(uuid, uuid) from public, anon, authenticated;
revoke execute on function public.ask_question(text, text, text, boolean, text, uuid) from public, anon;
revoke execute on function public.ban_member(uuid, text) from public, anon;
revoke execute on function public.unban_member(uuid) from public, anon;
grant execute on function public.signup_check(text, text) to anon, authenticated;

-- 사이트(로그인한 회원)가 표를 쓸 수 있게 열어 줘요. 실제로 무엇을 볼 수 있는지는 위 보안 규칙이 정해요.
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;
grant execute on function public.signup_check(text, text) to anon, authenticated;
grant execute on function public.ask_question(text, text, text, boolean, text, uuid) to authenticated;
grant execute on function public.ban_member(uuid, text) to authenticated;
grant execute on function public.unban_member(uuid) to authenticated;
grant execute on function public.is_staff() to authenticated;
grant execute on function public.is_active_member() to authenticated;
grant execute on function public.is_banned(uuid) to authenticated;

-- 끝! "Success. No rows returned" 가 나오면 성공이에요.
