/* =====================================================================
   Hank 데이터 파일
   - 가입·프로필에서 고르는 선택지, 입력 항목, 예시 회원·질문이 모두 여기 있어요.
   - 팀 피드백으로 항목을 바꿀 때는 이 파일만 고치면 가입 화면, 내 프로필,
     관리자 페이지에 한꺼번에 반영돼요.
   ===================================================================== */

/* ---------- 1. 선택지 목록 ---------- */

// 관심 직무: 1차 분류(버튼) → 누르면 작은 창에 하위 분류가 떠요.
//   - 공무원: 공무원임용시험령의 직종·직렬 구분을 행정학과에 맞게 추렸어요.
//   - 공기업·공공기관: 「공공기관의 운영에 관한 법률」의 기관 유형 + 국가직무능력표준(NCS) 직무분류.
//   - 사기업: 기업 규모 구분 + NCS 직무분류(경영·회계·사무, 영업판매, 정보통신 등)와 팀원 메모를 합쳤어요.
//   저장되는 값은 "1차 · 항목" 모양이에요. (예: '공무원 · 일반행정') 같은 1차끼리 실이 이어져요.
const JOB_TREE = [
  { id: 'gov', title: '공무원', icon: '🏛️', groups: [
    { title: '공무원 유형', items: ['국가직', '지방직', '특정직(경찰·소방·외무)', '군무원', '국회·법원직'] },
    { title: '직렬(하는 일)', items: ['일반행정', '교육행정', '세무', '관세', '고용노동', '사회복지', '출입국관리', '검찰', '교정', '보호', '통계', '감사', '전산', '시설·기술', '보건·간호', '경찰', '소방', '외교'] },
  ] },
  { id: 'public', title: '공기업·공공기관', icon: '🏢', groups: [
    { title: '기관 유형', items: ['공기업', '준정부기관', '기타공공기관', '지방공기업', '정부출연 연구기관'] },
    { title: '직무', items: ['사무행정(일반)', '경영기획', '인사·총무', '재무·회계', '홍보', '사업운영', '고객상담', '전산·IT', '연구'] },
  ] },
  { id: 'private', title: '사기업', icon: '💼', groups: [
    { title: '기업 유형', items: ['대기업', '중견기업', '중소기업', '스타트업', '외국계 기업', '금융권', '전문기업'] },
    { title: '직무', items: ['HR(인사)', '사무직·경영지원', '기획·전략', '마케팅·홍보', '국내영업', '해외영업', '재무·회계', 'IT·개발', '데이터·AI', '연구·개발', '생산·품질관리', '디자인·콘텐츠', '물류·유통', '건설·건축', '법무·노무', '서비스·고객관리', '컨설팅', '창업'] },
  ] },
  { id: 'ngo', title: '비영리·국제', icon: '🌏', groups: [
    { title: '기관 유형', items: ['NGO·시민단체', '국제기구', '사회적기업·협동조합', '재단·복지기관'] },
    { title: '직무', items: ['사업 기획·운영', '국제개발협력(ODA)', '사회복지 실무', '모금·후원', '홍보·캠페인'] },
  ] },
  { id: 'research', title: '연구·교육', icon: '📚', groups: [
    { title: '기관 유형', items: ['국책연구기관', '민간연구소', '대학·대학원', '학교·교육기관'] },
    { title: '직무', items: ['정책연구', '연구 보조·행정', '대학원 진학', '대학 교직원', '교육·강의'] },
  ] },
  { id: 'etc', title: '전문직·기타', icon: '🧭', groups: [
    { title: '분야', items: ['병원행정', '공인노무사', '행정사', '감정평가사', '법조(로스쿨)', '회계사·세무사', '언론·기자', '출판·방송'] },
  ] },
];
// 펼친 목록: [{ value: '공무원 · 일반행정', label: '일반행정', cat: '공무원', catId: 'gov', group: '직렬(하는 일)' }, ...]
const JOB_ITEMS = JOB_TREE.flatMap((c) => c.groups.flatMap((g) => g.items.map((i) => ({ value: `${c.title} · ${i}`, label: i, cat: c.title, catId: c.id, group: g.title }))));
const JOBS = JOB_ITEMS.map((x) => x.value);
// '공무원 · 일반행정' → 공무원 (1차 분류 찾기)
const jobCat = (v) => JOB_TREE.find((c) => String(v || '').startsWith(c.title + ' · ')) || null;

