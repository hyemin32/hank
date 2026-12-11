/* =====================================================================
   Hank 데이터 파일
   - 가입·프로필에서 고르는 선택지, 입력 항목, 예시 회원·질문이 모두 여기 있어요.
   - 팀 피드백으로 항목을 바꿀 때는 이 파일만 고치면 가입 화면, 내 프로필,
     관리자 페이지에 한꺼번에 반영돼요.
   ===================================================================== */

/* ---------- 1. 선택지 목록 ---------- */

// 관심 직무 (재학생은 여러 개 고르고 직접 쓸 수도 있어요)
const JOBS = [
  '공기업 행정직', '국가직 공무원', '지방직 공무원', '군무원', '경찰·소방 행정',
  '공공기관 연구직', '사기업 HR(인사)', '사무직·경영지원', '기획·전략', '마케팅·홍보',
  '병원행정', 'NGO·국제개발', '사회복지', '교육행정', '정책연구', '언론·출판',
  '법무·노무', '금융권', '컨설팅', '창업',
];

// 관심 분야 (일하고 싶은 주제)
const FIELDS = [
  '행정', '교육', '환경', '복지', '보건·의료', '문화·예술', '국제', '도시·지역',
  '경제·금융', '노동', 'IT·디지털', '안전·재난', '인권', '청년', '여성·가족',
];

// 자격증 (체크하거나 직접 입력)
const CERTS = [
  '컴퓨터활용능력', '한국사능력검정', 'TOEIC', 'OPIc', 'TOEIC Speaking', 'MOS',
  'ITQ', '워드프로세서', '사회조사분석사', '전산회계', '병원행정사', '사회복지사',
  '행정사', '정보처리기사', '경영정보시각화', '운전면허',
];

// 경력 사항 (체크하거나 직접 입력)
const CAREERS = [
  '공기업·공공기관 인턴', '사기업 인턴', '행정기관 아르바이트', '교외 공모전',
  '공모전 수상', '봉사활동', '교육 봉사·멘토링', '학생회·과대', '동아리 임원',
  '서포터즈·기자단', '해외 경험(교환·어학연수)', '연구 보조(RA)', '창업 경험',
];

/* ---------- 2. 줄글 → 키워드 찾기 규칙 ----------
   줄글로 쓴 자격증·경력에서 아래 단어가 보이면 오른쪽 키워드를 추천해요.
   (지금은 정해진 단어로 찾는 미리보기예요. 실제 서비스에서는 AI가 읽고 추천해요.) */
const KEYWORD_RULES = [
  ['컴퓨터활용능력', ['컴활', '컴퓨터활용']],
  ['한국사능력검정', ['한국사', '한능검']],
  ['TOEIC', ['토익', 'toeic']],
  ['OPIc', ['opic', '오픽']],
  ['MOS', ['mos']],
  ['공기업 인턴', ['공기업 인턴', '공공기관 인턴', '체험형 인턴', '채용형 인턴', '공사 인턴', '공단 인턴']],
  ['사기업 인턴', ['기업 인턴', '회사 인턴', '스타트업']],
  ['행정 실무', ['주민센터', '구청', '시청', '행정복지센터', '도청', '행정 아르바이트']],
  ['교외 공모전', ['공모전']],
  ['수상', ['수상', '입상', '대상', '최우수', '우수상', '장려상']],
  ['봉사활동', ['봉사']],
  ['교육', ['멘토', '멘토링', '과외', '교육', '튜터', '강사']],
  ['리더십', ['회장', '과대', '학생회', '대표', '임원', '팀장']],
  ['대외활동', ['서포터즈', '기자단', '대외활동', '홍보대사']],
  ['해외 경험', ['교환학생', '어학연수', '해외', '워킹홀리데이']],
  ['연구', ['연구', '논문', 'ra', '조교']],
  ['데이터 분석', ['엑셀', '데이터', '통계', 'spss', '파이썬', 'python', 'r ']],
  ['NCS', ['ncs', '필기']],
  ['공무원 시험', ['공무원', '7급', '9급', 'psat']],
  ['병원행정', ['병원', '원무']],
  ['사회복지', ['복지관', '사회복지']],
];

