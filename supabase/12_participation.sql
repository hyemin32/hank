-- =====================================================================
--  Hank 12번째 SQL: 베타테스트 피드백 반영
--   1) 경력 사항: 유형 + 기관명·기간·한 줄 설명, 여러 개, 항목마다 공개/비공개
--   2) 실타래 = 참여도 (공개 질문·공개 답변 2개, 1:1 질문·1:1 답변 1개, 학기마다 0부터)
--  SQL Editor → 붙여넣기 → Run. 여러 번 실행해도 괜찮아요.
-- =====================================================================

-- 1. 경력 사항 칸
--    공개 경력은 profiles.career_items (회원 모두 볼 수 있어요)
--    비공개 경력은 private_info.career_private (본인과 진로국·교수님·조교만 볼 수 있어요)
--    한 항목 모양: {"type":"인턴","org":"OO공사","from":"2024-07","to":"2024-08","now":false,"desc":"민원 응대 보조"}
alter table public.profiles     add column if not exists career_items   jsonb not null default '[]'::jsonb;
alter table public.private_info add column if not exists career_private jsonb not null default '[]'::jsonb;

-- 2. 예전 경력 버튼 값 → 새 경력 유형 (이미 가입한 회원)
create or replace function public.hank_career_type(v text) returns text
language sql immutable as $$
  select case
    when v in ('공기업·공공기관 인턴', '사기업 인턴', '공기업 인턴') then '인턴'
    when v in ('행정기관 근로·아르바이트', '행정기관 아르바이트', '행정 실무') then '아르바이트'
    when v in ('연구 보조(RA)', '연구') then '연구실'
    when v in ('공모전 참가', '공모전 수상', '교외 공모전', '수상') then '공모전'
    when v in ('서포터즈·기자단', '대외활동') then '대외활동'
    when v in ('봉사활동', '교육 봉사·멘토링') then '봉사'
    when v in ('학생회·과대', '동아리 임원', '리더십') then '동아리·학생회'
    when v in ('해외 경험(교환·어학연수)') then '해외 경험'
    when v in ('창업 경험') then '창업'
    else v end;
$$;

-- 아직 새 칸을 안 쓴 회원만 바꿔요 (여러 번 실행해도 같은 결과)
update public.profiles p set
  career_items = coalesce((
    select jsonb_agg(jsonb_build_object('type', public.hank_career_type(c), 'org', '', 'from', '', 'to', '', 'now', false,
                                        'desc', case when public.hank_career_type(c) = c then '' else c end))
    from unnest(p.careers) c), '[]'::jsonb),
  careers = coalesce((select array_agg(distinct public.hank_career_type(c)) from unnest(p.careers) c), '{}')
where jsonb_array_length(p.career_items) = 0 and coalesce(array_length(p.careers, 1), 0) > 0;

-- 3. 실타래(참여도) 세기
--    공개 질문·공개 답변 = 2개, 1:1(비공개) 질문·1:1 답변 = 1개
--    숨겨진 글, 내 질문에 내가 단 답변은 세지 않아요.
--    p_from ~ p_to 사이의 글만 세요 → 학기 시작일을 넣으면 '이번 학기 실타래'가 돼요. (학기마다 0부터)
--    지난 학기 기록은 지우지 않아서, 관리자 화면에서 학기별로 다시 볼 수 있어요.
create or replace function public.thread_points(p_from timestamptz, p_to timestamptz default null)
returns table (member_id uuid, points int, pub_q int, pub_a int, prv_q int, prv_a int)
language sql stable security definer set search_path = public as $$
  with acts as (
    select o.owner_id as uid, q.kind, 'q' as what
      from questions q join question_owners o on o.question_id = q.id
     where not q.hidden and q.created_at >= p_from and (p_to is null or q.created_at < p_to)
    union all
    select a.author_id, q.kind, 'a'
      from answers a join questions q on q.id = a.question_id
      left join question_owners o on o.question_id = q.id
     where not a.hidden and a.author_id is not null
       and a.author_id is distinct from o.owner_id
       and a.created_at >= p_from and (p_to is null or a.created_at < p_to)
  ), sums as (
    select uid,
           sum(case when kind = 'public' then 2 else 1 end)::int as points,
           (count(*) filter (where kind = 'public' and what = 'q'))::int as pub_q,
           (count(*) filter (where kind = 'public' and what = 'a'))::int as pub_a,
           (count(*) filter (where kind <> 'public' and what = 'q'))::int as prv_q,
           (count(*) filter (where kind <> 'public' and what = 'a'))::int as prv_a
      from acts where uid is not null group by uid
  )
  -- 다른 회원에게는 합계만 보여요. 무엇을 몇 개 썼는지는 본인과 관리자만 봐요.
  select s.uid, s.points,
         case when s.uid = auth.uid() or public.is_staff() then s.pub_q end,
         case when s.uid = auth.uid() or public.is_staff() then s.pub_a end,
         case when s.uid = auth.uid() or public.is_staff() then s.prv_q end,
         case when s.uid = auth.uid() or public.is_staff() then s.prv_a end
    from sums s
   where public.is_active_member() or public.is_staff();
$$;
grant execute on function public.thread_points(timestamptz, timestamptz) to authenticated;

-- 4. 예전 '실타래 보내기(고마움)'는 더 이상 쓰지 않아요. 기록(thanks 표)은 지우지 않고 남겨 둬요.
revoke insert on public.thanks from authenticated;
