/* =====================================================================
   Hank 저장 도우미 (Supabase 데이터베이스)
   - 페이지를 열면 Hank.load() 가 필요한 데이터를 한 번에 불러와 기억해 둬요.
   - 화면 코드는 Hank.members(), Hank.questions() 처럼 기억해 둔 데이터를 바로 꺼내 써요.
   - 저장(가입, 질문, 답변, 신고 …)은 Supabase에 바로 저장하고, 기억해 둔 데이터도 같이 고쳐요.
   - 누가 무엇을 볼 수 있는지는 Supabase의 보안 규칙(RLS)이 정해요. (supabase/schema.sql)
   ===================================================================== */
const Hank = (() => {
  const sb = window.supabase.createClient(HANK_SUPABASE_URL, HANK_SUPABASE_KEY);

  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const lower = (s) => String(s || '').toLowerCase();
  // 검색용: 대소문자·띄어쓰기를 따지지 않아요 ("ncs 스터디" = "NCS스터디")
  const norm = (s) => String(s || '').toLowerCase().replace(/\s+/g, '');
  const matches = (text, q) => !norm(q) || norm(text).includes(norm(q));

  // 브라우저에 잠깐 기억하는 값 (가입 중 정보 등)
  const read = (k, d) => { try { const v = JSON.parse(localStorage.getItem('hank.' + k)); return v ?? d; } catch (e) { return d; } };
  const write = (k, v) => localStorage.setItem('hank.' + k, JSON.stringify(v));

  // 몇 분 전, 어제 …
  const ago = (iso) => {
    if (!iso) return '';
    const s = (Date.now() - new Date(iso).getTime()) / 1000;
    if (s < 60) return '방금';
    if (s < 3600) return Math.floor(s / 60) + '분 전';
    if (s < 86400) return Math.floor(s / 3600) + '시간 전';
    if (s < 172800) return '어제';
    if (s < 86400 * 30) return Math.floor(s / 86400) + '일 전';
    return new Date(iso).toLocaleDateString('ko-KR');
  };
  // 정확한 시각: 1시간 안이면 'N분 전', 오늘이면 '오늘 14:32', 그 전이면 '12월 9일 14:32'
  const stamp = (iso) => {
    if (!iso) return '';
    const d = new Date(iso);
    const s = (Date.now() - d.getTime()) / 1000;
    if (s < 60) return '방금';
    if (s < 3600) return Math.floor(s / 60) + '분 전';
    const hm = d.toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit', hour12: false });
    const today = new Date();
    if (d.toDateString() === today.toDateString()) return '오늘 ' + hm;
    const y = new Date(today); y.setDate(today.getDate() - 1);
    if (d.toDateString() === y.toDateString()) return '어제 ' + hm;
    return (d.getFullYear() !== today.getFullYear() ? d.getFullYear() + '년 ' : '') + (d.getMonth() + 1) + '월 ' + d.getDate() + '일 ' + hm;
  };
  // 학기 시작일: 3월·9월의 첫 평일
  const firstWeekday = (y, m) => { const d = new Date(y, m, 1); while (d.getDay() === 0 || d.getDay() === 6) d.setDate(d.getDate() + 1); return d; };
  const semesterStart = (now = new Date()) => {
    const y = now.getFullYear();
    const cands = [firstWeekday(y - 1, 8), firstWeekday(y, 2), firstWeekday(y, 8)];
    return cands.filter((d) => d <= now).pop();
  };
  // 실타래 랭킹 학기: 1학기 3~8월, 2학기 9~2월
  const semesterRange = (now = new Date()) => {
    const y = now.getFullYear(), m = now.getMonth();
    if (m >= 2 && m <= 7) return { from: new Date(y, 2, 1), label: y + '년 1학기' };
    const sy = m >= 8 ? y : y - 1;
    return { from: new Date(sy, 8, 1), label: sy + '년 2학기' };
  };
  const daysSince = (iso) => Math.floor((Date.now() - new Date(iso).getTime()) / 86400000);

  /* ---------- 데이터베이스 ↔ 화면 이름 바꾸기 ---------- */
  const PRIVATE_KEYS = { name: 'name', studentId: 'student_id', phone: 'phone', company: 'company' };
  const PROFILE_KEYS = {
    type: 'type', nickname: 'nickname', grade: 'grade', gradYear: 'grad_year', job: 'job', topics: 'topics',
    jobs: 'jobs', fields: 'fields', certs: 'certs', careers: 'careers', certText: 'cert_text', careerText: 'career_text',
    keywords: 'keywords', certKeywords: 'cert_keywords', careerKeywords: 'career_keywords',
  };
  // 동의 체크 → 동의한 시각으로 저장
  const ARRAY_KEYS = ['jobs', 'fields', 'certs', 'careers', 'keywords', 'certKeywords', 'careerKeywords'];
  const toRow = (v, map) => {
    const row = {};
    Object.entries(map).forEach(([js, db]) => {
      if (!(js in v)) return;
      let x = v[js];
      if (ARRAY_KEYS.includes(js)) x = Array.isArray(x) ? x : [];
      else if (js === 'gradYear') x = x ? parseInt(x, 10) || null : null;
      else if (x === '' || x === undefined) x = null;
      row[db] = x;
    });
    return row;
  };
  // 예전 항목 이름을 새 분류 이름으로 (data.js 의 LEGACY_VALUES)
  const up = (v) => (typeof upgradeValue === 'function' ? upgradeValue(v) : v);
  const upgradeMember = (m) => {
    ['jobs', 'fields', 'certs', 'careers'].forEach((k) => { if (Array.isArray(m[k])) m[k] = [...new Set(m[k].map(up))]; });
    if (m.job) m.job = up(m.job);
    return m;
  };
  const fromRows = (p, pi) => {
    const m = { id: p.id, role: p.role, banned: p.banned, joined: (p.created_at || '').slice(0, 10), createdAt: p.created_at, gradeCheckedAt: p.grade_checked_at || null,
      entryYear: p.entry_year || null, withdrawnAt: p.withdrawn_at || null, emailNotify: p.email_notify !== false };
    Object.entries(PROFILE_KEYS).forEach(([js, db]) => { m[js] = p[db] ?? (ARRAY_KEYS.includes(js) ? [] : ''); });
    if (pi) Object.entries(PRIVATE_KEYS).forEach(([js, db]) => { m[js] = pi[db] ?? ''; });
    return upgradeMember(m);
  };

  /* ---------- 불러온 데이터 ---------- */
  const D = { session: null, me: null, profiles: [], questions: [], answers: [], favs: [], reports: [], banned: [], owners: {},
    staff: null, staffStatus: 'none', staffList: [], accessLog: [], thanks: [], cases: [], suggestions: [], bannedWords: [], demo: false };

  /* ---------- 예시(가상 정보)로 둘러보기 ----------
     처음 화면의 "예시로 둘러보기"를 누르면 data.js 의 가상 회원·질문으로 화면을 보여 줘요. 아무것도 저장되지 않아요. */
  const isDemo = () => sessionStorage.getItem('hank.demo') === '1';
  if (new URLSearchParams(location.search).get('demo') === '1') sessionStorage.setItem('hank.demo', '1');
  const endDemo = () => sessionStorage.removeItem('hank.demo');
  const demoBlock = () => { if (D.demo) throw new Error('예시 화면에서는 저장되지 않아요. 가입하면 실제로 쓸 수 있어요'); };
  function loadDemo() {
    D.demo = true;
    const agoToIso = (w) => {
      const n = parseInt(w, 10) || 1;
      const sec = /방금/.test(w) ? 30 : /분/.test(w) ? n * 60 : /시간/.test(w) ? n * 3600 : /어제/.test(w) ? 86400 * 1.2 : /일/.test(w) ? n * 86400 : 3600;
      return new Date(Date.now() - sec * 1000).toISOString();
    };
    D.profiles = MEMBERS.map((m) => upgradeMember({ ...m, jobs: [...(m.jobs || [])], role: 'member', banned: false, entryYear: parseInt(String(m.studentId).slice(0, 4), 10) || null }));
    D.me = D.profiles.find((m) => m.id === 's1');
    D.session = { user: { id: 's1', email: 'demo@hank' } };
    D.questions = QUESTIONS.map((q) => ({ id: q.id, tag: q.tag, title: q.title, body: q.body, anon: q.anon, kind: q.kind, author_id: q.anon ? null : q.author, to_id: q.to || null, hidden: false, created_at: agoToIso(q.when), assigned_at: agoToIso(q.when) }));
    D.answers = QUESTIONS.flatMap((q) => q.answers.map((a, i) => ({ id: q.id + '-' + i, question_id: q.id, author_id: a.by, body: a.text, hidden: false, created_at: agoToIso(a.when) })));
    D.owners = Object.fromEntries(QUESTIONS.map((q) => [q.id, q.author]));
    D.favs = ['m1', 'm2'];
    // 예시 실타래: MEMBERS 의 threads 숫자만큼 이번 학기에 받은 걸로 보여 줘요
    D.thanks = MEMBERS.flatMap((m) => Array.from({ length: m.threads || 0 }, (_, i) => ({ id: m.id + '-t' + i, answer_id: null, giver_id: 's2', receiver_id: m.id, created_at: new Date(Date.now() - (i + 1) * 86400000 * 2).toISOString() })));
    D.cases = THREAD_CASES.map((c, i) => ({ id: 'c' + i, author_id: c.by, category: c.category, job: (MEMBERS.find((m) => m.id === c.by) || {}).job || '', steps: c.steps, created_at: new Date(Date.now() - i * 86400000).toISOString() }));
  }

  const fail = (error, what) => {
    console.error(what, error);
    throw new Error(what + ' 중에 문제가 생겼어요' + (error && error.message ? ` (${error.message})` : ''));
  };

  async function load() {
    if (isDemo()) { loadDemo(); return; }
    D.demo = false;
    const { data: { session } } = await sb.auth.getSession();
    D.session = session;
    D.me = null; D.staff = null; D.staffStatus = 'none';
    if (!session) return;
    const uid = session.user.id;
    // 관리자 계정인가요? (교수님·조교·진로국)
    const st = await sb.rpc('staff_status');
    D.staffStatus = st.error ? 'none' : st.data;     // 4번째 SQL 실행 전이면 'none'
    if (D.staffStatus !== 'none') {
      const r = await sb.from('staff').select('*').eq('id', uid).maybeSingle();
      D.staff = r.data;
      if (D.staffStatus !== 'active') return;          // 이번 접속 인증 전에는 학생 정보를 불러오지 않아요
      // 관리자 화면을 열면 접속마다 한 번: 7일 미답변 질문 재배정 + 탈퇴 2년 지난 정보 삭제 (6번째 SQL)
      if (!sessionStorage.getItem('hank.housekeeping')) {
        const hk = await sb.rpc('staff_housekeeping');
        if (!hk.error) sessionStorage.setItem('hank.housekeeping', JSON.stringify(hk.data || {}));
      }
    }
    const [pr, pi, qs, an, fv, ow] = await Promise.all([
      sb.from('profiles').select('*'),
      sb.from('private_info').select('*'),
      sb.from('questions').select('*').order('created_at', { ascending: false }),
      sb.from('answers').select('*').order('created_at'),
      sb.from('favorites').select('senior_id'),
      sb.from('question_owners').select('*'),
    ]);
    [pr, pi, qs, an, fv, ow].forEach((r) => { if (r.error) fail(r.error, '데이터 불러오기'); });
    const privById = Object.fromEntries(pi.data.map((x) => [x.id, x]));
    D.profiles = pr.data.map((p) => fromRows(p, privById[p.id]));
    D.me = D.profiles.find((p) => p.id === uid) || null;
    D.questions = qs.data;
    D.answers = an.data;
    D.favs = fv.data.map((x) => x.senior_id);
    D.owners = Object.fromEntries(ow.data.map((x) => [x.question_id, x.owner_id]));
    // 실타래·진로 타래 (5번째 SQL 실행 전이면 빈 목록)
    const [th, cs] = await Promise.all([
      sb.from('thanks').select('*'),
      sb.from('career_cases').select('*').order('created_at', { ascending: false }),
    ]);
    D.thanks = th.error ? [] : th.data;
    D.cases = cs.error ? [] : cs.data;
    // 숨긴 글 자리 표시 + 금지어 목록 (8번째 SQL 실행 전이면 빈 목록)
    const [st2, bw] = await Promise.all([sb.rpc('hidden_stubs'), sb.from('banned_words').select('word').order('word')]);
    D.bannedWords = bw.error ? [] : bw.data.map((x) => x.word);
    if (!st2.error) {
      const haveA = new Set(D.answers.map((a) => a.id)), haveQ = new Set(D.questions.map((q) => q.id));
      st2.data.forEach((x) => {
        if (x.kind === 'answer') {
          const own = D.answers.find((a) => a.id === x.id);
          if (own) own.hidden_reason = x.reason;
          else if (!haveA.has(x.id)) D.answers.push({ id: x.id, question_id: x.question_id, author_id: null, body: '', hidden: true, hidden_reason: x.reason, created_at: x.created_at, stub: true });
        } else if (!haveQ.has(x.id)) {
          D.questions.push({ id: x.id, tag: x.tag, title: '', body: '', anon: true, kind: 'public', hidden: true, hidden_reason: x.reason, created_at: x.created_at, stub: true });
        }
      });
      D.answers.sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
      D.questions.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
    }
    if (isStaff()) await loadAdmin();
  }

  async function loadAdmin() {
    const [rp, bn] = await Promise.all([
      sb.from('reports').select('*').order('created_at', { ascending: false }),
      sb.from('banned_students').select('*').order('banned_at', { ascending: false }),
    ]);
    if (rp.error) fail(rp.error, '신고 불러오기');
    if (bn.error) fail(bn.error, '방출 목록 불러오기');
    D.reports = rp.data;
    D.banned = bn.data;
    const sg = await sb.from('suggestions').select('*').order('created_at', { ascending: false });
    D.suggestions = sg.error ? [] : sg.data;
    const sl = await sb.from('staff').select('*').order('created_at');
    D.staffList = sl.data || [];
    if (isCareer()) {
      const lg = await sb.from('staff_access_log').select('*').order('created_at', { ascending: false }).limit(300);
      D.accessLog = lg.data || [];
    }
  }

  /* ---------- 로그인 ---------- */
  const session = () => D.session;
  const myId = () => (D.session ? D.session.user.id : null);
  const isStaff = () => D.staffStatus === 'active';
  const isCareer = () => isStaff() && !!D.staff && D.staff.role === 'career';
  const staff = () => D.staff;
  const staffStatus = () => D.staffStatus;
  const staffList = () => D.staffList;
  const accessLog = () => D.accessLog;
  const isDemoMode = () => D.demo;

  /* ---------- 관리자(교수님·조교·진로국) ---------- */
  // 로그인할 때마다 이메일로 인증번호 보내기
  async function staffSendCode() {
    const email = D.session.user.email;
    const { error } = await sb.auth.signInWithOtp({ email, options: { shouldCreateUser: false } });
    if (error) throw new Error(authMessage(error));
  }
  async function staffVerify(code) {
    const email = D.session.user.email;
    let r = await sb.auth.verifyOtp({ email, token: code.trim(), type: 'email' });
    if (r.error) r = await sb.auth.verifyOtp({ email, token: code.trim(), type: 'magiclink' });
    if (r.error) throw new Error(/expired|invalid/i.test(r.error.message) ? '인증번호가 틀렸거나 시간이 지났어요. 다시 확인해 주세요' : authMessage(r.error));
    D.session = r.data.session;
  }
  // 접속한 사람 이름 + 개인정보 보호 서약 → 접속 기록
  async function staffCheckin(name, agree) {
    const { error } = await sb.rpc('staff_checkin', { p_operator_name: name, p_agree: !!agree });
    if (error) throw new Error(/NEED_EMAIL_CODE/.test(error.message) ? '이메일 인증번호 확인을 먼저 해 주세요' : /NEED_NAME/.test(error.message) ? '이름을 적어 주세요' : /NEED_AGREE/.test(error.message) ? '서약에 체크해 주세요' : error.message);
    await load();
  }
  async function staffRegister(name, phone, role, agree) {
    const { error } = await sb.rpc('staff_register', { p_name: name, p_phone: phone, p_role: role, p_agree: !!agree });
    if (error) throw new Error(/ALREADY_MEMBER/.test(error.message) ? '학생으로 가입한 이메일이에요. 다른 이메일을 써 주세요' : error.message);
  }
  async function approveStaff(id, ok) {
    const r = ok ? await sb.from('staff').update({ approved: true, approved_at: new Date().toISOString() }).eq('id', id)
      : await sb.from('staff').delete().eq('id', id);
    if (r.error) fail(r.error, '관리자 승인');
    await load();
  }
  async function changePassword(pw) {
    const { error } = await sb.auth.updateUser({ password: pw });
    if (error) throw new Error(/different/i.test(error.message) ? '지금과 다른 비밀번호를 적어 주세요' : authMessage(error));
  }

  async function login(email, password) {
    endDemo();
    const { error } = await sb.auth.signInWithPassword({ email: email.trim(), password });
    if (error && /banned/i.test(error.message)) throw new Error('탈퇴했거나 이용이 제한된 계정이에요. 궁금한 점은 진로국에 문의해 주세요');
    if (error) throw new Error(/confirm/i.test(error.message) ? '이메일 인증을 마치지 않은 계정이에요. 가입하기에서 같은 이메일로 다시 인증해 주세요' : /invalid/i.test(error.message) ? '이메일 또는 비밀번호가 맞지 않아요' : error.message);
    await load();
  }
  async function logout() { endDemo(); sessionStorage.removeItem('hank.housekeeping'); if (!D.demo) await sb.auth.signOut(); D.session = null; D.me = null; D.staff = null; D.staffStatus = 'none'; }

  // 가입 1단계: 계정 만들기. Supabase에서 "Confirm email"이 켜져 있으면 인증번호 메일이 가요.
  //  → 'sent' (메일 보냄, 번호 입력 필요) | 'ok' (인증 없이 바로 로그인됨)
  async function startSignup(email, password) {
    endDemo();
    email = email.trim().toLowerCase();
    if (D.session && D.session.user.email === email) return 'ok';      // 이미 인증을 마친 경우
    if (D.session) await logout();                                    // 다른 이메일로 바꾼 경우
    const { data, error } = await sb.auth.signUp({ email, password });
    if (error) throw new Error(authMessage(error));
    if (data.session) { D.session = data.session; return 'ok'; }
    // 이미 가입(인증)한 이메일이면 Supabase는 메일을 보내지 않고 빈 계정 정보만 돌려줘요
    if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) throw new Error('이미 가입한 이메일이에요. 로그인해 주세요');
    return 'sent';
  }
  // 가입 2단계: 메일로 받은 인증번호 확인
  async function verifyEmail(email, code) {
    email = email.trim().toLowerCase();
    let r = await sb.auth.verifyOtp({ email, token: code.trim(), type: 'email' });
    if (r.error) r = await sb.auth.verifyOtp({ email, token: code.trim(), type: 'signup' });
    if (r.error) throw new Error(/expired|invalid/i.test(r.error.message) ? '인증번호가 틀렸거나 시간이 지났어요. 다시 확인해 주세요' : authMessage(r.error));
    D.session = r.data.session;
  }
  async function resendCode(email) {
    const { error } = await sb.auth.resend({ type: 'signup', email: email.trim().toLowerCase() });
    if (error) throw new Error(authMessage(error));
  }
  function authMessage(error) {
    const m = error.message || '';
    if (/registered|exists/i.test(m)) return '이미 가입한 이메일이에요. 로그인해 주세요';
    if (/password/i.test(m)) return '비밀번호는 6자 이상으로 적어 주세요';
    if (/rate limit|too many/i.test(m)) return '메일을 너무 자주 보냈어요. 잠시 뒤에 다시 시도해 주세요';
    if (/security purposes|after \d+ seconds/i.test(m)) return '인증번호는 1분에 한 번만 다시 보낼 수 있어요';
    if (/not authorized/i.test(m)) return '이 이메일로는 메일을 보낼 수 없어요. 운영진에게 알려 주세요 (메일 발송 설정 필요)';
    if (/invalid.*email|email.*invalid/i.test(m)) return '이메일 주소를 확인해 주세요';
    return m;
  }

  // 가입 전 확인: 'ok' | 'banned' | 'student_id_taken' | 'nickname_taken'
  async function signupCheck(studentId, nickname, phone) {
    let { data, error } = await sb.rpc('signup_check', { p_student_id: studentId, p_nickname: nickname, p_phone: phone || null });
    if (error && /function|schema cache/i.test(error.message)) ({ data, error } = await sb.rpc('signup_check', { p_student_id: studentId, p_nickname: nickname }));
    if (error) fail(error, '가입 확인');
    return data;
  }

  /* ---------- 나 ---------- */
  const me = () => D.me;
  async function saveMe(v) {
    demoBlock();
    const uid = myId();
    if (!uid) throw new Error('로그인이 필요해요');
    const prof = { id: uid, ...toRow(v, PROFILE_KEYS) };
    if (v.privacyAgreed === true) prof.privacy_agreed_at = new Date().toISOString();
    if (v.grade) prof.grade_checked_at = new Date().toISOString();   // 학년을 적었으면 이번 학기 확인 끝
    const priv = { id: uid, ...toRow(v, PRIVATE_KEYS) };
    const r1 = await sb.from('profiles').upsert(prof).select().single();
    if (r1.error) {
      if (r1.error.code === '23505') throw new Error('이미 쓰는 닉네임이에요. 다른 닉네임을 적어 주세요');
      fail(r1.error, '프로필 저장');
    }
    const r2 = await sb.from('private_info').upsert(priv).select().single();
    if (r2.error) {
      if (/BANNED/.test(r2.error.message)) throw new Error('진로국 결정으로 가입할 수 없는 학번·전화번호예요');
      if (r2.error.code === '23505') throw new Error('이미 가입한 학번이에요');
      fail(r2.error, '실명 정보 저장');
    }
    const m = fromRows(r1.data, r2.data);
    D.profiles = D.profiles.filter((p) => p.id !== uid).concat(m);
    D.me = m;
    return m;
  }

  // 학기 초 학년 확인
  const needGradeCheck = () => {
    const m = D.me;
    if (!m || D.demo || m.type !== 'student') return false;
    const last = m.gradeCheckedAt || m.createdAt;
    return !last || new Date(last) < semesterStart();
  };
  async function confirmGrade(grade) {
    const { data, error } = await sb.from('profiles').update({ grade, grade_checked_at: new Date().toISOString() }).eq('id', myId()).select().single();
    if (error) fail(error, '학년 저장');
    D.me.grade = data.grade; D.me.gradeCheckedAt = data.grade_checked_at;
  }
  // 메일 알림 켜기·끄기 (7번째 SQL)
  async function setEmailNotify(on) {
    demoBlock();
    const { error } = await sb.from('profiles').update({ email_notify: !!on }).eq('id', myId());
    if (error) fail(error, '메일 알림 설정');
    D.me.emailNotify = !!on;
  }
  // 회원 탈퇴
  async function deleteAccount() {
    demoBlock();
    const { error } = await sb.rpc('delete_my_account');
    if (error) fail(error, '회원 탈퇴');
    await sb.auth.signOut({ scope: 'local' }).catch(() => {});
    D.session = null; D.me = null;
  }

  // 관리자 코드 입력
  async function claimStaff(code) {
    const { data, error } = await sb.rpc('claim_staff', { p_code: code });
    if (error) fail(error, '관리자 코드 확인');
    if (data !== 'wrong') await load();
    return data;
  }

  /* ---------- 회원 ---------- */
  const answerCount = (id) => D.answers.filter((a) => a.author_id === id && !a.hidden).length;
  const thanksCount = (id, from) => D.thanks.filter((t) => t.receiver_id === id && (!from || new Date(t.created_at) >= from)).length;
  const members = () => D.profiles.map((m) => ({ ...m, threads: answerCount(m.id), thanks: thanksCount(m.id) }));
  // 진로 타래 사례에 나오는 예시 선배(m1 …)는 data.js 의 MEMBERS 에서 찾아요
  const member = (id) => members().find((m) => m.id === id) || (D.demo && MEMBERS.find((m) => m.id === id)) || { id, nickname: 'Hank를 떠난 회원', type: 'gone', gone: true };
  // '19학번 · 졸업생' 처럼 보여 주는 표시 (학번 전체는 진로국만 봐요)
  const badgeOf = (m) => {
    if (!m || m.gone) return '';
    const y = m.entryYear ? String(m.entryYear).slice(2) + '학번' : '';
    return [y, m.type === 'alumni' ? '졸업생' : '재학생'].filter(Boolean).join(' · ');
  };
  const nick = (id) => (id ? member(id).nickname : '익명');

  const tagsOf = (m) => [...new Set([...(m.jobs || []), ...(m.fields || []), ...(m.certs || []), ...(m.careers || []), ...(m.keywords || []), ...(m.certKeywords || []), ...(m.careerKeywords || [])])];
  const sharedThreads = (a, b) => { const A = new Set(tagsOf(a)); return tagsOf(b).filter((t) => A.has(t)); };

  const extractKeywords = (text) => {
    const t = ' ' + lower(text) + ' ';
    const found = KEYWORD_RULES.filter(([, words]) => words.some((w) => t.includes(lower(w)))).map(([kw]) => kw);
    CERTS.concat(CAREERS).forEach((c) => { if (t.includes(lower(c))) found.push(c); });
    return [...new Set(found)];
  };
  const flagWords = (text) => (D.bannedWords.length ? D.bannedWords : AUTO_FLAG_WORDS).filter((w) => norm(text).includes(norm(w)));
  // 숨긴 이유 안내 문구
  const HIDDEN_TEXT = {
    word: '부적절한 언행·금지어 사용으로 숨겼어요. 진로국이 확인한 뒤 문제가 없으면 다시 게시돼요.',
    ai: '부적절한 언행·금지어 사용으로 숨겼어요. 진로국이 확인한 뒤 문제가 없으면 다시 게시돼요.',
    report: '신고가 들어와 잠시 숨겼어요. 진로국이 확인한 뒤 문제가 없으면 다시 게시돼요.',
    staff: '진로국이 숨긴 글이에요.',
  };
  const hiddenText = (reason) => HIDDEN_TEXT[reason] || HIDDEN_TEXT.word;

  /* ---------- 질문·답변 ---------- */
  const shapeAnswer = (a) => ({ id: a.id, by: a.author_id, text: a.body, when: stamp(a.created_at), created: a.created_at, hidden: !!a.hidden, reason: a.hidden_reason || null, stub: !!a.stub });
  const shapeQuestion = (q) => ({
    id: String(q.id), tag: up(q.tag), title: q.title, body: q.body, anon: q.anon, kind: q.kind, hidden: q.hidden, reason: q.hidden_reason || null, stub: !!q.stub,
    author: q.author_id || D.owners[q.id] || null, owner: D.owners[q.id] || null, to: q.to_id,
    when: stamp(q.created_at), created: q.created_at, assigned: q.assigned_at, assignedWhen: stamp(q.assigned_at || q.created_at),
    answers: D.answers.filter((a) => a.question_id === q.id).map(shapeAnswer),
  });
  const questions = () => D.questions.map(shapeQuestion);
  const question = (id) => questions().find((q) => q.id === String(id));

  // 질문 올리기 → 새 질문 번호
  async function addQuestion(q) {
    demoBlock();
    const { data, error } = await sb.rpc('ask_question', { p_tag: q.tag, p_title: q.title, p_body: q.body || '', p_anon: !!q.anon, p_kind: q.kind, p_to: q.to || null });
    if (error && /NO_SENIOR/.test(error.message)) throw new Error('아직 질문을 받을 수 있는 졸업생 선배가 없어요. 공개 질문으로 올려 주세요');
    if (error) fail(error, '질문 올리기');
    // 비공개 질문이면 누구에게 갔는지 알려 줘요
    let to = null;
    const r = await sb.from('questions').select('to_id, hidden').eq('id', data).maybeSingle();
    if (q.kind === 'private') to = r.data && r.data.to_id;
    return { id: String(data), to, hidden: !!(r.data && r.data.hidden) };
  }
  async function addAnswer(qid, a) {
    demoBlock();
    const { data, error } = await sb.from('answers').insert({ question_id: Number(qid), author_id: myId(), body: a.text }).select().single();
    if (error) fail(error, '답변 올리기');
    D.answers.push(data);
    return data;
  }

  /* ---------- 신고 ---------- */
  const reports = () => D.reports.map((r) => ({
    id: r.id, target: r.target_id, targetNick: r.target_id ? nick(r.target_id) : '', question: r.question_id, answer: r.answer_id, kind: r.target_kind || 'answer',
    text: r.text, reason: r.reason, auto: r.auto, status: r.status, by: r.reporter_id,
    when: new Date(r.created_at).toLocaleString('ko-KR', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' }),
  }));
  async function addReport(r) {
    demoBlock();
    const row = { reporter_id: myId(), target_id: r.target || null, question_id: r.question ? Number(r.question) : null, answer_id: r.answer || null, text: r.text, reason: r.reason, auto: !!r.auto };
    if (r.kind === 'question') row.target_kind = 'question';
    const { error } = await sb.from('reports').insert(row);
    if (error) fail(error, '신고');
    // 신고한 답변은 진로국이 확인할 때까지 바로 가려져요
    const a = r.answer && D.answers.find((x) => String(x.id) === String(r.answer));
    if (a) a.hidden = true;
  }
  async function setReportStatus(id, s) {
    if (s === 'deleted') {            // 부적절한 글 삭제 (신고 기록은 남아요)
      const { error } = await sb.rpc('moderate_delete', { p_report: Number(id) });
      if (error) fail(error, '글 삭제');
      await load();
      return;
    }
    const { error } = await sb.from('reports').update({ status: s }).eq('id', id);
    if (error) fail(error, '신고 처리');
    const r = D.reports.find((x) => x.id === Number(id));
    if (r) r.status = s;
    if (r && r.answer_id && s === 'ok' && !D.reports.some((x) => x.answer_id === r.answer_id && x.id !== r.id && ['new', 'hidden', 'banned'].includes(x.status))) {
      const a = D.answers.find((x) => x.id === r.answer_id);
      if (a) a.hidden = false;      // 데이터베이스는 5번째 SQL이 자동으로 다시 공개해요
    }
    if (r && r.answer_id && (s === 'hidden' || s === 'banned')) {
      await sb.from('answers').update({ hidden: true }).eq('id', r.answer_id);
      const a = D.answers.find((x) => x.id === r.answer_id);
      if (a) a.hidden = true;
    }
  }

  /* ---------- 방출 (진로국) ---------- */
  const banned = () => D.banned.map((b) => {
    const m = D.profiles.find((p) => p.studentId === b.student_id);
    return { id: m ? m.id : null, studentId: b.student_id, nickname: b.nickname, name: b.name, phone: b.phone, when: new Date(b.banned_at).toLocaleDateString('ko-KR') };
  });
  async function ban(member, reason) {
    const { error } = await sb.rpc('ban_member', { p_target: member.id, p_reason: reason || null });
    if (error) fail(error, '방출');
    await load();
  }
  async function unban(id) {
    const { error } = await sb.rpc('unban_member', { p_target: id });
    if (error) fail(error, '방출 취소');
    await load();
  }
  async function reassign(qid) {
    const { data, error } = await sb.rpc('reassign_question', { p_id: Number(qid) });
    if (error) fail(error, '재배정');
    await load();
    return data;
  }

  /* ---------- 관심 선배 ---------- */
  const favs = () => D.favs;
  // 화면은 바로 바뀌고, 저장은 뒤에서 해요
  const toggleFav = (id) => {
    const on = !D.favs.includes(id);
    D.favs = on ? [...D.favs, id] : D.favs.filter((x) => x !== id);
    if (D.demo) return on;
    const req = on ? sb.from('favorites').insert({ user_id: myId(), senior_id: id }) : sb.from('favorites').delete().eq('user_id', myId()).eq('senior_id', id);
    req.then(({ error }) => { if (error) { console.error(error); window.showToast && showToast('관심 선배 저장에 실패했어요. 새로고침해 주세요'); } });
    return on;
  };

  /* ---------- 실타래 (답변이 도움이 됐을 때 선배에게 보내는 고마움) ---------- */
  const thanksFor = (answerId) => D.thanks.filter((t) => String(t.answer_id) === String(answerId));
  const gaveThanks = (answerId) => thanksFor(answerId).some((t) => t.giver_id === myId());
  async function giveThanks(answerId) {
    demoBlock();
    const { data, error } = await sb.from('thanks').insert({ answer_id: answerId }).select().single();
    if (error) {
      if (error.code === '23505') throw new Error('이미 실타래를 보냈어요');
      if (/OWN_ANSWER/.test(error.message)) throw new Error('내 답변에는 보낼 수 없어요');
      fail(error, '실타래 보내기');
    }
    D.thanks.push(data);
  }
  // 이번 학기 실타래 많이 받은 선배 Top N
  function thanksRanking(n = 5) {
    const { from, label } = semesterRange();
    const list = D.profiles.filter((p) => !p.banned && !p.withdrawnAt)
      .map((p) => ({ m: p, n: thanksCount(p.id, from) })).filter((x) => x.n > 0)
      .sort((a, b) => b.n - a.n || String(a.m.nickname).localeCompare(String(b.m.nickname))).slice(0, n);
    return { label, list };
  }

  /* ---------- 진로 타래 사례 ---------- */
  const cases = () => D.cases.map((c) => ({ id: c.id, by: c.author_id, category: c.category, job: up(c.job), steps: c.steps || [], when: stamp(c.created_at) }));
  // 사례를 쓸 수 있는 사람: 실 잇기에 나오는 졸업생
  const canWriteCase = () => !!D.me && D.me.type === 'alumni' && !D.me.banned;
  async function addCase(c) {
    demoBlock();
    const { data, error } = await sb.from('career_cases').insert({ category: c.category, job: c.job, steps: c.steps }).select().single();
    if (error) fail(error, '사례 저장');
    D.cases.unshift(data);
  }
  // 내 사례 고치기 (내 프로필 → 진로 타래)
  async function updateCase(id, c) {
    demoBlock();
    const { data, error } = await sb.from('career_cases').update({ category: c.category, job: c.job, steps: c.steps }).eq('id', id).select().single();
    if (error) fail(error, '사례 고치기');
    D.cases = D.cases.map((x) => (x.id === id ? data : x));
  }
  // 익명 1:1 질문을 받은 사람이 보는 '질문한 사람' 정보 (9번째 SQL, 닉네임 없이)
  async function askerCard(qid) {
    if (D.demo) return null;
    const { data, error } = await sb.rpc('asker_card', { p_question: Number(qid) });
    if (error) fail(error, '질문한 사람 정보');
    return data;
  }
  // 한 사람의 진로 타래 (가장 최근 것)
  const caseOf = (memberId) => cases().find((c) => c.by === memberId) || null;
  async function deleteCase(id) {
    demoBlock();
    const { error } = await sb.from('career_cases').delete().eq('id', id);
    if (error) fail(error, '사례 지우기');
    D.cases = D.cases.filter((c) => c.id !== id);
  }

  /* ---------- 알림 (위쪽 종 버튼) ---------- */
  // 내 질문에 달린 답변, 나에게 온 비공개 질문, 내가 받은 실타래 (최근 30일)
  function notifications() {
    const me = myId();
    if (!me) return [];
    const recent = (iso) => iso && daysSince(iso) < 30;
    const out = [];
    questions().forEach((q) => {
      if (q.owner === me) q.answers.filter((a) => !a.hidden && a.by !== me && recent(a.created)).forEach((a) =>
        out.push({ at: a.created, kind: 'answer', text: `${nick(a.by)}님이 내 질문 ‘${q.title}’에 답했어요`, href: 'question.html?id=' + q.id }));
      if (q.kind === 'private' && q.to === me && recent(q.assigned || q.created)) out.push({ at: q.assigned || q.created, kind: 'ask', text: `나에게 비공개 질문이 왔어요: ‘${q.title}’`, href: 'question.html?id=' + q.id });
    });
    // 내 관심 직무·키워드와 관련된 공개 질문 (메일 대신 종 알림으로, 최근 14일)
    const meP = D.me || {};
    const myTags = tagsOf(meP).concat(meP.job || []);
    const myCats = [...new Set(myTags.map((t) => (typeof jobCat === 'function' && jobCat(t) ? jobCat(t).title : null)).filter(Boolean))];
    questions().filter((q) => q.kind === 'public' && !q.hidden && q.owner !== me && q.author !== me && q.created && daysSince(q.created) < 14).forEach((q) => {
      const t = norm(q.title + ' ' + (q.body || ''));
      let why = myTags.includes(q.tag) ? q.tag : myTags.find((x) => { const l = norm(String(x).split(' · ').pop()); return l.length >= 3 && t.includes(l); });
      if (!why) { const c = typeof jobCat === 'function' && jobCat(q.tag); if (c && myCats.includes(c.title)) why = c.title; }
      if (why) out.push({ at: q.created, kind: 'match', text: `나의 ‘${String(why).split(' · ').pop()}’과(와) 관련된 공개 질문이 올라왔어요: ‘${q.title}’`, href: 'question.html?id=' + q.id });
    });
    D.thanks.filter((t) => t.receiver_id === me && recent(t.created_at)).forEach((t) => {
      const a = D.answers.find((x) => String(x.id) === String(t.answer_id));
      out.push({ at: t.created_at, kind: 'thanks', text: `${nick(t.giver_id)}님이 내 답변에 실타래를 보냈어요`, href: a ? 'question.html?id=' + a.question_id : 'profile.html' });
    });
    return out.sort((a, b) => new Date(b.at) - new Date(a.at)).map((x) => ({ ...x, when: stamp(x.at) }));
  }

  /* ---------- 금지어 (관리자) ---------- */
  const bannedWords = () => D.bannedWords;
  async function addBannedWord(w) {
    w = String(w || '').trim();
    if (!w) return;
    const { error } = await sb.from('banned_words').insert({ word: w });
    if (error && error.code !== '23505') fail(error, '금지어 추가');
    if (!D.bannedWords.includes(w)) D.bannedWords = [...D.bannedWords, w].sort();
  }
  async function removeBannedWord(w) {
    const { error } = await sb.from('banned_words').delete().eq('word', w);
    if (error) fail(error, '금지어 빼기');
    D.bannedWords = D.bannedWords.filter((x) => x !== w);
  }

  /* ---------- 개선 건의 ---------- */
  async function addSuggestion(page, body) {
    if (D.demo) return;                                  // 예시 화면에서는 저장하지 않아요
    const { error } = await sb.from('suggestions').insert({ page, body: body.trim() });
    if (error) fail(error, '건의 보내기');
  }
  const suggestions = () => D.suggestions;
  async function setSuggestionDone(id, done) {
    const { error } = await sb.from('suggestions').update({ done }).eq('id', id);
    if (error) fail(error, '건의 처리');
    const x = D.suggestions.find((y) => y.id === Number(id));
    if (x) x.done = done;
  }
  const housekeeping = () => { try { return JSON.parse(sessionStorage.getItem('hank.housekeeping')); } catch (e) { return null; } };

  /* ---------- 화면 조각 ---------- */
  const AVATAR_COLORS = ['#EE6A24', '#8C2F39', '#5C4636', '#A8691A', '#B84A15'];
  const avatar = (m, size = 56) => {
    const n = (m && m.nickname) || '?';
    const c = AVATAR_COLORS[[...n].reduce((s, ch) => s + ch.charCodeAt(0), 0) % AVATAR_COLORS.length];
    return `<span class="avatar" style="width:${size}px;height:${size}px;flex-basis:${size}px;font-size:${Math.round(size * 0.4)}px;background:${c}">${esc([...n][0])}</span>`;
  };
  const yarn = (color, size = 36) => {
    const id = 'y' + Math.random().toString(36).slice(2, 8);
    return `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 40 40"><defs><clipPath id="${id}"><circle cx="18" cy="18" r="13"/></clipPath></defs><path d="M26 28 C 30 34, 36 34, 38 30" fill="none" stroke="${color}" stroke-width="2.4" stroke-linecap="round"/><circle cx="18" cy="18" r="14" fill="${color}"/><g clip-path="url(#${id})" fill="none" stroke="#FBF6EE" stroke-width="1.8" stroke-linecap="round"><path d="M4 12 C 12 7, 24 8, 32 15"/><path d="M4 18 C 12 13, 25 14, 32 21"/><path d="M5 24 C 13 19, 25 20, 31 27"/><path d="M22 4 C 16 12, 16 22, 20 32"/></g></svg>`;
  };

  return {
    sb, load, read, write, esc, ago, stamp, daysSince, semesterStart, semesterRange, session, myId, isStaff, isCareer, staff, staffStatus, staffList, accessLog,
    staffSendCode, staffVerify, staffCheckin, staffRegister, approveStaff, changePassword, isDemo: isDemoMode, endDemo,
    login, logout, signupCheck,
    me, saveMe, claimStaff, startSignup, verifyEmail, resendCode, banned, ban, unban, reassign, members, member, nick, tagsOf, sharedThreads,
    extractKeywords, flagWords, questions, question, addQuestion, addAnswer, reports, addReport, setReportStatus,
    favs, toggleFav, avatar, yarn,
    thanksCount, thanksFor, gaveThanks, giveThanks, thanksRanking, cases, canWriteCase, addCase, updateCase, caseOf, askerCard, deleteCase,
    notifications, needGradeCheck, confirmGrade, deleteAccount, setEmailNotify,
    norm, matches, badgeOf, hiddenText, bannedWords, addBannedWord, removeBannedWord, addSuggestion, suggestions, setSuggestionDone, housekeeping,
  };
})();