/* ---------- 3. 가입·프로필 입력 항목 ----------
   for: 'student' 이면 재학생만, 'alumni' 이면 졸업생만, 없으면 모두.
   private: true 인 항목은 진로국·교수님·조교만 볼 수 있어요.
   한 덩어리(섹션)가 가입할 때 한 페이지가 돼요. 순서를 바꾸면 가입 순서도 바뀌어요. */
const PROFILE_SECTIONS = [
  {
    id: 'basic', title: '기본 정보', thread: '첫 매듭',
    desc: '이름·학번·전화번호는 진로국·교수님·조교만 볼 수 있어요. 다른 학생에게는 닉네임만 보여요.',
    fields: [
      { key: 'name', label: '이름', type: 'text', required: true, private: true, lockAfterSignup: true, placeholder: '홍길동' },
      { key: 'studentId', label: '학번', type: 'text', required: true, private: true, lockAfterSignup: true, placeholder: '예: 202632000', hint: '숫자만 적어 주세요. 다른 회원에게는 앞의 입학 연도만 \'26학번\'처럼 보여요.' },
      { key: 'grade', label: '학년', type: 'select', for: 'student', required: true, options: ['1학년', '2학년', '3학년', '4학년', '휴학 중', '졸업 유예', '취업계 제출'] },
      { key: 'phone', label: '전화번호', type: 'tel', required: true, private: true, placeholder: '01012345678', hint: '숫자만 적어 주세요.' },
      { key: 'nickname', label: '닉네임', type: 'text', required: true, placeholder: '예: 주황털실', hint: 'Hank 안에서는 이 이름으로만 보여요. 서로를 익명으로 만나요.' },
      // signupOnly: 가입할 때만 묻고 내 프로필에서는 안 보여요
      { key: 'email', label: '이메일 (로그인할 때 써요)', type: 'email', required: true, private: true, signupOnly: true, placeholder: 'hank@gmail.com', hint: '인증번호가 이 메일로 가요. 학교 메일(ac.kr)은 받을 수 없어서 Gmail·네이버 같은 개인 메일을 써 주세요.' },
      { key: 'password', label: '비밀번호', type: 'password', required: true, signupOnly: true, placeholder: '6자 이상', hint: '6자 이상으로 적어 주세요.' },
      { key: 'privacyAgreed', label: '개인정보 수집·이용 동의', type: 'consent', required: true, signupOnly: true, text: 'PRIVACY_STUDENT' },
    ],
  },
  {
    id: 'work', title: '지금 하는 일', thread: '선배의 실', for: 'alumni',
    desc: '후배들이 선배를 찾을 때 보는 정보예요. 회사 이름은 진로국·교수님·조교만 볼 수 있어요.',
    fields: [
      { key: 'gradYear', label: '졸업 연도', type: 'year', required: true, placeholder: '2026', min: 1970, max: 2026, start: 2026 },
      { key: 'job', label: '지금 직무', type: 'select', options: [...JOBS, '구직 중', '기타'], required: true, hint: '아직 취업 전이면 ‘구직 중’을 골라 주세요.' },
      { key: 'company', label: '회사·기관 이름', type: 'text', private: true, placeholder: '예: OO공사' },
      { key: 'topics', label: '후배에게 답해 줄 수 있는 주제', type: 'text', placeholder: '예: NCS, 인턴, 자기소개서' },
    ],
  },
  {
    id: 'jobs', title: '관심 직무', titleAlumni: '거쳐 온 직무', thread: '가고 싶은 길',
    desc: '여러 개 골라도 돼요. 목록에 없으면 직접 적어 주세요.',
    descAlumni: '지금까지 해 본 일을 모두 골라 주세요. 후배와 실을 잇는 기준이 돼요.',
    fields: [{ key: 'jobs', type: 'chips', options: JOBS, custom: true, required: true }],
  },
  {
    id: 'fields', title: '관심 분야', thread: '마음이 가는 곳',
    desc: '직무와 별개로 관심 있는 주제예요. 같은 분야를 고른 선후배끼리 실이 이어져요.',
    fields: [{ key: 'fields', type: 'chips', options: FIELDS, custom: true }],
  },
  {
    id: 'certs', title: '가지고 있는 자격증', thread: '실 한 가닥 더', optional: true,
    desc: '관심 있는 자격증이 아니라, 지금 가지고 있는(딴) 자격증을 골라 주세요. 선택이지만 적어 줄수록 더 많은 실이 이어질 수 있어요.',
    fields: [
      { key: 'certs', label: '가지고 있는 자격증', type: 'checks', options: CERTS, custom: true },
      { key: 'certText', label: '줄글로 적어도 돼요', type: 'story', keywords: 'certKeywords', placeholder: '예: 2학년 때 컴활 1급 따고, 작년에 오픽 IH 받았어요.' },
    ],
  },
  {
    id: 'careers', title: '경력 사항', thread: '걸어온 길', optional: true,
    desc: '선택이에요. 인턴, 공모전, 봉사처럼 작은 경험도 좋아요. 적어 줄수록 더 많은 실이 이어질 수 있어요.',
    fields: [
      { key: 'careers', type: 'checks', options: CAREERS, custom: true },
      { key: 'careerText', label: '줄글로 적어도 돼요', type: 'story', keywords: 'careerKeywords', placeholder: '예: 3학년 여름에 OO공단 체험형 인턴을 했고, 교외 정책 공모전에서 장려상을 받았어요.' },
    ],
  },
];

