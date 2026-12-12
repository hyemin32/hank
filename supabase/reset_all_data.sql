-- =====================================================================
-- Hank 데이터 전체 초기화 (시연 영상 촬영 전 / 정식 오픈 전)
-- ⚠️ 되돌릴 수 없어요. 실행하면 아래 내용이 모두 영구 삭제됩니다.
--   · 모든 회원 계정(재학생·졸업생)과 프로필, 실명·학번·연락처
--   · 교수님·조교 관리자 계정
--   · 질문(공개·1:1), 답변, 실타래(고마움), 진로 타래, 즐겨찾기
--   · 신고 내역, 방출 회원 목록, 개선 제안, 메일 알림 기록, 관리자 접속 기록
-- 남는 것:
--   · 진로국 계정 1개 (staff 표 role = 'career') 와 그 로그인 정보
--   · 금지어 목록(banned_words) 같은 설정
--   · 표 구조, 보안 규칙(RLS), 함수, 웹훅, Edge Function, Secrets
-- 설치 순서(schema → 03 → … → 10)에 들어가는 파일이 아니에요. 필요할 때만 실행.
-- =====================================================================

begin;

-- 1) 진로국 계정이 있는지 먼저 확인 (없으면 아무것도 지우지 않고 멈춤)
do $$
begin
  if not exists (select 1 from public.staff where role = 'career') then
    raise exception '진로국 계정(staff role=career)이 없어요. 지우지 않고 멈췄어요.';
  end if;
end $$;

-- 2) 활동 기록 지우기
truncate table
  public.career_notices,
  public.suggestions,
  public.reports,
  public.thanks,
  public.answers,
  public.question_owners,
  public.questions,
  public.career_cases,
  public.favorites,
  public.banned_students,
  public.staff_access_log,
  public.private_info
restart identity cascade;

-- 3) 회원 프로필 지우기
delete from public.profiles;

-- 4) 교수님·조교 관리자 지우기 (진로국은 남김)
delete from public.staff where role <> 'career';

-- 5) 로그인 계정 지우기 (진로국 계정만 남김)
delete from auth.users u
 where not exists (select 1 from public.staff s where s.id = u.id and s.role = 'career');

commit;

-- 6) 결과 확인: 회원·질문·답변은 0, 로그인 계정과 진로국은 1이면 성공
select
  (select count(*) from auth.users)        as "로그인 계정(1이면 정상)",
  (select count(*) from public.staff)      as "진로국(1이면 정상)",
  (select count(*) from public.profiles)   as "회원",
  (select count(*) from public.questions)  as "질문",
  (select count(*) from public.answers)    as "답변",
  (select count(*) from public.reports)    as "신고",
  (select count(*) from public.banned_words) as "금지어(남김)";
