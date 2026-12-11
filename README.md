# Hank 웹사이트

행정학과 선후배를 실타래처럼 잇는 커리어 네트워킹 서비스 **Hank**의 시연용 웹페이지입니다.
설치나 빌드 없이 그대로 Vercel에 올리면 됩니다. GitHub `main`에 올라가면 Vercel이 자동으로 다시 배포해요.

## 화면

| 파일 | 화면 |
|---|---|
| index.html | 시작 화면 (환영, 기능 소개, 재학생·졸업생 가입 버튼) |
| signup.html | 단계별 가입 (`?type=student` 재학생, `?type=alumni` 졸업생) |
| home.html | 홈 (나와 실이 이어진 선배) |
| seniors.html | 선배 찾기 |
| board.html | 질문 게시판, 질문 남기기 |
| question.html | 질문 하나 보기, 답변, 신고 |
| threads.html | 진로 타래 (직무별 사례집) |
| my-questions.html | 내 질문 (7일 재배정 표시) |
| favorites.html | 관심 선배 |
| profile.html | 내 프로필 수정, 졸업생으로 전환 |
| admin.html | 관리자 (진로국·교수님): 회원, Q&A, 신고·방출, 특강 섭외 검색 |

## 자주 고칠 곳

| 고치고 싶은 것 | 파일 |
|---|---|
| 가입·프로필 입력 항목, 선택지(직무·분야·자격증·경력), 예시 회원·질문 | `assets/data.js` |
| 줄글에서 키워드 찾는 규칙, 자동 감지할 부적절한 단어 | `assets/data.js` (KEYWORD_RULES, AUTO_FLAG_WORDS) |
| 색, 글꼴, 모양 | `assets/style.css` (맨 위 `:root`) |
| 왼쪽 메뉴 이름·순서 | `assets/layout.js` (맨 위 `MENU`) |

## 알아 둘 점 (시연용 한계)

- 가입·질문·신고한 내용은 **그 브라우저에만** 저장돼요(localStorage). 팀원끼리 서로의 가입 정보는 보이지 않아요. 실제 서비스로 만들 때는 `assets/store.js`를 데이터베이스(예: Supabase)로 바꾸면 돼요.
- 줄글 → 키워드 찾기는 정해진 단어 목록으로 찾는 미리보기예요. 실제 서비스에서는 AI가 글을 읽고 추천하도록 바꿀 수 있어요.
- 관리자 페이지는 지금 누구나 들어갈 수 있어요. 실제 서비스에서는 진로국·교수님 로그인이 필요해요.


## 데이터베이스 (Supabase)
- 가입·로그인·질문·답변·관심 선배·신고는 Supabase에 저장돼요. 연결 정보는 `assets/config.js`.
- 표와 보안 규칙은 `supabase/schema.sql` (처음 한 번 SQL Editor에서 실행). 관리자 코드 기능은 `supabase/02_admin_codes.sql` (선택).
- 페이지는 `assets/boot.js`가 데이터를 불러온 뒤 `type="text/hank"` 스크립트를 실행해요. 로그인이 필요 없는 페이지는 `<body data-auth="none">`.
- SQL 실행 순서: `schema.sql` → `03_grants.sql` → `04_staff.sql` → `05_threads_thanks.sql` (실타래, 진로 타래 사례, 신고 답변 임시 숨김, 탈퇴, 이름·학번 잠금, 학기 초 학년 확인)
- 관리자: 교수님·조교는 `admin-signup.html`에서 가입 → 진로국이 관리자 화면 "관리자 계정" 탭에서 승인. 진로국은 공용 계정 1개(Supabase에서 직접 만들고 `staff` 표에 role='career'로 등록).
- 관리자는 로그인할 때마다 이메일 인증번호 + 접속자 이름 + 개인정보 보호 서약을 거쳐야 학생 정보를 볼 수 있어요(`staff_access_log`에 기록). 이 규칙은 DB(`is_staff()`)에서 지켜요.
- 진로국 공용 계정: 학생회(진로국 담당)가 바뀔 때마다 진로국 이메일 비밀번호와 Hank 비밀번호를 꼭 바꿔 주세요.
- 예시 둘러보기: `home.html?demo=1` (data.js의 가상 회원·질문, 저장 안 됨)