// 개인정보 수집·이용 동의 문구 (가입 화면에 보여요)
const PRIVACY_TEXT = {
  PRIVACY_STUDENT: [
    ['수집 항목', '이름, 학번, 전화번호, 이메일, 닉네임, 재학/졸업 정보, 관심 직무·분야, 자격증, 경력, (졸업생) 직무·회사 이름'],
    ['이용 목적', '학과 구성원 확인, 선후배 연결(관심사 매칭), 질문·답변 서비스, 신고 처리와 부정 이용 방지'],
    ['누가 보나요', '다른 학생에게는 닉네임, 입학 연도(예: 26학번), 재학/졸업, 관심사만 보여요. 이름·학번·전화번호·회사 이름은 진로국·교수님·조교만 볼 수 있어요.'],
    ['보관 기간', '탈퇴하면 다른 회원에게는 바로 보이지 않아요. 진로국만 2년 동안 보관한 뒤 Hank에서 완전히 지워요. (방출된 경우 재가입을 막기 위해 학번·전화번호는 남겨요)'],
    ['거부할 권리', '동의하지 않을 수 있어요. 다만 동의하지 않으면 Hank에 가입할 수 없어요.'],
  ],
  PRIVACY_STAFF: [
    ['수집 항목', '이름, 전화번호, 이메일, 역할(교수님·조교·진로국), 관리자 화면 접속 기록(시각, 접속한 사람 이름, 브라우저 정보)'],
    ['이용 목적', '관리자 본인 확인, 학생 개인정보 열람 기록 관리, 개인정보 유출 사고 대비'],
    ['보관 기간', '관리자 계정을 지울 때까지. 접속 기록은 진로국이 관리해요.'],
    ['거부할 권리', '동의하지 않을 수 있어요. 다만 동의하지 않으면 관리자 계정을 만들 수 없어요.'],
  ],
};

// 신고 사유
const REPORT_REASONS = ['욕설·비하 표현', '개인정보·연락처 요구', '광고·홍보', '거짓 정보', '기타'];

// 답변에 이런 표현이 들어가면 자동으로 진로국에 알려요 (자동 감지 단어)
const AUTO_FLAG_WORDS = ['바보', '멍청', '꺼져', '한심', '병신', '씨발', '시발', 'ㅅㅂ', '닥쳐', '카톡 아이디', '카톡id', '오픈채팅', '전화번호 알려'];

/* ---------- 4. 예시 회원 (시연용 가짜 데이터) ----------
   name·studentId·phone·company 는 관리자 페이지에서만 보여요. */
