-- =====================================================================
--  Hank 13번째 SQL
--   1) 복수전공·부전공·심화전공 (선택)
--   2) 질문 고치기·지우기: 답변이 하나도 없을 때만, 질문한 본인만
--  SQL Editor → 붙여넣기 → Run. 여러 번 실행해도 괜찮아요.
-- =====================================================================

-- 1. 전공 칸 (선택). 심화전공은 행정학과라 '했어요' 체크만 저장해요.
alter table public.profiles add column if not exists double_major   text;
alter table public.profiles add column if not exists minor          text;
alter table public.profiles add column if not exists advanced_major boolean not null default false;

-- 2. 질문 지우기 규칙 바꾸기: 본인은 답변이 하나도 없을 때만 (진로국·교수님·조교는 언제나)
drop policy if exists "질문 삭제" on public.questions;
create policy "질문 삭제" on public.questions for delete to authenticated
  using (public.is_staff()
         or (exists (select 1 from public.question_owners o where o.question_id = id and o.owner_id = auth.uid())
             and not exists (select 1 from public.answers a where a.question_id = id)));

-- 3. 질문 고치기 (제목·내용·직무 태그). 답변이 하나라도 달렸으면 못 고쳐요. (숨겨진 답변도 답변으로 세요)
create or replace function public.edit_my_question(p_id bigint, p_title text, p_body text, p_tag text default null)
returns void language plpgsql security definer set search_path = public as $$
declare
  found text[];
begin
  if auth.uid() is null or not public.is_active_member() then raise exception 'NOT_ALLOWED'; end if;
  if not exists (select 1 from question_owners where question_id = p_id and owner_id = auth.uid()) then raise exception 'NOT_OWNER'; end if;
  if exists (select 1 from answers where question_id = p_id) then raise exception 'HAS_ANSWER'; end if;
  if coalesce(trim(p_title), '') = '' then raise exception 'NEED_TITLE'; end if;
  found := public.find_banned_words(p_title || ' ' || coalesce(p_body, ''));
  if array_length(found, 1) > 0 then raise exception 'BANNED_WORD'; end if;
  update questions set title = trim(p_title), body = coalesce(trim(p_body), ''), tag = coalesce(nullif(trim(p_tag), ''), tag)
   where id = p_id;
end $$;

-- 4. 질문 지우기 (위 규칙을 한 번 더 확인하고 이유를 알려 줘요)
create or replace function public.delete_my_question(p_id bigint)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'NOT_ALLOWED'; end if;
  if not exists (select 1 from question_owners where question_id = p_id and owner_id = auth.uid()) then raise exception 'NOT_OWNER'; end if;
  if exists (select 1 from answers where question_id = p_id) then raise exception 'HAS_ANSWER'; end if;
  delete from questions where id = p_id;
end $$;

grant execute on function public.edit_my_question(bigint, text, text, text) to authenticated;
grant execute on function public.delete_my_question(bigint) to authenticated;
revoke execute on function public.edit_my_question(bigint, text, text, text) from anon;
revoke execute on function public.delete_my_question(bigint) from anon;

notify pgrst, 'reload schema';
-- 끝! "Success. No rows returned" 가 나오면 성공이에요.