// 관심 분야: 관심 직무처럼 큰 분류(버튼) → 누르면 작은 창에서 세부 분야를 골라요.
//   워크넷·잡코리아의 산업 분류를 참고해 행정학과에 맞게 추렸어요. 정책 주제(복지·환경 등)도 함께 넣었어요.
//   저장되는 값은 세부 분야 이름 그대로예요. (예: '복지') 같은 분야를 고른 사람끼리 실이 이어져요.
const FIELD_TREE = [
  { id: 'public', title: '공공·행정', icon: '🏛️', groups: [
    { title: '세부 분야', items: ['행정', '법·제도', '도시·지역', '안전·재난', '국방·외교', '조세·재정', '전자정부·공공데이터'] },
  ] },
  { id: 'welfare', title: '사회·복지', icon: '🤝', groups: [
    { title: '세부 분야', items: ['복지', '노동', '인권', '청년', '여성·가족', '아동·노인', '장애인', '다문화'] },
  ] },
  { id: 'finance', title: '금융·보험', icon: '💰', groups: [
    { title: '세부 분야', items: ['경제·금융', '은행', '증권·자산운용', '보험', '핀테크', '회계·세무'] },
  ] },
  { id: 'it', title: 'IT·플랫폼', icon: '💻', groups: [
    { title: '세부 분야', items: ['IT·디지털', '플랫폼·이커머스', '데이터·AI', '게임', '통신', '창업·벤처'] },
  ] },
  { id: 'media', title: '미디어·콘텐츠', icon: '🎬', groups: [
    { title: '세부 분야', items: ['언론·미디어', '방송·영상', '출판', '광고·홍보', '문화·예술', '관광·스포츠', '엔터테인먼트'] },
  ] },
  { id: 'edu', title: '교육', icon: '🎓', groups: [
    { title: '세부 분야', items: ['교육', '평생교육', '에듀테크', '대학 행정'] },
  ] },
  { id: 'make', title: '제조·에너지·건설', icon: '🏭', groups: [
    { title: '세부 분야', items: ['제조', '반도체·전자', '자동차·조선', '화학·바이오', '에너지·전력', '건설', '국토·부동산'] },
  ] },
  { id: 'retail', title: '유통·소비재', icon: '🛒', groups: [
    { title: '세부 분야', items: ['유통·물류', '식품·외식', '패션·뷰티', '농업·식품'] },
  ] },
  { id: 'health', title: '보건·환경', icon: '🌿', groups: [
    { title: '세부 분야', items: ['보건·의료', '제약·바이오헬스', '환경·기후'] },
  ] },
  { id: 'consult', title: '컨설팅·법률', icon: '📊', groups: [
    { title: '세부 분야', items: ['경영 컨설팅', '공공 컨설팅', '법률·노무', '회계법인'] },
  ] },
  { id: 'global', title: '국제·NGO', icon: '🌏', groups: [
    { title: '세부 분야', items: ['국제', '국제개발협력', 'NGO·시민사회', '사회적경제'] },
  ] },
  { id: 'research', title: '연구·학계', icon: '📚', groups: [
    { title: '세부 분야', items: ['정책연구', '사회과학 연구', '대학원·학계'] },
  ] },
];
// 자격증: 지금처럼 둥근 버튼으로 골라요. 큐넷(Q-Net)·사람인 자격증 분류를 참고해 묶었어요.
const CERT_TREE = [
  { title: '어학', items: ['TOEIC', 'TOEIC Speaking', 'OPIc', 'TEPS', 'TOEFL', 'IELTS', 'JLPT', 'JPT', 'HSK', 'DELE·DELF'] },
  { title: 'IT·컴퓨터', items: ['컴퓨터활용능력', 'MOS', 'ITQ', '워드프로세서', '정보처리기사', '경영정보시각화', 'ADsP', 'SQLD', '빅데이터분석기사'] },
  { title: '금융·회계', items: ['전산회계', '전산세무', 'FAT·TAT', '재경관리사', '회계관리', 'ERP정보관리사', '매경TEST·TESAT', '투자자산운용사', '펀드투자권유자문인력', 'AFPK', '신용분석사'] },
  { title: '사무·행정', items: ['한국사능력검정', 'KBS한국어', '사회조사분석사', '행정사', '비서', '직업상담사', '공인노무사'] },
  { title: '기타', items: ['사회복지사', '병원행정사', '보건교육사', '청소년지도사', '평생교육사', '운전면허'] },
];
// 경력 사항: 유형을 고르면 작은 창에서 기관명·기간·한 줄 설명을 적어요. 여러 개 적을 수 있고, 항목마다 비공개로 할 수 있어요.
//   (사람인·잡코리아 이력서의 경력·대외활동 구분을 참고했어요)
const CAREER_TYPES = [
  { title: '인턴', icon: '🪪', ph: '예: OO공사 / 2024.07~08 / 체험형 인턴, 민원 응대 보조' },
  { title: '정규직', icon: '💼', ph: '예: OO기업 / 인사팀 사원' },
  { title: '계약직', icon: '📄', ph: '예: OO구청 / 기간제 행정 보조' },
  { title: '아르바이트', icon: '⏱️', ph: '예: OO행정복지센터 / 근로 장학생' },
  { title: '대외활동', icon: '📣', ph: '예: OO부 청년 서포터즈 3기' },
  { title: '공모전', icon: '🏆', ph: '예: OO시 정책 아이디어 공모전 우수상' },
  { title: '동아리·학생회', icon: '🎪', ph: '예: 행정학과 학생회 / 학술부장' },
  { title: '교내활동', icon: '🏫', ph: '예: 학과 학술제 / 발표팀 팀장' },
  { title: '봉사', icon: '🤲', ph: '예: OO복지관 / 아동 학습 멘토링' },
  { title: '연구실', icon: '🔬', ph: '예: OO연구소 / 학부 연구생(RA)' },
  { title: '창업', icon: '🚀', ph: '예: 교내 창업 동아리 / 공동 창업' },
  { title: '해외 경험', icon: '✈️', ph: '예: OO대학교 교환학생' },
  { title: '기타', icon: '🧵', ph: '예: 직접 적어 주세요' },
];
const CAREER_TREE = [{ title: '경력 유형', items: CAREER_TYPES.map((t) => t.title) }];
// 예전 경력 버튼 값 → 새 유형 (이미 가입한 회원은 12번째 SQL과 화면이 함께 바꿔요)
const CAREER_LEGACY = {
  '공기업·공공기관 인턴': '인턴', '사기업 인턴': '인턴', '공기업 인턴': '인턴',
  '행정기관 근로·아르바이트': '아르바이트', '행정기관 아르바이트': '아르바이트', '행정 실무': '아르바이트',
  '연구 보조(RA)': '연구실', '연구': '연구실',
  '공모전 참가': '공모전', '공모전 수상': '공모전', '교외 공모전': '공모전', '수상': '공모전',
  '서포터즈·기자단': '대외활동', '봉사활동': '봉사', '교육 봉사·멘토링': '봉사',
  '학생회·과대': '동아리·학생회', '동아리 임원': '동아리·학생회', '리더십': '동아리·학생회',
  '해외 경험(교환·어학연수)': '해외 경험', '창업 경험': '창업',
};
const careerType = (v) => CAREER_LEGACY[v] || v;
// 전공 한 줄: '심화전공 · 복수전공 경영학과 · 부전공 심리학과' (없으면 빈칸)
const majorText = (m) => [m && m.advancedMajor ? '심화전공' : '', m && m.doubleMajor ? '복수전공 ' + m.doubleMajor : '', m && m.minor ? '부전공 ' + m.minor : ''].filter(Boolean).join(' · ');
// 경력 유형 아이콘·색 (경력 카드에 써요)
const careerIcon = (t) => (CAREER_TYPES.find((x) => x.title === t) || { icon: '🧵' }).icon;
const CAREER_COLORS = ['#EE6A24', '#8C2F39', '#A8691A', '#B8892B', '#4F6B3A', '#C0502A', '#6A5648', '#7A4E8C', '#2F6B6B', '#B84A15', '#3E6E8E', '#5C4636'];
const careerColor = (t) => CAREER_COLORS[Math.max(0, CAREER_TYPES.findIndex((x) => x.title === t)) % CAREER_COLORS.length];
// 경력 카드 한 장: 아이콘 + 기관명·활동 이름 + 기간 (누르면 자세히)
const careerTile = (c, attrs = '') => `<button type="button" class="c-tile${c.open === false ? ' closed' : ''}" style="--cc:${careerColor(c.type)}" title="${escH(careerLine(c))} · 누르면 자세히" ${attrs}>
  <span class="c-ico" aria-hidden="true">${careerIcon(c.type)}</span>
  <span class="c-tbody"><span class="c-org">${escH(c.org || c.type)}</span>
  <span class="c-per">${escH(careerPeriod(c) || c.type)}${c.open === false ? ' · 🔒 비공개' : ''}</span></span></button>`;
