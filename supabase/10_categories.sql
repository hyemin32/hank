-- 10. 5차 수정 (12-12) · 여러 번 실행해도 괜찮아요.
--  ① 관심 직무·분야·자격증·경력을 카테고리로 나누면서 바뀐 항목 이름을, 이미 가입한 회원 정보에도 똑같이 바꿔요.
--     (사이트의 assets/data.js 의 LEGACY_VALUES 와 같은 목록이에요)
--  ② 공개 질문이 올라왔을 때 졸업생에게 가던 메일을 멈춰요. → 이제 오른쪽 위 종(알림)에 떠요.
--  ③ 7일 동안 답이 없는 1:1 질문 다시 넘기기를 '관리자 화면을 열 때'뿐 아니라 매시간 자동으로 돌려요 (pg_cron).

-- ① 예전 이름 → 새 이름
create or replace function public.hank_upgrade_value(v text) returns text
language sql immutable set search_path = public as $$
  select coalesce((select n from (values
    ('공기업 행정직', '공기업·공공기관 · 사무행정(일반)'),
    ('국가직 공무원', '공무원 · 국가직'),
    ('지방직 공무원', '공무원 · 지방직'),
    ('군무원', '공무원 · 군무원'),
    ('경찰·소방 행정', '공무원 · 특정직(경찰·소방·외무)'),
    ('공공기관 연구직', '공기업·공공기관 · 연구'),
    ('사기업 HR(인사)', '사기업 · HR(인사)'),
    ('사무직·경영지원', '사기업 · 사무직·경영지원'),
    ('기획·전략', '사기업 · 기획·전략'),
    ('마케팅·홍보', '사기업 · 마케팅·홍보'),
    ('병원행정', '전문직·기타 · 병원행정'),
    ('NGO·국제개발', '비영리·국제 · 국제개발협력(ODA)'),
    ('사회복지', '비영리·국제 · 사회복지 실무'),
    ('교육행정', '공무원 · 교육행정'),
    ('정책연구', '연구·교육 · 정책연구'),
    ('언론·출판', '전문직·기타 · 언론·기자'),
    ('법무·노무', '사기업 · 법무·노무'),
    ('금융권', '사기업 · 금융권'),
    ('컨설팅', '사기업 · 컨설팅'),
    ('창업', '사기업 · 창업'),
    ('환경', '환경·기후'),
    ('교외 공모전', '공모전 참가'),
    ('행정기관 아르바이트', '행정기관 근로·아르바이트')
  ) m(o, n) where m.o = v), v);
$$;
create or replace function public.hank_upgrade_array(a text[]) returns text[]
language sql immutable set search_path = public as $$
  select coalesce(array_agg(distinct public.hank_upgrade_value(x)), '{}') from unnest(a) x;
$$;
update public.profiles set
  jobs = public.hank_upgrade_array(jobs), fields = public.hank_upgrade_array(fields),
  certs = public.hank_upgrade_array(certs), careers = public.hank_upgrade_array(careers),
  job = public.hank_upgrade_value(job)
where jobs is distinct from public.hank_upgrade_array(jobs) or fields is distinct from public.hank_upgrade_array(fields)
   or certs is distinct from public.hank_upgrade_array(certs) or careers is distinct from public.hank_upgrade_array(careers)
   or job is distinct from public.hank_upgrade_value(job);
update public.questions set tag = public.hank_upgrade_value(tag) where tag is distinct from public.hank_upgrade_value(tag);
update public.career_cases set job = public.hank_upgrade_value(job) where job is distinct from public.hank_upgrade_value(job);

-- ② 공개 질문 메일 멈추기 (1:1 질문 받음·답변 달림 메일은 그대로 가요)
drop trigger if exists question_owners_mail on public.question_owners;

-- ③ 7일 재배정을 매시간 자동으로 (Supabase의 pg_cron. 안 되면 예전처럼 관리자 화면을 열 때 돌아가요)
do $$
begin
  begin
    create extension if not exists pg_cron;
  exception when others then
    raise notice 'pg_cron을 켤 수 없어요: %. Database → Extensions에서 pg_cron을 켠 뒤 이 SQL을 다시 실행해 주세요.', sqlerrm;
    return;
  end;
  perform cron.unschedule(jobid) from cron.job where jobname = 'hank-reassign';
  perform cron.schedule('hank-reassign', '0 * * * *', 'select public.reassign_stale_questions()');
  raise notice '7일 재배정을 매시간 정각에 자동으로 돌려요.';
end $$;

notify pgrst, 'reload schema';
-- 끝! "Success" 가 나오면 성공이에요.