const MEMBERS = [
  { id: 'm1', type: 'alumni', name: '김하늘', nickname: '주황털실', studentId: '20130112', phone: '010-0000-1101', gradYear: 2019, job: '공기업 행정직', company: 'OO공사', topics: 'NCS · 인턴 경험 · 자기소개서', jobs: ['공기업 행정직'], fields: ['행정', '도시·지역'], certs: ['컴퓨터활용능력', '한국사능력검정', 'TOEIC'], careers: ['공기업·공공기관 인턴', '교외 공모전'], keywords: ['NCS', '공기업 인턴', '수상'], threads: 12, joined: '2026-11-02' },
  { id: 'm2', type: 'alumni', name: '이도윤', nickname: '7급가는길', studentId: '20110245', phone: '010-0000-1102', gradYear: 2017, job: '국가직 공무원', company: 'OO부', topics: '공부 순서 · 면접 · 공직 생활', jobs: ['국가직 공무원'], fields: ['행정', '경제·금융'], certs: ['한국사능력검정'], careers: ['학생회·과대', '교육 봉사·멘토링'], keywords: ['공무원 시험', '리더십', '교육'], threads: 8, joined: '2026-11-03' },
  { id: 'm3', type: 'alumni', name: '박서연', nickname: '원무과실타래', studentId: '20140318', phone: '010-0000-1103', gradYear: 2020, job: '병원행정', company: 'OO대학교병원', topics: '병원 취업 · 자격증 · 직무 전환', jobs: ['병원행정'], fields: ['보건·의료', '복지'], certs: ['병원행정사', '컴퓨터활용능력'], careers: ['봉사활동'], keywords: ['병원행정', '봉사활동'], threads: 5, joined: '2026-11-05' },
  { id: 'm4', type: 'alumni', name: '최지호', nickname: '구청다니는실', studentId: '20150407', phone: '010-0000-1104', gradYear: 2021, job: '지방직 공무원', company: 'OO구청', topics: '지방직 시험 · 민원 업무 · 순환 근무', jobs: ['지방직 공무원'], fields: ['행정', '복지', '안전·재난'], certs: ['한국사능력검정', '컴퓨터활용능력'], careers: ['행정기관 아르바이트'], keywords: ['공무원 시험', '행정 실무'], threads: 7, joined: '2026-11-06' },
  { id: 'm5', type: 'alumni', name: '정유나', nickname: '인사팀바늘', studentId: '20120533', phone: '010-0000-1105', gradYear: 2018, job: '사기업 HR(인사)', company: 'OO전자', topics: '행정학과에서 사기업 가기 · HR 직무', jobs: ['사기업 HR(인사)', '사무직·경영지원'], fields: ['노동', '청년'], certs: ['OPIc', '사회조사분석사'], careers: ['사기업 인턴', '학생회·과대', '공모전 수상'], keywords: ['사기업 인턴', '리더십', '수상', '데이터 분석'], threads: 9, joined: '2026-11-08' },
  { id: 'm6', type: 'alumni', name: '한예준', nickname: '멀리가는실', studentId: '20100611', phone: '010-0000-1106', gradYear: 2016, job: 'NGO·국제개발', company: 'OO국제협력단체', topics: 'NGO 채용 · 해외 파견 · 봉사 경험', jobs: ['NGO·국제개발'], fields: ['국제', '인권', '교육'], certs: ['TOEIC', 'OPIc'], careers: ['해외 경험(교환·어학연수)', '봉사활동'], keywords: ['해외 경험', '봉사활동', '교육'], threads: 4, joined: '2026-11-09' },
  { id: 'm7', type: 'alumni', name: '윤채아', nickname: '기획하는코바늘', studentId: '20160722', phone: '010-0000-1107', gradYear: 2022, job: '공기업 행정직', company: 'OO공단', topics: '청년 인턴 · 공기업 면접 · 전공 시험', jobs: ['공기업 행정직', '기획·전략'], fields: ['환경', '행정'], certs: ['컴퓨터활용능력', 'TOEIC Speaking'], careers: ['공기업·공공기관 인턴', '서포터즈·기자단'], keywords: ['공기업 인턴', 'NCS', '대외활동'], threads: 3, joined: '2026-11-12' },
  { id: 'm8', type: 'alumni', name: '오승민', nickname: '정책뜨개', studentId: '20090815', phone: '010-0000-1108', gradYear: 2015, job: '정책연구', company: 'OO정책연구원', topics: '대학원 진학 · 연구직 · 보고서 쓰기', jobs: ['정책연구', '공공기관 연구직'], fields: ['행정', '교육', '도시·지역'], certs: ['사회조사분석사'], careers: ['연구 보조(RA)', '공모전 수상'], keywords: ['연구', '데이터 분석', '수상'], threads: 6, joined: '2026-11-15' },
  { id: 'm9', type: 'alumni', name: '조태현', nickname: '익명의실', studentId: '20170930', phone: '010-0000-1109', gradYear: 2023, job: '사무직·경영지원', company: 'OO상사', topics: '사무직 취업', jobs: ['사무직·경영지원'], fields: ['경제·금융'], certs: ['MOS'], careers: [], keywords: [], threads: 0, joined: '2026-12-01' },
  { id: 'm10', type: 'alumni', name: '배수아', nickname: '실뜨기주무관', studentId: '20180214', phone: '010-0000-1110', gradYear: 2024, job: '지방직 공무원', company: 'OO시청', topics: '9급 단기 합격 · 시청 업무 · 공부 계획', jobs: ['지방직 공무원'], fields: ['행정', '청년'], certs: ['한국사능력검정', '컴퓨터활용능력'], careers: ['행정기관 아르바이트', '동아리 임원'], keywords: ['공무원 시험', '행정 실무', '리더십'], threads: 6, joined: '2026-11-16' },
  { id: 'm11', type: 'alumni', name: '신도현', nickname: '복지관실타래', studentId: '20150923', phone: '010-0000-1111', gradYear: 2021, job: '사회복지', company: 'OO종합사회복지관', topics: '사회복지사 자격증 · 현장 실습 · 복지관 채용', jobs: ['사회복지'], fields: ['복지', '청년', '여성·가족'], certs: ['사회복지사', '컴퓨터활용능력'], careers: ['봉사활동', '교육 봉사·멘토링'], keywords: ['봉사활동', '교육', '사회복지'], threads: 5, joined: '2026-11-17' },
  { id: 'm12', type: 'alumni', name: '문가은', nickname: '교육청한올', studentId: '20140504', phone: '010-0000-1112', gradYear: 2020, job: '교육행정', company: 'OO교육청', topics: '교육행정직 시험 · 학교 행정실 생활', jobs: ['교육행정', '지방직 공무원'], fields: ['교육', '행정'], certs: ['한국사능력검정'], careers: ['교육 봉사·멘토링'], keywords: ['공무원 시험', '교육'], threads: 4, joined: '2026-11-18' },
  { id: 'm13', type: 'alumni', name: '장우진', nickname: '군무원매듭', studentId: '20160311', phone: '010-0000-1113', gradYear: 2022, job: '군무원', company: 'OO사령부', topics: '군무원 행정직 · 전역 후 준비 · 면접', jobs: ['군무원'], fields: ['행정', '안전·재난'], certs: ['한국사능력검정', '컴퓨터활용능력'], careers: ['학생회·과대'], keywords: ['공무원 시험', '리더십'], threads: 3, joined: '2026-11-19' },
  { id: 'm14', type: 'alumni', name: '류하린', nickname: '홍보하는뜨개', studentId: '20130826', phone: '010-0000-1114', gradYear: 2019, job: '마케팅·홍보', company: 'OO기업', topics: '홍보 직무 · 포트폴리오 · 대외활동', jobs: ['마케팅·홍보', '기획·전략'], fields: ['문화·예술', '청년'], certs: ['TOEIC', 'MOS'], careers: ['서포터즈·기자단', '공모전 수상', '사기업 인턴'], keywords: ['대외활동', '수상', '사기업 인턴'], threads: 7, joined: '2026-11-22' },
  { id: 'm15', type: 'alumni', name: '권태윤', nickname: '노무하는실', studentId: '20120117', phone: '010-0000-1115', gradYear: 2018, job: '법무·노무', company: 'OO노무법인', topics: '공인노무사 시험 · 노무 실무', jobs: ['법무·노무', '사기업 HR(인사)'], fields: ['노동', '인권'], certs: ['한국사능력검정'], careers: ['연구 보조(RA)'], keywords: ['연구'], threads: 2, joined: '2026-11-23' },
  { id: 'm16', type: 'alumni', name: '홍서진', nickname: '금고지기실', studentId: '20170402', phone: '010-0000-1116', gradYear: 2023, job: '금융권', company: 'OO은행', topics: '은행 공채 · 금융 자격증 · 인적성', jobs: ['금융권', '사무직·경영지원'], fields: ['경제·금융'], certs: ['TOEIC', '컴퓨터활용능력'], careers: ['사기업 인턴', '동아리 임원'], keywords: ['사기업 인턴', '리더십'], threads: 4, joined: '2026-11-24' },
  { id: 'm17', type: 'alumni', name: '남지안', nickname: '연구원한타래', studentId: '20110628', phone: '010-0000-1117', gradYear: 2017, job: '공공기관 연구직', company: 'OO연구원', topics: '대학원 · 연구 보조 · 통계 분석', jobs: ['공공기관 연구직', '정책연구'], fields: ['도시·지역', '환경', '행정'], certs: ['사회조사분석사', 'TOEIC'], careers: ['연구 보조(RA)', '교외 공모전'], keywords: ['연구', '데이터 분석'], threads: 5, joined: '2026-11-26' },
  { id: 's1', type: 'student', name: '서지우', nickname: '털실초보', studentId: '20230101', phone: '010-0000-2201', grade: '3학년', jobs: ['공기업 행정직', '기획·전략'], fields: ['환경', '행정'], certs: ['컴퓨터활용능력'], careers: ['봉사활동'], keywords: ['봉사활동'], threads: 0, joined: '2026-11-20' },
  { id: 's2', type: 'student', name: '강민서', nickname: '실끝잡기', studentId: '20220456', phone: '010-0000-2202', grade: '4학년', jobs: ['국가직 공무원'], fields: ['행정'], certs: ['한국사능력검정'], careers: ['학생회·과대'], keywords: ['리더십'], threads: 0, joined: '2026-11-21' },
  { id: 's3', type: 'student', name: '임하은', nickname: '병원가고싶은실', studentId: '20240789', phone: '010-0000-2203', grade: '2학년', jobs: ['병원행정', '사회복지'], fields: ['보건·의료', '복지'], certs: [], careers: ['교육 봉사·멘토링'], keywords: ['교육'], threads: 0, joined: '2026-11-25' },
];

