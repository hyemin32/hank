-- =====================================================================
--  Hank 8번째 SQL: 부적절한 언행·금지어 거르기 (금지어 목록 + Gemini AI)
--   1) 질문·답변을 올리는 순간, 금지어 목록에 걸리면 바로 숨기고 진로국에 자동 신고
--   2) 올라온 뒤 몇 초 안에 Gemini AI가 한 번 더 읽고, 부적절하면 숨기고 자동 신고
--      (moderate 함수 + Database Webhook. AI가 고장 나도 1번 금지어 거르기는 계속 돼요)
--   3) 숨긴 글은 다른 회원에게 "부적절한 언행·금지어 사용으로 숨겼어요"로 보여요
--   4) 진로국이 확인해서: 부적절하면 '삭제', 괜찮으면 '문제없음'(다시 게시)
--  SQL Editor → 붙여넣기 → Run. 여러 번 실행해도 괜찮아요.
-- =====================================================================

-- 1. 왜 숨겼는지 적는 칸: word(금지어) / ai(Gemini) / report(회원 신고) / staff(진로국)
alter table public.answers   add column if not exists hidden_reason text;
alter table public.questions add column if not exists hidden_reason text;

-- 신고: 질문 신고인지 답변 신고인지, 그리고 '삭제함' 상태
alter table public.reports add column if not exists target_kind text not null default 'answer';
alter table public.reports drop constraint if exists reports_status_check;
alter table public.reports add constraint reports_status_check check (status in ('new', 'ok', 'hidden', 'banned', 'deleted'));
-- 글을 지워도 신고 기록(글 내용 사본)은 남겨요
alter table public.reports drop constraint if exists reports_answer_id_fkey;
alter table public.reports add constraint reports_answer_id_fkey foreign key (answer_id) references public.answers (id) on delete set null;
alter table public.reports drop constraint if exists reports_question_id_fkey;
alter table public.reports add constraint reports_question_id_fkey foreign key (question_id) references public.questions (id) on delete set null;

-- 2. 금지어 목록 (관리자 화면 → 신고 → 금지어 설정에서 더하고 뺄 수 있어요)
create table if not exists public.banned_words (
  word     text primary key,
  added_at timestamptz not null default now()
);
insert into public.banned_words (word) values
  ('바보'), ('멍청'), ('꺼져'), ('한심'), ('병신'), ('씨발'), ('시발'), ('ㅅㅂ'), ('닥쳐'),
  ('카톡 아이디'), ('카톡id'), ('오픈채팅'), ('전화번호 알려')
on conflict do nothing;
alter table public.banned_words enable row level security;
drop policy if exists "금지어 보기" on public.banned_words;
create policy "금지어 보기" on public.banned_words for select to authenticated using (true);
drop policy if exists "금지어 관리" on public.banned_words;
create policy "금지어 관리" on public.banned_words for all to authenticated using (public.is_staff()) with check (public.is_staff());

-- 글에 들어 있는 금지어 찾기 (띄어쓰기·대소문자 무시)
create or replace function public.find_banned_words(p_text text) returns text[]
language sql stable security definer set search_path = public as $$
  select coalesce(array_agg(word order by word), '{}')
  from banned_words
  where position(lower(regexp_replace(word, '\s', '', 'g')) in lower(regexp_replace(coalesce(p_text, ''), '\s', '', 'g'))) > 0;
$$;

-- 3. 올리는 순간 금지어 검사 → 숨김
create or replace function public.hide_banned_words() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  found text[];
begin
  if tg_table_name = 'answers' then
    found := public.find_banned_words(new.body);
  else
    found := public.find_banned_words(new.title || ' ' || coalesce(new.body, ''));
  end if;
  if array_length(found, 1) > 0 then
    new.hidden := true;
    new.hidden_reason := 'word';
  end if;
  return new;
end $$;
drop trigger if exists answers_banned_words on public.answers;
create trigger answers_banned_words before insert on public.answers for each row execute function public.hide_banned_words();
drop trigger if exists questions_banned_words on public.questions;
create trigger questions_banned_words before insert on public.questions for each row execute function public.hide_banned_words();

-- 금지어로 숨긴 글은 진로국에 자동 신고 (→ 6번째 SQL 대로 진로국 메일도 가요)
create or replace function public.report_auto_hidden_answer() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.hidden_reason = 'word' and not exists (select 1 from reports where answer_id = new.id) then
    insert into reports (reporter_id, target_id, question_id, answer_id, text, reason, auto, target_kind)
    values (null, new.author_id, new.question_id, new.id, new.body,
            '자동 감지(금지어): ' || array_to_string(public.find_banned_words(new.body), ', '), true, 'answer');
  end if;
  return new;
end $$;
drop trigger if exists answers_auto_report on public.answers;
create trigger answers_auto_report after insert on public.answers for each row execute function public.report_auto_hidden_answer();

-- 질문은 쓴 사람을 알아야 해서 질문 기록(question_owners)이 생길 때 신고해요
create or replace function public.report_auto_hidden_question() returns trigger
language plpgsql security definer set search_path = public as $$
declare q record;
begin
  select * into q from questions where id = new.question_id;
  if q.hidden_reason = 'word' and not exists (select 1 from reports where question_id = q.id and target_kind = 'question') then
    insert into reports (reporter_id, target_id, question_id, text, reason, auto, target_kind)
    values (null, new.owner_id, q.id, q.title || E'\n' || coalesce(q.body, ''),
            '자동 감지(금지어): ' || array_to_string(public.find_banned_words(q.title || ' ' || coalesce(q.body, '')), ', '), true, 'question');
  end if;
  return new;