const escH = (v) => String(v ?? '').replace(/[&<>"']/g, (x) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[x]));
// 경력 한 줄: '인턴 · OO공사 (2024.07~2024.08)'
const careerPeriod = (c) => { const f = (x) => String(x || '').replace('-', '.'); return c.from ? `${f(c.from)} ~ ${c.now ? '진행 중' : f(c.to) || ''}` : ''; };
const careerLine = (c) => [c.type, c.org].filter(Boolean).join(' · ');
const FIELDS = FIELD_TREE.flatMap((c) => c.groups.flatMap((g) => g.items));
// 관리자 화면처럼 '큰 분류 → 항목' 목록이 필요할 때
const FIELD_GROUPS = FIELD_TREE.map((c) => ({ title: c.title, items: c.groups.flatMap((g) => g.items) }));
const CERTS = CERT_TREE.flatMap((g) => g.items);
const CAREERS = CAREER_TYPES.map((t) => t.title);

// 예전 항목 이름 → 새 이름 (이미 가입한 회원의 값을 자동으로 바꿔요. 데이터베이스는 10번째 SQL이 바꿔요)
const LEGACY_VALUES = {
  '공기업 행정직': '공기업·공공기관 · 사무행정(일반)', '국가직 공무원': '공무원 · 국가직', '지방직 공무원': '공무원 · 지방직',
  '군무원': '공무원 · 군무원', '경찰·소방 행정': '공무원 · 특정직(경찰·소방·외무)', '공공기관 연구직': '공기업·공공기관 · 연구',
  '사기업 HR(인사)': '사기업 · HR(인사)', '사무직·경영지원': '사기업 · 사무직·경영지원', '기획·전략': '사기업 · 기획·전략',
  '마케팅·홍보': '사기업 · 마케팅·홍보', '병원행정': '전문직·기타 · 병원행정', 'NGO·국제개발': '비영리·국제 · 국제개발협력(ODA)',
  '사회복지': '비영리·국제 · 사회복지 실무', '교육행정': '공무원 · 교육행정', '정책연구': '연구·교육 · 정책연구',
  '언론·출판': '전문직·기타 · 언론·기자', '법무·노무': '사기업 · 법무·노무', '금융권': '사기업 · 금융권',
  '컨설팅': '사기업 · 컨설팅', '창업': '사기업 · 창업',
  '환경': '환경·기후', '교외 공모전': '공모전 참가', '행정기관 아르바이트': '행정기관 근로·아르바이트',
};
const upgradeValue = (v) => LEGACY_VALUES[v] || v;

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
      { key: 'majors', label: '복수전공·부전공·심화전공 (선택)', type: 'major', hint: '해당하는 것만 적어 주세요. 실 잇기에서 다른 회원도 볼 수 있어요.' },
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
      { key: 'job', label: '지금 직무', type: 'jobselect', required: true, hint: '아직 취업 전이면 ‘구직 중’을 골라 주세요.' },
      { key: 'company', label: '회사·기관 이름', type: 'text', private: true, placeholder: '예: OO공사' },
      { key: 'topics', label: '후배에게 답해 줄 수 있는 주제', type: 'text', placeholder: '예: NCS, 인턴, 자기소개서' },
    ],
  },
  {
    id: 'jobs', title: '관심 직무', titleAlumni: '거쳐 온 직무', thread: '가고 싶은 길',
    desc: '먼저 큰 분류를 누르고, 작은 창에서 해당하는 걸 여러 개 골라 주세요. 목록에 없으면 직접 적어도 돼요.',
    descAlumni: '지금까지 해 본 일을 모두 골라 주세요. 후배와 실을 잇는 기준이 돼요.',
    fields: [{ key: 'jobs', type: 'tree', tree: 'JOB_TREE', custom: true, required: true }],
  },
  {
    id: 'fields', title: '관심 분야', thread: '마음이 가는 곳',
    desc: '직무와 별개로 관심 있는 산업·주제예요. 먼저 큰 분류를 누르고, 작은 창에서 세부 분야를 골라 주세요. 같은 분야를 고른 선후배끼리 실이 이어져요.',
    fields: [{ key: 'fields', type: 'tree', tree: 'FIELD_TREE', custom: true }],
  },
  {
    id: 'certs', title: '가지고 있는 자격증', thread: '실 한 가닥 더', optional: true,
    desc: '관심 있는 자격증이 아니라, 지금 가지고 있는(딴) 자격증을 골라 주세요. 선택이지만 적어 줄수록 더 많은 실이 이어질 수 있어요.',
    fields: [
      { key: 'certs', type: 'cats', tree: 'CERT_TREE', custom: true },
    ],
  },
  {
    id: 'careers', title: '경력 사항', thread: '걸어온 길', optional: true,
    desc: '선택이에요. 유형을 누르고 기관명·기간·한 줄 설명을 적어 주세요. 여러 개 적을 수 있고, 항목마다 비공개로 할 수 있어요. 인턴, 공모전, 봉사처럼 작은 경험도 좋아요.',
    fields: [
      { key: 'careers', type: 'careerlist' },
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

// 진로 타래 분류 (실제 사이트에서 선배가 사례를 쓸 때 고르는 칸)
const CASE_CATEGORIES = [   // 관심 직무의 1차 분류와 같아요. 졸업생의 '지금 직무'로 자동으로 골라져요.
  { id: 'gov',      title: '공무원 타래',          color: '#8C2F39', hint: '국가직·지방직·특정직·군무원' },
  { id: 'public',   title: '공기업·공공기관 타래', color: '#EE6A24', hint: '공기업·준정부기관·공공기관' },
  { id: 'private',  title: '사기업 타래',          color: '#A8691A', hint: '대기업·중소기업·금융권·스타트업' },
  { id: 'ngo',      title: '비영리·국제 타래',     color: '#4F6B3A', hint: 'NGO·국제기구·사회적기업' },
  { id: 'research', title: '연구·교육 타래',       color: '#B8892B', hint: '연구기관·대학원·교육기관' },
  { id: 'etc',      title: '전문직·기타 타래',     color: '#5C4636', hint: '병원행정·노무사·언론 등' },
];

/* ---------- 7. 같은 뜻 말 정리 ----------
   목록에 없는 말을 직접 적으면, 아래에서 같은 뜻을 찾아 목록 항목으로 바꿔 넣어요.
   그래야 "컴활"이라고 쓴 사람과 "컴퓨터활용능력"을 고른 사람이 실로 이어져요.
   왼쪽: 목록 항목, 오른쪽: 사람들이 흔히 쓰는 말 (띄어쓰기·대소문자는 상관없어요) */
const SYNONYMS = {
  '공기업·공공기관 · 공기업': ['공기업', '공사', '공단'],
  '공기업·공공기관 · 사무행정(일반)': ['공기업사무', '공기업행정', '공공기관사무', '공기업행정직'],
  '공무원 · 국가직': ['국가직', '국가공무원', '7급', '5급', '행정고시'],
  '공무원 · 지방직': ['지방직', '지방공무원', '9급', '구청', '시청'],
  '공무원 · 일반행정': ['일반행정직', '행정직'],
  '공무원 · 교육행정': ['교육행정직', '교육청', '학교행정'],
  '공무원 · 경찰': ['경찰', '경찰공무원', '경찰행정'],
  '공무원 · 소방': ['소방', '소방공무원', '소방행정'],
  '공무원 · 군무원': ['군무원행정'],
  '공기업·공공기관 · 연구': ['국책연구원', '연구직'],
  '사기업 · HR(인사)': ['인사', 'hr', '인사팀', '인사담당'],
  '사기업 · 사무직·경영지원': ['사무직', '경영지원', '총무'],
  '사기업 · 마케팅·홍보': ['마케팅', '홍보'],
  '사기업 · 금융권': ['은행', '금융', '증권', '보험', '금융권'],
  '사기업 · 법무·노무': ['법무', '노무'],
  '전문직·기타 · 병원행정': ['병원', '원무', '원무과', '병원행정'],
  '전문직·기타 · 공인노무사': ['노무사'],
  '전문직·기타 · 언론·기자': ['언론', '기자'],
  '비영리·국제 · 국제개발협력(ODA)': ['ngo', '국제개발', 'npo', 'oda', 'koica'],
  '연구·교육 · 정책연구': ['정책연구원'],
  '보건·의료': ['보건', '의료'],
  'IT·디지털': ['it', '디지털'],
  '도시·지역': ['도시', '지역', '도시계획'],
  '경제·금융': ['경제'],
  '안전·재난': ['안전', '재난'],
  '여성·가족': ['여성', '가족'],
  '환경·기후': ['환경', '기후'],
  '컴퓨터활용능력': ['컴활', '컴활1급', '컴활2급', '컴퓨터활용'],
  '한국사능력검정': ['한국사', '한능검', '한국사1급', '한국사능력검정시험'],
  'TOEIC': ['토익'],
  'OPIc': ['오픽'],
  'TOEIC Speaking': ['토스', '토익스피킹'],
  'TEPS': ['텝스'],
  '사회조사분석사': ['사조사'],
  '사회복지사': ['사복', '사회복지사2급', '사회복지사1급'],
  '정보처리기사': ['정처기'],
  'ADsP': ['adsp', '데이터분석준전문가'],
  'SQLD': ['sqld', 'sql개발자'],
  '빅데이터분석기사': ['빅분기'],
  '행정': ['공공행정'],
  '법률·노무': ['노무', '법률'],
  '국제개발협력': ['oda', '국제개발'],
  'NGO·시민사회': ['ngo', '시민단체', 'npo'],
  '데이터·AI': ['데이터', 'ai', '인공지능'],
  '광고·홍보': ['광고', '홍보'],
  '유통·물류': ['유통', '물류'],
  '은행': ['은행권'],
};

/* =====================================================================
   예시로 둘러보기 (시연용 가상 데이터) — 실제 사람·회사가 아니에요
   처음 화면의 '예시로 둘러보기'에서만 쓰여요. 실제 Supabase에는 저장되지 않아요.
   - 위쪽 띠에서 보는 사람을 바꿀 수 있어요: 재학생(털실초보) · 졸업생(주황털실) · 진로국 관리자
   - 예시 화면에서 쓴 질문·답변·신고·관리자 처리는 브라우저 탭을 닫거나 '예시 둘러보기 끝내기'를
     누를 때까지만 기억돼요. (다른 사람에게는 보이지 않아요)
   - 날짜는 'N일 전'처럼 지금을 기준으로 적어요. (영상을 언제 찍어도 최근 글로 보여요)
   - name·studentId·phone·company 는 관리자 화면에서만 보여요.
   ===================================================================== */
const MEMBERS = [
  // ----- 졸업생 -----
  { id: 'm1', advancedMajor: true, type: 'alumni', name: '김하늘', nickname: '주황털실', studentId: '201301120', phone: '010-0000-1101', gradYear: 2019, job: '공기업·공공기관 · 사무행정(일반)', company: 'OO공사', topics: 'NCS · 인턴 경험 · 자기소개서', jobs: ['공기업·공공기관 · 공기업', '공기업·공공기관 · 사무행정(일반)', '공기업·공공기관 · 경영기획'], fields: ['행정', '도시·지역'], certs: ['컴퓨터활용능력', '한국사능력검정', 'TOEIC'], careers: ['공기업·공공기관 인턴', '공모전 수상'], threads: 12, joinedDays: 40 },
  { id: 'm2', type: 'alumni', name: '이도윤', nickname: '7급가는길', studentId: '201102450', phone: '010-0000-1102', gradYear: 2017, job: '공무원 · 국가직', company: 'OO부', topics: '공부 순서 · 면접 · 공직 생활', jobs: ['공무원 · 국가직', '공무원 · 일반행정'], fields: ['행정', '경제·금융'], certs: ['한국사능력검정'], careers: ['학생회·과대', '교육 봉사·멘토링'], threads: 8, joinedDays: 39 },
  { id: 'm3', type: 'alumni', name: '박서연', nickname: '원무과실타래', studentId: '201403180', phone: '010-0000-1103', gradYear: 2020, job: '전문직·기타 · 병원행정', company: 'OO대학교병원', topics: '병원 취업 · 자격증 · 직무 전환', jobs: ['전문직·기타 · 병원행정'], fields: ['보건·의료', '복지'], certs: ['병원행정사', '컴퓨터활용능력'], careers: ['봉사활동'], threads: 5, joinedDays: 37 },
  { id: 'm4', type: 'alumni', name: '최지호', nickname: '구청다니는실', studentId: '201504070', phone: '010-0000-1104', gradYear: 2021, job: '공무원 · 지방직', company: 'OO구청', topics: '지방직 시험 · 민원 업무 · 순환 근무', jobs: ['공무원 · 지방직', '공무원 · 일반행정'], fields: ['행정', '복지', '안전·재난'], certs: ['한국사능력검정', '컴퓨터활용능력'], careers: ['행정기관 근로·아르바이트'], threads: 7, joinedDays: 36 },
  { id: 'm5', doubleMajor: '경영학과', type: 'alumni', name: '정유나', nickname: '인사팀바늘', studentId: '201205330', phone: '010-0000-1105', gradYear: 2018, job: '사기업 · HR(인사)', company: 'OO전자', topics: '행정학과에서 사기업 가기 · HR 직무', jobs: ['사기업 · 대기업', '사기업 · HR(인사)', '사기업 · 사무직·경영지원'], fields: ['노동', '청년'], certs: ['OPIc', '사회조사분석사'], careers: ['사기업 인턴', '학생회·과대', '공모전 수상'], threads: 9, joinedDays: 34 },
  { id: 'm6', type: 'alumni', name: '한예준', nickname: '멀리가는실', studentId: '201006110', phone: '010-0000-1106', gradYear: 2016, job: '비영리·국제 · 국제개발협력(ODA)', company: 'OO국제협력단체', topics: 'NGO 채용 · 해외 파견 · 봉사 경험', jobs: ['비영리·국제 · NGO·시민단체', '비영리·국제 · 국제개발협력(ODA)'], fields: ['국제개발협력', '인권', '교육'], certs: ['TOEIC', 'OPIc'], careers: ['해외 경험(교환·어학연수)', '봉사활동'], threads: 4, joinedDays: 33 },
  { id: 'm7', type: 'alumni', name: '윤채아', nickname: '기획하는코바늘', studentId: '201607220', phone: '010-0000-1107', gradYear: 2022, job: '공기업·공공기관 · 경영기획', company: 'OO공단', topics: '청년 인턴 · 공기업 면접 · 전공 시험', jobs: ['공기업·공공기관 · 준정부기관', '공기업·공공기관 · 경영기획'], fields: ['환경·기후', '행정'], certs: ['컴퓨터활용능력', 'TOEIC Speaking'], careers: ['공기업·공공기관 인턴', '서포터즈·기자단'], threads: 3, joinedDays: 30 },
  { id: 'm8', type: 'alumni', name: '오승민', nickname: '정책뜨개', studentId: '200908150', phone: '010-0000-1108', gradYear: 2015, job: '연구·교육 · 정책연구', company: 'OO정책연구원', topics: '대학원 진학 · 연구직 · 보고서 쓰기', jobs: ['연구·교육 · 국책연구기관', '연구·교육 · 정책연구'], fields: ['행정', '교육', '도시·지역'], certs: ['사회조사분석사'], careers: ['연구 보조(RA)', '공모전 수상'], threads: 6, joinedDays: 27 },
  { id: 'm9', type: 'alumni', name: '조태현', nickname: '익명의실', studentId: '201709300', phone: '010-0000-1109', gradYear: 2023, job: '사기업 · 사무직·경영지원', company: 'OO상사', topics: '사무직 취업', jobs: ['사기업 · 중소기업', '사기업 · 사무직·경영지원'], fields: ['경제·금융'], certs: ['MOS'], careers: [], threads: 0, joinedDays: 11 },
  { id: 'm10', type: 'alumni', name: '배수아', nickname: '실뜨기주무관', studentId: '201802140', phone: '010-0000-1110', gradYear: 2024, job: '공무원 · 지방직', company: 'OO시청', topics: '9급 단기 합격 · 시청 업무 · 공부 계획', jobs: ['공무원 · 지방직', '공무원 · 일반행정'], fields: ['행정', '청년'], certs: ['한국사능력검정', '컴퓨터활용능력'], careers: ['행정기관 근로·아르바이트', '동아리 임원'], threads: 6, joinedDays: 26 },
  { id: 'm11', type: 'alumni', name: '신도현', nickname: '복지관실타래', studentId: '201509230', phone: '010-0000-1111', gradYear: 2021, job: '비영리·국제 · 사회복지 실무', company: 'OO종합사회복지관', topics: '사회복지사 자격증 · 현장 실습 · 복지관 채용', jobs: ['비영리·국제 · 재단·복지기관', '비영리·국제 · 사회복지 실무'], fields: ['복지', '청년', '여성·가족'], certs: ['사회복지사', '컴퓨터활용능력'], careers: ['봉사활동', '교육 봉사·멘토링'], threads: 5, joinedDays: 25 },
  { id: 'm12', type: 'alumni', name: '문가은', nickname: '교육청한올', studentId: '201405040', phone: '010-0000-1112', gradYear: 2020, job: '공무원 · 교육행정', company: 'OO교육청', topics: '교육행정직 시험 · 학교 행정실 생활', jobs: ['공무원 · 지방직', '공무원 · 교육행정'], fields: ['교육', '행정'], certs: ['한국사능력검정'], careers: ['교육 봉사·멘토링'], threads: 4, joinedDays: 24 },
  { id: 'm13', type: 'alumni', name: '장우진', nickname: '군무원매듭', studentId: '201603110', phone: '010-0000-1113', gradYear: 2022, job: '공무원 · 군무원', company: 'OO사령부', topics: '군무원 행정직 · 전역 후 준비 · 면접', jobs: ['공무원 · 군무원'], fields: ['국방·외교', '안전·재난'], certs: ['한국사능력검정', '컴퓨터활용능력'], careers: ['학생회·과대'], threads: 3, joinedDays: 23 },
  { id: 'm14', doubleMajor: '미디어커뮤니케이션학과', type: 'alumni', name: '류하린', nickname: '홍보하는뜨개', studentId: '201308260', phone: '010-0000-1114', gradYear: 2019, job: '사기업 · 마케팅·홍보', company: 'OO기업', topics: '홍보 직무 · 포트폴리오 · 대외활동', jobs: ['사기업 · 중견기업', '사기업 · 마케팅·홍보', '사기업 · 기획·전략'], fields: ['문화·예술', '언론·미디어'], certs: ['TOEIC', 'MOS'], careers: ['서포터즈·기자단', '공모전 수상', '사기업 인턴'], threads: 7, joinedDays: 20 },
  { id: 'm15', type: 'alumni', name: '권태윤', nickname: '노무하는실', studentId: '201201170', phone: '010-0000-1115', gradYear: 2018, job: '전문직·기타 · 공인노무사', company: 'OO노무법인', topics: '공인노무사 시험 · 노무 실무', jobs: ['전문직·기타 · 공인노무사', '사기업 · 법무·노무'], fields: ['노동', '인권', '법·제도'], certs: ['한국사능력검정'], careers: ['연구 보조(RA)'], threads: 2, joinedDays: 19 },
  { id: 'm16', type: 'alumni', name: '홍서진', nickname: '금고지기실', studentId: '201704020', phone: '010-0000-1116', gradYear: 2023, job: '사기업 · 금융권', company: 'OO은행', topics: '은행 공채 · 금융 자격증 · 인적성', jobs: ['사기업 · 금융권', '사기업 · 사무직·경영지원'], fields: ['경제·금융'], certs: ['TOEIC', '컴퓨터활용능력', '매경TEST·TESAT'], careers: ['사기업 인턴', '동아리 임원'], threads: 4, joinedDays: 18 },
  { id: 'm17', type: 'alumni', name: '남지안', nickname: '연구원한타래', studentId: '201106280', phone: '010-0000-1117', gradYear: 2017, job: '공기업·공공기관 · 연구', company: 'OO연구원', topics: '대학원 · 연구 보조 · 통계 분석', jobs: ['공기업·공공기관 · 정부출연 연구기관', '공기업·공공기관 · 연구', '연구·교육 · 대학원 진학'], fields: ['도시·지역', '환경·기후', '행정'], certs: ['사회조사분석사', 'TOEIC'], careers: ['연구 보조(RA)', '공모전 참가'], threads: 5, joinedDays: 16 },
  // ----- 재학생 -----
  { id: 's1', minor: '경영학과', type: 'student', name: '김행크', nickname: '털실초보', studentId: '202432000', phone: '010-0000-2201', grade: '3학년', jobs: ['공기업·공공기관 · 공기업', '공기업·공공기관 · 사무행정(일반)', '사기업 · 기획·전략'], fields: ['환경·기후', '행정'], certs: ['컴퓨터활용능력', 'TOEIC'], careers: ['봉사활동', '공모전 참가'], threads: 0, joinedDays: 22 },
  { id: 's2', type: 'student', name: '강민서', nickname: '실끝잡기', studentId: '202204560', phone: '010-0000-2202', grade: '4학년', jobs: ['공무원 · 국가직', '공무원 · 일반행정'], fields: ['행정'], certs: ['한국사능력검정'], careers: ['학생회·과대'], threads: 0, joinedDays: 21 },
  { id: 's3', type: 'student', name: '임하은', nickname: '병원가고싶은실', studentId: '202407890', phone: '010-0000-2203', grade: '2학년', jobs: ['전문직·기타 · 병원행정', '비영리·국제 · 사회복지 실무'], fields: ['보건·의료', '복지'], certs: [], careers: ['교육 봉사·멘토링'], threads: 0, joinedDays: 17 },
  { id: 's4', type: 'student', name: '오민재', nickname: '거친말실', studentId: '202503330', phone: '010-0000-2204', grade: '2학년', jobs: ['공무원 · 지방직'], fields: ['행정'], certs: [], careers: [], threads: 0, joinedDays: 12, banned: true },
  { id: 's5', type: 'student', name: '정다인', nickname: '잠시쉬는실', studentId: '202102220', phone: '010-0000-2205', grade: '휴학 중', jobs: ['사기업 · 마케팅·홍보'], fields: ['문화·예술'], certs: ['TOEIC'], careers: ['서포터즈·기자단'], threads: 0, joinedDays: 60, withdrawnDays: 30 },
  { id: 's6', type: 'student', name: '윤새봄', nickname: '새내기실타래', studentId: '202605550', phone: '010-0000-2206', grade: '1학년', jobs: ['공기업·공공기관 · 공기업', '공무원 · 국가직'], fields: ['행정', '청년'], certs: [], careers: ['학생회·과대'], threads: 0, joinedDays: 0 },
  // 탈퇴한 지 2년이 지난 회원: 진로국이 관리자 화면에 들어오면 자동으로 완전히 지워져요 (시연용)
  { id: 's7', type: 'student', name: '한지난', nickname: '오래전떠난실', studentId: '201907770', phone: '010-0000-2207', grade: '4학년', jobs: ['공무원 · 국가직'], fields: ['행정'], certs: [], careers: [], threads: 0, joinedDays: 1100, withdrawnDays: 740 },
];

// 예시 질문. when = 지금으로부터 얼마 전, to = 1:1 질문 받는 사람, hidden = 숨긴 이유(word 금지어, ai, report 신고)
const QUESTIONS = [
  { id: 'q1', tag: '공기업·공공기관 · 사무행정(일반)', title: '공기업 NCS는 몇 학년부터 준비하셨나요?', author: 's1', anon: true, when: '2시간 전', kind: 'public',
    body: '3학년인데 아직 NCS를 시작 안 했어요. 선배들은 언제부터, 어떻게 준비하셨는지 궁금해요.',
    answers: [
      { by: 'm1', when: '1시간 전', text: '저는 4학년 1학기부터 스터디로 6개월 했어요. 3학년이면 지금은 전공 학점과 인턴 경험을 먼저 챙기는 게 좋아요.' },
      { by: 'm7', when: '40분 전', text: '저는 3학년 겨울방학에 모듈형 문제집 한 권부터 시작했어요. 너무 이르진 않아요!' },
      { by: 'm4', when: '10분 전', text: '공기업은 아니지만, 필기 공부는 하루 1시간씩이라도 꾸준히 하는 게 제일 중요했어요.' },
    ] },
  { id: 'q2', tag: '공무원 · 국가직', title: '국가직 7급 행정학 공부 순서가 궁금해요', author: 's2', anon: false, when: '어제', kind: 'public',
    body: 'PSAT부터 해야 할지, 전공부터 해야 할지 모르겠어요.',
    answers: [
      { by: 'm2', when: '어제', text: '저는 PSAT 기출로 적성부터 확인하고, 헌법 → 행정법 → 행정학 순서로 갔어요.' },
      { by: 'm9', when: '20시간 전', text: '그런 것도 모르면서 7급 준비한다고요? 자료 필요하면 카톡 아이디 남겨요.', hidden: 'ai' },
      { by: 'm12', when: '15시간 전', text: '교육행정직이었지만 저도 PSAT부터 봤어요. 적성이 맞는지 먼저 확인하면 공부 방향 잡기가 쉬워요.' },
    ] },
  { id: 'q3', tag: '전문직·기타 · 병원행정', title: '병원행정으로 가려면 어떤 자격증이 도움이 되나요?', author: 's3', anon: true, when: '30분 전', kind: 'public', body: '병원행정사 말고도 도움이 되는 자격증이 있을까요?', answers: [] },
  { id: 'q4', tag: '사기업 · HR(인사)', title: '행정학 전공으로 사기업 인사팀 지원할 때 강점이 있을까요?', author: 's1', anon: false, when: '3일 전', kind: 'public',
    body: '공기업만 생각하다가 사기업 HR도 궁금해졌어요.',
    answers: [
      { by: 'm5', when: '3일 전', text: '조직론, 인사행정 수업이 면접에서 꽤 좋은 이야깃거리가 됐어요.' },
      { by: 'm14', when: '3일 전', text: '저희 회사 채용 설명회 링크 남겨요. 많이 와 주세요! (링크)', hidden: 'report' },
      { by: 'm8', when: '2일 전', text: '설문조사·데이터 분석 경험을 같이 보여 주면 좋아요.' },
    ] },
  { id: 'q5', tag: '공무원 · 지방직', title: '지방직 합격 후 첫 발령지는 어떻게 정해지나요?', author: 's2', anon: true, when: '4일 전', kind: 'public',
    body: '', answers: [{ by: 'm4', when: '4일 전', text: '시·군·구마다 달라요. 보통 주민센터로 먼저 가는 경우가 많아요.' }, { by: 'm10', when: '3일 전', text: '저는 시청 본청으로 바로 갔어요. 지역마다 정말 달라서 합격 후 교육 때 안내해 줘요.' }] },
  { id: 'q6', tag: '비영리·국제 · 국제개발협력(ODA)', title: 'NGO 인턴은 학기 중에도 할 수 있나요?', author: 's3', anon: false, when: '5일 전', kind: 'public', body: '', answers: [{ by: 'm6', when: '4일 전', text: '주 2~3일 근무하는 학기 중 인턴도 있어요. 단체 홈페이지 채용 공고를 자주 확인해 보세요.' }] },
  { id: 'q10', tag: '공기업·공공기관 · 공기업', title: '1학년인데 공기업 체험형 인턴은 언제부터 지원할 수 있나요?', author: 's6', anon: false, when: '1시간 전', kind: 'public', body: '학년 제한이 있는지, 1학년 때 미리 해 두면 좋은 게 있는지 궁금해요.', answers: [] },
  { id: 'q11', tag: '공무원 · 지방직', title: '이런 것도 모르는 바보들만 있나요', author: 's4', anon: false, when: '어제', kind: 'public', body: '답변이 다 별로네요.', answers: [], hidden: 'word' },
  // 1:1 비공개 질문
  { id: 'q7', tag: '공기업·공공기관 · 공기업', title: '체험형 인턴 자기소개서, 어떤 경험을 쓰면 좋을까요?', author: 's1', anon: false, when: '2일 전', kind: 'private', to: 'm1',
    body: '봉사활동이랑 공모전 참가 경험이 있는데, 어느 쪽을 중심으로 쓰는 게 좋을지 모르겠어요.',
    answers: [{ by: 'm1', when: '어제', text: '공기업은 공공성과 협업을 중요하게 봐요. 공모전에서 팀으로 문제를 푼 경험을 중심에 두고, 봉사활동은 지원 동기에 짧게 연결해 보세요.' }] },
  { id: 'q8', tag: '공기업·공공기관 · 사무행정(일반)', title: '공기업과 공무원 사이에서 고민돼요', author: 's2', anon: true, when: '5시간 전', kind: 'private', to: 'm1',
    body: '4학년인데 아직 둘 중 하나를 못 정했어요. 선배님은 어떤 기준으로 공기업을 고르셨나요?', answers: [] },
  { id: 'q9', tag: '전문직·기타 · 병원행정', title: '병원 원무과 계약직으로 시작해도 괜찮을까요?', author: 's3', anon: false, when: '8일 전', kind: 'private', to: 'm3',
    body: '정규직 공고가 적어서 계약직부터 시작하는 것도 고민 중이에요.', answers: [] },
];

// 예시 신고 (관리자 화면). q·a = 질문 번호·답변 순서, status: new 처리 전, ok 문제없음, deleted 삭제, banned 방출
const DEMO_REPORTS = [
  { q: 'q11', kind: 'question', target: 's4', text: '이런 것도 모르는 바보들만 있나요\n답변이 다 별로네요.', reason: '금지어: 바보', auto: true, when: '어제', status: 'new' },
  { q: 'q2', a: 1, target: 'm9', text: '그런 것도 모르면서 7급 준비한다고요? 자료 필요하면 카톡 아이디 남겨요.', reason: 'AI 감지: 비꼬는 표현, 연락처 요구', auto: true, when: '20시간 전', status: 'new' },
  { q: 'q4', a: 1, target: 'm14', text: '저희 회사 채용 설명회 링크 남겨요. 많이 와 주세요! (링크)', reason: '광고·홍보', by: 's1', when: '2일 전', status: 'new' },
  { q: 'q5', a: 1, target: 'm10', text: '저는 시청 본청으로 바로 갔어요. 지역마다 정말 달라서 합격 후 교육 때 안내해 줘요.', reason: '거짓 정보 · 제가 아는 것과 달라요', by: 's2', when: '3일 전', status: 'ok' },
  { q: 'q1', target: 's4', text: '오픈채팅방 들어오면 NCS 기출 자료 드림', reason: '금지어: 오픈채팅', auto: true, when: '4일 전', status: 'banned' },
  { q: 'q6', target: 'm9', text: 'NGO 같은 데 왜 가요 돈도 못 버는데', reason: '욕설·비하 표현', by: 's3', when: '6일 전', status: 'deleted' },
];
// 방출된 회원 (같은 학번으로 다시 가입할 수 없어요)
const DEMO_BANNED = [{ member: 's4', when: '3일 전', reason: '금지어 반복 사용' }];
// 개선 제안 (왼쪽 아래 '개선 제안하기')
const DEMO_SUGGESTIONS = [
  { page: '실 잇기', body: '카드를 졸업 연도 순서로도 정렬할 수 있으면 좋겠어요.', by: 's1', when: '2일 전', done: false },
  { page: '질문 게시판', body: '질문에 사진(문제집 사진 등)도 올릴 수 있으면 좋겠어요.', by: 'm7', when: '5일 전', done: false },
  { page: '홈', body: '실타래 Top 5에 지난 학기 순위도 같이 보여 주세요.', by: 's2', when: '9일 전', done: true },
];
// 관리자 계정 (진로국 공용 계정 1개 + 교수님·조교)
const DEMO_STAFF = [
  { id: 'staff-career', role: 'career', name: '진로국', email: 'career@example.com', phone: '', approved: true, when: '40일 전' },
  { id: 'staff-prof', role: 'professor', name: '김행정', email: 'prof.kim@example.com', phone: '010-0000-3301', approved: true, when: '20일 전' },
  { id: 'staff-asst', role: 'assistant', name: '이조교', email: 'ta.lee@example.com', phone: '010-0000-3302', approved: false, when: '3시간 전' },
];
const DEMO_ACCESS_LOG = [
  { staff: 'staff-career', operator: '박진로', when: '어제', ua: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome' },
  { staff: 'staff-prof', operator: '김행정', when: '2일 전', ua: 'Mozilla/5.0 (Macintosh; Intel Mac OS X) Safari' },
  { staff: 'staff-career', operator: '최진로', when: '5일 전', ua: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0) Mobile Safari' },
];
// (예전 기능) 도움이 된 답변에 보낸 고마움. 지금은 쓰지 않아요.
// 실타래(참여도)는 예시 질문·답변으로 계산하고, MEMBERS 의 threads 숫자만큼 이번 학기 앞부분에 쌓인 실타래가 더 있어요.
const DEMO_THANKS = [
  { q: 'q1', a: 0, by: 's1', when: '50분 전' },
  { q: 'q7', a: 0, by: 's1', when: '20시간 전' },
  { q: 'q2', a: 0, by: 's2', when: '어제' },
  { q: 'q4', a: 0, by: 's1', when: '3일 전' },
  { q: 'q5', a: 0, by: 's2', when: '4일 전' },
];
// 예시 회원의 경력 사항 (open: false 는 비공개 → 본인과 진로국·교수님·조교만 봐요). 없는 회원은 MEMBERS 의 careers 로 만들어요.
const DEMO_CAREER_ITEMS = {
  m1: [
    { type: '인턴', org: 'OO공사', from: '2018-07', to: '2018-12', desc: '체험형 인턴, 경영지원팀 문서 관리', open: true },
    { type: '공모전', org: 'OO시 정책 아이디어 공모전', from: '2018-03', to: '2018-05', desc: '청년 주거 정책 제안으로 우수상', open: true },
    { type: '아르바이트', org: 'OO행정복지센터', from: '2017-01', to: '2017-02', desc: '방학 행정 보조', open: false },
  ],
  m5: [
    { type: '정규직', org: 'OO전자', from: '2018-01', now: true, desc: '인사팀, 채용·교육 담당', open: true },
    { type: '인턴', org: 'OO기업', from: '2017-07', to: '2017-08', desc: 'HR 인턴, 채용 박람회 운영', open: true },
    { type: '동아리·학생회', org: '행정학과 학생회', from: '2015-03', to: '2016-02', desc: '부회장', open: true },
  ],
  m7: [
    { type: '인턴', org: 'OO공단', from: '2021-07', to: '2021-12', desc: '청년 인턴, 환경 사업 홍보 지원', open: true },
    { type: '대외활동', org: 'OO부 청년 서포터즈', from: '2020-04', to: '2020-10', desc: '정책 카드뉴스 제작', open: true },
  ],
  m8: [
    { type: '연구실', org: 'OO대학교 행정연구소', from: '2014-03', to: '2015-02', desc: '학부 연구생(RA), 설문 분석', open: true },
    { type: '공모전', org: 'OO연구원 정책 논문 공모전', from: '2014-09', to: '2014-11', desc: '장려상', open: true },
  ],
  m14: [
    { type: '대외활동', org: 'OO기업 대학생 기자단', from: '2017-03', to: '2017-12', desc: '브랜드 콘텐츠 취재', open: true },
    { type: '인턴', org: 'OO기업', from: '2018-07', to: '2018-08', desc: '마케팅팀 인턴', open: true },
    { type: '공모전', org: 'OO광고 공모전', from: '2018-04', to: '2018-06', desc: '공공 캠페인 부문 수상', open: true },
  ],
  s1: [
    { type: '봉사', org: 'OO종합사회복지관', from: '2024-03', now: true, desc: '초등학생 학습 멘토링', open: true },
    { type: '공모전', org: 'OO시 탄소중립 아이디어 공모전', from: '2025-05', to: '2025-07', desc: '팀 참가', open: true },
    { type: '아르바이트', org: '교내 근로', from: '2025-09', now: true, desc: '학과 사무실 근로 장학생', open: false },
  ],
};
// 관심 선배 (보는 사람마다)
const DEMO_FAVS = { s1: ['m1', 'm7', 'm5'], m1: ['m8'] };

// 예시 진로 타래 (학년별로 짧게). 쓴 사람은 모두 위 예시 졸업생이에요. 익명의실(m9)은 아직 안 썼어요.
const THREAD_CASES = [
  { category: 'public', by: 'm1', steps: ['1학년: 전공 기초, 학과 학생회', '2학년: 한국사 1급, 컴활 1급', '3학년: 공기업 체험형 인턴, 정책 공모전 수상', '4학년: NCS 스터디 6개월, 자소서 첨삭', '졸업 후: 졸업 직후 최종 합격'] },
  { category: 'public', by: 'm7', steps: ['2학년: 환경 서포터즈', '3학년: 청년 인턴(채용형)', '4학년: 전공 시험 대비 행정학 정리, 면접 스터디 2개월', '졸업 후: 공단 경영기획부 입사'] },
  { category: 'public', by: 'm17', steps: ['3학년: 교수님 연구 보조(RA)', '4학년: 사회조사분석사, 통계 프로그램 공부', '졸업 후: 석사 후 정부출연 연구기관 입사'] },
  { category: 'gov', by: 'm2', steps: ['2학년: 학생회, 교육 봉사', '3학년: PSAT 기출로 적성 확인', '졸업 후: 1년 반 전업 수험, 헌법·행정법 → 행정학 순서', '졸업 후: 면접 스터디 후 국가직 7급 합격'] },
  { category: 'gov', by: 'm4', steps: ['3학년: 구청 행정 아르바이트', '4학년: 9급 준비 1년', '졸업 후: 주민센터 발령 후 구청으로 이동'] },
  { category: 'gov', by: 'm10', steps: ['3학년: 겨울방학부터 9급 공부, 하루 6시간 계획표', '4학년: 수업 줄이고 문제 풀이 위주', '졸업 후: 졸업 전 필기 합격, 면접 스터디 1개월, 시청 발령'] },
  { category: 'gov', by: 'm12', steps: ['2학년: 교육 봉사로 학교 현장 경험', '졸업 후: 교육행정직 1년 준비', '졸업 후: 학교 행정실 근무 후 교육청으로 이동'] },
  { category: 'gov', by: 'm13', steps: ['2학년: 학생회 활동으로 조직 경험', '졸업 후: 전역 후 군무원 행정직 준비 8개월', '졸업 후: 면접에서 군 생활 경험을 강점으로'] },
  { category: 'private', by: 'm5', steps: ['2학년: 학생회 활동으로 조직 경험', '3학년: 노무 관련 교양, OPIc', '4학년: HR 인턴 후 정규직 전환'] },
  { category: 'private', by: 'm14', steps: ['2학년: 대학생 서포터즈·기자단', '3학년: 홍보 공모전 수상, 포트폴리오 정리', '4학년: 기업 홍보팀 인턴 후 채용'] },
  { category: 'private', by: 'm16', steps: ['2학년: 경제 동아리 임원', '3학년: 겨울방학 은행 인턴', '4학년: 인적성·면접 준비, 매경TEST', '졸업 후: 은행 공채 합격'] },
  { category: 'etc', by: 'm3', steps: ['2학년: 병원 봉사활동', '3학년: 병원행정사 취득', '졸업 후: 대학병원 원무과 계약직 1년 → 정규직 채용'] },
  { category: 'etc', by: 'm15', steps: ['3학년: 노동법 수업으로 관심 시작', '졸업 후: 공인노무사 2년 준비', '졸업 후: 노무법인 수습 후 노무사로 근무'] },
  { category: 'ngo', by: 'm6', steps: ['2학년: 교환학생', '3학년: 해외 봉사단 1년(휴학)', '4학년: NGO 사업팀 인턴', '졸업 후: 사업 담당자로 채용, 해외 파견'] },
  { category: 'ngo', by: 'm11', steps: ['1학년: 복지관 봉사 시작', '3학년: 사회복지사 2급 학점 이수', '4학년: 현장 실습', '졸업 후: 실습 기관에 채용'] },
  { category: 'research', by: 'm8', steps: ['3학년: 학부 연구 보조(RA)', '4학년: 정책 공모전 수상', '졸업 후: 행정학 석사 → 정책연구원 연구원'] },
];