/* ---------- 5. 예시 질문·답변 ---------- */
const QUESTIONS = [
  { id: 'q1', tag: '공기업 행정직', title: '공기업 NCS는 몇 학년부터 준비하셨나요?', author: 's1', anon: true, when: '2시간 전', kind: 'public',
    body: '3학년인데 아직 NCS를 시작 안 했어요. 선배들은 언제부터, 어떻게 준비하셨는지 궁금해요.',
    answers: [
      { by: 'm1', when: '1시간 전', text: '저는 4학년 1학기부터 스터디로 6개월 했어요. 3학년이면 지금은 전공 학점과 인턴 경험을 먼저 챙기는 게 좋아요.' },
      { by: 'm7', when: '40분 전', text: '저는 3학년 겨울방학에 모듈형 문제집 한 권부터 시작했어요. 너무 이르진 않아요!' },
      { by: 'm4', when: '10분 전', text: '공기업은 아니지만, 필기 공부는 하루 1시간씩이라도 꾸준히 하는 게 제일 중요했어요.' },
    ] },
  { id: 'q2', tag: '국가직 공무원', title: '국가직 7급 행정학 공부 순서가 궁금해요', author: 's2', anon: false, when: '어제', kind: 'public',
    body: 'PSAT부터 해야 할지, 전공부터 해야 할지 모르겠어요.',
    answers: [{ by: 'm2', when: '어제', text: '저는 PSAT 기출로 적성부터 확인하고, 헌법 → 행정법 → 행정학 순서로 갔어요.' }] },
  { id: 'q3', tag: '병원행정', title: '병원행정으로 가려면 어떤 자격증이 도움이 되나요?', author: 's3', anon: true, when: '방금', kind: 'public', body: '병원행정사 말고도 도움이 되는 자격증이 있을까요?', answers: [] },
  { id: 'q4', tag: '사기업 HR(인사)', title: '행정학 전공으로 사기업 인사팀 지원할 때 강점이 있을까요?', author: 's1', anon: false, when: '3일 전', kind: 'public',
    body: '공기업만 생각하다가 사기업 HR도 궁금해졌어요.',
    answers: [
      { by: 'm5', when: '3일 전', text: '조직론, 인사행정 수업이 면접에서 꽤 좋은 이야깃거리가 됐어요.' },
      { by: 'm8', when: '2일 전', text: '설문조사·데이터 분석 경험을 같이 보여 주면 좋아요.' },
    ] },
  { id: 'q5', tag: '지방직 공무원', title: '지방직 합격 후 첫 발령지는 어떻게 정해지나요?', author: 's2', anon: true, when: '4일 전', kind: 'public',
    body: '', answers: [{ by: 'm4', when: '4일 전', text: '시·군·구마다 달라요. 보통 주민센터로 먼저 가는 경우가 많아요.' }] },
  { id: 'q6', tag: 'NGO·국제개발', title: 'NGO 인턴은 학기 중에도 할 수 있나요?', author: 's3', anon: false, when: '5일 전', kind: 'public', body: '', answers: [] },
];

