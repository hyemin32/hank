-- 09. 1:1 비공개 질문을 받은 사람이 '질문한 사람 프로필'을 볼 수 있게 (4차 피드백)
--  - 익명이 아닌 질문: 사이트가 원래 프로필 창을 그대로 보여 줘요 (이 SQL 필요 없음)
--  - 익명 질문: 닉네임·학번은 빼고 재학/졸업, 학년, 관심 직무·분야, 자격증, 경력만 보여 줘요
--  - 볼 수 있는 사람: 그 질문을 받은 사람, 진로국·교수님·조교
-- 여러 번 실행해도 괜찮아요.
create or replace function public.asker_card(p_question bigint) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  q questions%rowtype;
  p profiles%rowtype;
begin
  select * into q from questions where id = p_question;
  if not found then return null; end if;
  if not (q.to_id = auth.uid() or public.is_staff()) then return null; end if;
  select pr.* into p from profiles pr join question_owners o on o.owner_id = pr.id where o.question_id = p_question;
  if not found then return null; end if;
  return jsonb_build_object(
    'type', p.type, 'grade', p.grade, 'job', case when p.type = 'alumni' then p.job end,
    'jobs', coalesce(to_jsonb(p.jobs), '[]'), 'fields', coalesce(to_jsonb(p.fields), '[]'),
    'certs', coalesce(to_jsonb(p.certs), '[]'), 'careers', coalesce(to_jsonb(p.careers), '[]'));
end $$;
revoke all on function public.asker_card(bigint) from public, anon;
grant execute on function public.asker_card(bigint) to authenticated;
notify pgrst, 'reload schema';