end $$;
drop trigger if exists question_owners_auto_report on public.question_owners;
create trigger question_owners_auto_report after insert on public.question_owners for each row execute function public.report_auto_hidden_question();

-- 4. 신고가 들어오면 바로 숨기고, 진로국이 '문제없음'을 누르면 다시 게시 (질문·답변 모두)
create or replace function public.report_hide_answer() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  is_q boolean := new.target_kind = 'question';
  open_left boolean;
begin
  if tg_op = 'INSERT' then
    if is_q and new.question_id is not null then
      update questions set hidden = true, hidden_reason = coalesce(hidden_reason, 'report') where id = new.question_id;
    elsif not is_q and new.answer_id is not null then
      update answers set hidden = true, hidden_reason = coalesce(hidden_reason, 'report') where id = new.answer_id;
    end if;
  elsif tg_op = 'UPDATE' and new.status = 'ok' then
    if is_q and new.question_id is not null then
      select exists (select 1 from reports r where r.question_id = new.question_id and r.target_kind = 'question' and r.id <> new.id and r.status in ('new', 'hidden', 'banned')) into open_left;
      if not open_left then update questions set hidden = false, hidden_reason = null where id = new.question_id; end if;
    elsif not is_q and new.answer_id is not null then
      select exists (select 1 from reports r where r.answer_id = new.answer_id and r.id <> new.id and r.status in ('new', 'hidden', 'banned')) into open_left;
      if not open_left then update answers set hidden = false, hidden_reason = null where id = new.answer_id; end if;
    end if;
  end if;
  return new;
end $$;
drop trigger if exists reports_hide_answer on public.reports;
create trigger reports_hide_answer after insert or update of status on public.reports
  for each row execute function public.report_hide_answer();

-- 진로국: 부적절하면 글 삭제 (신고 기록과 글 내용 사본은 남아요)
create or replace function public.moderate_delete(p_report bigint) returns void
language plpgsql security definer set search_path = public as $$
declare r record;
begin
  if not public.is_staff() then raise exception 'NOT_ALLOWED'; end if;
  select * into r from reports where id = p_report;
  if r.id is null then return; end if;
  update reports set status = 'deleted' where id = p_report;
  if r.target_kind = 'question' and r.question_id is not null then
    delete from questions where id = r.question_id;
  elsif r.answer_id is not null then
    delete from answers where id = r.answer_id;
  end if;
end $$;

-- 5. Gemini가 부적절하다고 본 글 숨기기 (moderate 함수만 불러요. 사이트에서는 못 불러요)
create or replace function public.ai_flag(p_table text, p_id bigint, p_reason text) returns void
language plpgsql security definer set search_path = public as $$
declare
  a record;
  q record;
  owner uuid;
begin
  if p_table = 'answers' then
    select * into a from answers where id = p_id;
    if a.id is null or a.hidden then return; end if;
    update answers set hidden = true, hidden_reason = 'ai' where id = p_id;
    insert into reports (reporter_id, target_id, question_id, answer_id, text, reason, auto, target_kind)
    values (null, a.author_id, a.question_id, a.id, a.body, 'AI 감지: ' || coalesce(p_reason, '부적절한 표현'), true, 'answer');
  elsif p_table = 'questions' then
    select * into q from questions where id = p_id;
    if q.id is null or q.hidden then return; end if;
    select owner_id into owner from question_owners where question_id = p_id;
    update questions set hidden = true, hidden_reason = 'ai' where id = p_id;
    insert into reports (reporter_id, target_id, question_id, text, reason, auto, target_kind)
    values (null, owner, q.id, q.title || E'\n' || coalesce(q.body, ''), 'AI 감지: ' || coalesce(p_reason, '부적절한 표현'), true, 'question');
  end if;
end $$;

-- 6. 숨긴 글 자리 표시: 내용은 빼고 "숨겼어요" 자리만 모두에게 보여 줘요
create or replace function public.hidden_stubs()
returns table (kind text, id bigint, question_id bigint, tag text, created_at timestamptz, reason text)
language sql stable security definer set search_path = public as $$
  select 'answer', a.id, a.question_id, null::text, a.created_at, coalesce(a.hidden_reason, 'staff')
  from answers a join questions q on q.id = a.question_id
  where a.hidden and auth.uid() is not null and public.is_active_member()
    and (q.kind = 'public' or q.to_id = auth.uid()
         or exists (select 1 from question_owners o where o.question_id = q.id and o.owner_id = auth.uid()))
  union all
  select 'question', q.id, q.id, q.tag, q.created_at, coalesce(q.hidden_reason, 'staff')
  from questions q
  where q.hidden and q.kind = 'public' and auth.uid() is not null and public.is_active_member();
$$;

-- 7. 권한
grant select, insert, delete on public.banned_words to authenticated;
grant execute on function public.hidden_stubs() to authenticated;
grant execute on function public.moderate_delete(bigint) to authenticated;
grant execute on function public.find_banned_words(text) to authenticated;
revoke execute on function public.ai_flag(text, bigint, text) from public, anon, authenticated;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    grant execute on function public.ai_flag(text, bigint, text) to service_role;
  end if;
end $$;
revoke execute on function public.hidden_stubs() from anon;
revoke execute on function public.moderate_delete(bigint) from anon;

notify pgrst, 'reload schema';
-- 끝! "Success. No rows returned" 가 나오면 성공이에요.