/* ---------- 6. 예시 신고 (관리자 페이지에 보여요) ---------- */
const REPORTS = [
  { id: 'r1', target: 'm9', targetNick: '익명의실', question: 'q1', text: '그런 것도 모르면 한심하네요. 카톡 아이디 알려 주면 알려 줌', reason: '자동 감지: 비하 표현, 연락처 요구', auto: true, when: '오늘 09:12', status: 'new' },
  { id: 'r2', target: 'm5', targetNick: '인사팀바늘', question: 'q4', text: '제 회사 채용 설명회 링크 남겨요. 많이 와 주세요!', reason: '광고·홍보', auto: false, by: 's2', when: '어제 18:40', status: 'new' },
];

// 진로 타래 분류 (실제 사이트에서 선배가 사례를 쓸 때 고르는 칸)
const CASE_CATEGORIES = [
  { id: 'public',  title: '공기업 타래',            color: '#EE6A24', hint: '공기업·공공기관' },
  { id: 'gov',     title: '공무원 타래',            color: '#8C2F39', hint: '국가직·지방직·군무원·교육행정' },
  { id: 'private', title: '사기업 타래',            color: '#A8691A', hint: '인사·홍보·금융·노무 등' },
  { id: 'etc',     title: '복지·병원·NGO·연구 타래', color: '#5C4636', hint: '사회복지·병원행정·NGO·연구직' },
];

