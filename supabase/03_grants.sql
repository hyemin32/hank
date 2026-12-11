-- =====================================================================
--  Hank 권한 고치기 (permission denied 오류가 날 때)
--  새 Supabase 프로젝트는 새로 만든 표를 사이트에서 쓸 수 있게 자동으로 열어 주지 않아요.
--  아래를 SQL Editor에 붙여넣고 Run 하면 열려요. 누가 무엇을 보는지는 여전히 보안 규칙(RLS)이 지켜요.
-- =====================================================================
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
