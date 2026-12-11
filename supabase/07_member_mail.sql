-- =====================================================================
--  Hank 7번째 SQL: 회원에게도 메일 알림 보내기
--   1) 1:1 비공개 질문을 받았을 때 (처음 받을 때 + 7일 뒤 다시 넘겨받을 때)
--   2) 내 질문(공개·1:1)에 답변이 달렸을 때
--   3) 공개 질문이 올라오면, 질문 직무·키워드가 겹치는 졸업생에게 (질문 하나에 최대 5명,
--      한 사람에게 하루 1통까지, Hank 전체 하루 400통이 넘으면 이 메일은 쉬어요)
--   진로국 메일(새 가입·신고·관리자 신청·건의)은 6번째 SQL 그대로예요.
--   메일은 6번째 SQL에서 만든 career_notices 표 → Webhook → notify-career 함수로 나가요.
--  SQL Editor → 붙여넣기 → Run. 여러 번 실행해도 괜찮아요.
-- =====================================================================

-- 1. 메일 받는 사람·링크 칸 (비어 있으면 진로국 메일로 가요)
alter table public.career_notices add column if not exists to_email text;
alter table public.career_notices add column if not exists link text;

-- 2. 회원이 메일 알림을 끌 수 있어요 (내 프로필에서)
alter table public.profiles add column if not exists email_notify boolean not null default true;

-- 3. 회원에게 메일 한 통 쌓기 (메일 알림을 끈 사람, 방출·탈퇴한 사람은 건너뛰어요)
create or replace function public.queue_member_mail(p_user uuid, p_kind text, p_title text, p_body text, p_link text)
returns boolean
language plpgsql security definer set search_path = public, auth as $$
declare
  addr text;
begin
  if p_user is null then return false; end if;
  select u.email into addr
    from auth.users u join profiles p on p.id = u.id
    where u.id = p_user and p.email_notify and not p.banned and p.withdrawn_at is null;
  if addr is null then return false; end if;
  insert into career_notices (kind, title, body, to_email, link) values (p_kind, p_title, p_body, addr, p_link);
  return true;
end $$;

-- 4. 1:1 질문을 받았을 때 (처음 + 다른 사람에게 다시 넘어갔을 때)
create or replace function public.mail_on_question() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  site text := 'https://hank-theta.vercel.app/';
begin
  if new.kind = 'private' and new.to_id is not null
     and (tg_op = 'INSERT' or new.to_id is distinct from old.to_id) then
    perform public.queue_member_mail(new.to_id, 'private_question', '나에게 1:1 질문이 왔어요',
      '질문: ' || new.title || E'\n7일 안에 답해 주세요. 답이 없으면 다른 졸업생에게 넘어가요.',
      site || 'question.html?id=' || new.id);
  end if;

  return new;
end $$;
drop trigger if exists questions_mail on public.questions;
create trigger questions_mail after insert or update of to_id on public.questions
  for each row execute function public.mail_on_question();

-- 공개 질문: 직무·키워드가 겹치는 졸업생 최대 5명에게 (한 사람 하루 1통, 전체 하루 400통까지)
-- 질문한 사람을 알아야 해서, 질문 기록(question_owners)이 생길 때 보내요
create or replace function public.mail_on_public_question() returns trigger
language plpgsql security definer set search_path = public, auth as $$
declare
  q record;
  asker uuid := new.owner_id;
  r record;
begin
  select * into q from questions where id = new.question_id;
  if q.id is null or q.kind <> 'public' or q.hidden then return new; end if;
  if (select count(*) from career_notices where created_at > now() - interval '1 day') >= 400 then return new; end if;
  for r in
    select p.id
    from profiles p left join profiles me on me.id = asker
    where p.type = 'alumni' and not p.banned and p.withdrawn_at is null and p.email_notify
      and p.id is distinct from asker
      and (q.tag = any (p.jobs) or q.tag = p.job
           or coalesce((p.jobs || p.fields || p.certs || p.careers || p.keywords || p.cert_keywords || p.career_keywords)
              && (me.jobs || me.fields || me.certs || me.careers || me.keywords || me.cert_keywords || me.career_keywords), false))
      and not exists (select 1 from career_notices c join auth.users u on u.email = c.to_email
                      where u.id = p.id and c.kind = 'public_match' and c.created_at > now() - interval '1 day')
    order by (q.tag = any (p.jobs) or q.tag = p.job) desc, random()
    limit 5
  loop
    perform public.queue_member_mail(r.id, 'public_match', '선배님 분야의 질문이 올라왔어요',
      '#' || q.tag || ' · ' || q.title || E'\n답을 기다리고 있어요. 한 줄이라도 답해 주시면 큰 도움이 돼요.',
      'https://hank-theta.vercel.app/question.html?id=' || q.id);
  end loop;
  return new;
end $$;
drop trigger if exists question_owners_mail on public.question_owners;
create trigger question_owners_mail after insert on public.question_owners
  for each row execute function public.mail_on_public_question();

-- 5. 내 질문에 답변이 달렸을 때 (숨겨진 답변, 내가 단 답변은 빼고)
create or replace function public.mail_on_answer() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  q record;
begin
  if new.hidden then return new; end if;
  select qq.id, qq.title, qq.kind, o.owner_id into q
    from questions qq join question_owners o on o.question_id = qq.id where qq.id = new.question_id;
  if q.owner_id is null or q.owner_id = new.author_id then return new; end if;
  perform public.queue_member_mail(q.owner_id, 'answer', '내 질문에 답변이 달렸어요',
    coalesce((select nickname from profiles where id = new.author_id), '회원') || '님이 '
      || case when q.kind = 'private' then '1:1 질문' else '질문' end || ' ‘' || q.title || '’에 답했어요.',
    'https://hank-theta.vercel.app/question.html?id=' || q.id);
  return new;
end $$;
drop trigger if exists answers_mail on public.answers;
create trigger answers_mail after insert on public.answers
  for each row execute function public.mail_on_answer();

-- 6. 권한
revoke execute on function public.queue_member_mail(uuid, text, text, text, text) from public, anon, authenticated;

notify pgrst, 'reload schema';
-- 끝! "Success. No rows returned" 가 나오면 성공이에요.