// 예시 진로 타래 사례 (예시로 둘러보기에서만 보여요). 쓴 사람은 모두 위 예시 선배(MEMBERS)예요.
const THREAD_CASES = [
  { category: 'public', by: 'm1', steps: ['2학년: 전공 학점 관리, 한국사 자격증', '3학년 여름: 공기업 체험형 인턴', '4학년: NCS 스터디 6개월, 자기소개서 첨삭', '졸업 직후 최종 합격'] },
  { category: 'public', by: 'm7', steps: ['3학년: 청년 인턴(채용형)', '전공 시험 대비로 행정학 다시 정리', '면접 스터디 2개월 후 합격'] },
  { category: 'gov', by: 'm2', steps: ['3학년 2학기: PSAT 기출로 적성 확인', '졸업 후 1년 반 전업 수험', '헌법·행정법 → 행정학 → 경제학 순서로 공부', '면접 후 최종 합격'] },
  { category: 'gov', by: 'm4', steps: ['구청 행정 아르바이트로 현장 경험', '4학년부터 9급 준비 1년', '주민센터 발령 후 구청으로 이동'] },
  { category: 'gov', by: 'm10', steps: ['3학년 겨울: 9급 공부 시작, 하루 6시간 계획표', '4학년 1학기: 수업 줄이고 문제 풀이 위주', '졸업 전 필기 합격, 면접 스터디 1개월', '시청 발령'] },
  { category: 'gov', by: 'm12', steps: ['교육 봉사로 학교 현장 경험', '졸업 후 교육행정직 1년 준비', '학교 행정실 근무 후 교육청으로 이동'] },
  { category: 'gov', by: 'm13', steps: ['학생회 활동으로 조직 경험', '전역 후 군무원 행정직 준비 8개월', '면접에서 군 생활 경험을 강점으로'] },
  { category: 'private', by: 'm5', steps: ['2학년: 학생회 활동으로 조직 경험', '3학년: 노무 관련 교양·OPIc', '4학년: HR 인턴 후 정규직 전환'] },
  { category: 'private', by: 'm14', steps: ['2학년: 대학생 서포터즈·기자단', '3학년: 홍보 공모전 수상, 포트폴리오 정리', '4학년: 기업 홍보팀 인턴 후 채용'] },
  { category: 'private', by: 'm15', steps: ['노동법 수업으로 관심 시작', '졸업 후 공인노무사 2년 준비', '노무법인 수습 후 노무사로 근무'] },
  { category: 'private', by: 'm16', steps: ['경제 동아리 임원', '3학년 겨울 은행 인턴', '인적성·면접 준비 후 은행 공채 합격'] },
  { category: 'etc', by: 'm3', steps: ['병원행정사 자격증 취득', '대학병원 원무과 계약직 1년', '정규직 채용으로 이동'] },
  { category: 'etc', by: 'm6', steps: ['해외 봉사단 1년', 'NGO 사업팀 인턴', '사업 담당자로 채용, 해외 파견'] },
  { category: 'etc', by: 'm8', steps: ['학부 연구 보조(RA)', '행정학 석사', '정책연구원 연구원'] },
  { category: 'etc', by: 'm11', steps: ['복지관 봉사 2년', '사회복지사 2급 취득(학점 이수)', '현장 실습 기관에 채용'] },
  { category: 'etc', by: 'm17', steps: ['3학년부터 교수님 연구 보조(RA)', '통계 분석(사회조사분석사) 공부', '석사 후 공공기관 연구원 입사'] },
];

/* ---------- 7. 같은 뜻 말 정리 ----------
   목록에 없는 말을 직접 적으면, 아래에서 같은 뜻을 찾아 목록 항목으로 바꿔 넣어요.
   그래야 "컴활"이라고 쓴 사람과 "컴퓨터활용능력"을 고른 사람이 실로 이어져요.
   왼쪽: 목록 항목, 오른쪽: 사람들이 흔히 쓰는 말 (띄어쓰기·대소문자는 상관없어요) */
const SYNONYMS = {
  '공기업 행정직': ['공기업', '공공기관', '공사', '공단', '공기업사무'],
  '국가직 공무원': ['국가직', '7급', '국가공무원', '행정고시', '5급'],
  '지방직 공무원': ['지방직', '9급', '지방공무원', '구청', '시청'],
  '경찰·소방 행정': ['경찰', '소방', '경찰행정', '소방행정'],
  '공공기관 연구직': ['연구직', '국책연구원'],
  '사기업 HR(인사)': ['인사', 'hr', '인사팀', '인사담당'],
  '사무직·경영지원': ['사무직', '경영지원', '총무'],
  '마케팅·홍보': ['마케팅', '홍보'],
  '병원행정': ['병원', '원무', '원무과'],
  'NGO·국제개발': ['ngo', '국제개발', 'npo', 'oda'],
  '교육행정': ['교육행정직', '교육청', '학교행정'],
  '언론·출판': ['언론', '기자', '출판'],
  '법무·노무': ['노무', '법무', '노무사'],
  '금융권': ['은행', '금융', '증권', '보험'],
  '보건·의료': ['보건', '의료'],
  'IT·디지털': ['it', '디지털'],
  '도시·지역': ['도시', '지역', '도시계획'],
  '경제·금융': ['경제'],
  '안전·재난': ['안전', '재난'],
  '여성·가족': ['여성', '가족'],
  '컴퓨터활용능력': ['컴활', '컴활1급', '컴활2급', '컴퓨터활용'],
  '한국사능력검정': ['한국사', '한능검', '한국사1급', '한국사능력검정시험'],
  'TOEIC': ['토익'],
  'OPIc': ['오픽'],
  'TOEIC Speaking': ['토스', '토익스피킹'],
  '사회조사분석사': ['사조사'],
  '사회복지사': ['사복', '사회복지사2급', '사회복지사1급'],
  '정보처리기사': ['정처기'],
  '공기업·공공기관 인턴': ['공기업인턴', '공공기관인턴', '체험형인턴', '채용형인턴', '청년인턴'],
  '사기업 인턴': ['기업인턴', '회사인턴'],
  '학생회·과대': ['학생회', '과대', '과대표'],
  '해외 경험(교환·어학연수)': ['교환학생', '어학연수', '워킹홀리데이'],
  '연구 보조(RA)': ['ra', '연구보조', '연구조교'],
  '교육 봉사·멘토링': ['멘토링', '교육봉사', '멘토'],
  '서포터즈·기자단': ['서포터즈', '기자단'],
};
