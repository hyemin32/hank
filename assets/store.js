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
  // Hank를 연 학기 (2026년 2학기). 그 전 학기는 기록이 없어서 보여 주지 않아요.
  const HANK_START = new Date(2026, 8, 1);
  // 학기 목록 (이번 학기부터 거꾸로 최대 n개, Hank를 연 학기까지): [{ from, to, label }]  to 는 다음 학기 시작
  const semesters = (n = 8, now = new Date()) => {
    const out = [];
    let cur = semesterRange(now);
    for (let i = 0; i < n && cur.from >= HANK_START; i++) {
      const next = new Date(cur.from); next.setMonth(next.getMonth() + 6);
      out.push({ from: cur.from, to: next, label: cur.label });
      const prev = new Date(cur.from); prev.setDate(prev.getDate() - 1);
      cur = semesterRange(prev);
    }
    return out;
  };
  const daysSince = (iso) => Math.floor((Date.now() - new Date(iso).getTime()) / 86400000);

  /* ---------- 데이터베이스 ↔ 화면 이름 바꾸기 ---------- */
  const PRIVATE_KEYS = { name: 'name', studentId: 'student_id', phone: 'phone', company: 'company' };
  const PROFILE_KEYS = {
    type: 'type', nickname: 'nickname', grade: 'grade', gradYear: 'grad_year', job: 'job', topics: 'topics',
    jobs: 'jobs', fields: 'fields', certs: 'certs', careers: 'careers', certText: 'cert_text', careerText: 'career_text',
    keywords: 'keywords', certKeywords: 'cert_keywords', careerKeywords: 'career_keywords',
    doubleMajor: 'double_major', minor: 'minor', advancedMajor: 'advanced_major',     // 13번째 SQL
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
      else if (js === 'advancedMajor') x = !!x;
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
    // 경력 사항: 예전 버튼 값만 있으면 새 모양(유형 + 기관명·기간·설명)으로 바꿔요
    const ct = (v) => (typeof careerType === 'function' ? careerType(v) : v);
    if (!Array.isArray(m.careerItems) || !m.careerItems.length) {
      m.careerItems = (m.careers || []).map((c) => ({ type: ct(c), org: '', from: '', to: '', now: false, desc: ct(c) === c ? '' : c, open: true }));
    }
    m.careerItems = m.careerItems.filter((c) => c && c.type).map((c) => ({ ...c, open: c.open !== false }));
    // 실 잇기(매칭)에는 공개한 경력의 유형만 써요
    m.careers = [...new Set(m.careerItems.filter((c) => c.open).map((c) => c.type))];
    return m;
  };
  // 유형(카테고리)별로 묶고, 같은 유형 안에서는 시작한 순서대로 (시작 날짜가 없으면 뒤로)
  const careerRank = (t) => { const i = (typeof CAREERS !== 'undefined' ? CAREERS : []).indexOf(t); return i < 0 ? 999 : i; };
  const sortCareers = (list) => [...(list || [])].sort((a, b) => careerRank(a.type) - careerRank(b.type)
    || (a.from ? 0 : 1) - (b.from ? 0 : 1) || String(a.from || '').localeCompare(String(b.from || '')));
  // 이 사람이 보는 경력: 본인과 관리자는 비공개까지, 다른 회원은 공개만
  const careersFor = (m) => sortCareers((m.careerItems || []).filter((c) => c.open || m.id === myId() || isStaff()));
  const fromRows = (p, pi) => {
    const m = { id: p.id, role: p.role, banned: p.banned, joined: (p.created_at || '').slice(0, 10), createdAt: p.created_at, gradeCheckedAt: p.grade_checked_at || null,
      entryYear: p.entry_year || null, withdrawnAt: p.withdrawn_at || null, emailNotify: p.email_notify !== false };
    Object.entries(PROFILE_KEYS).forEach(([js, db]) => { m[js] = p[db] ?? (ARRAY_KEYS.includes(js) ? [] : ''); });
    if (pi) Object.entries(PRIVATE_KEYS).forEach(([js, db]) => { m[js] = pi[db] ?? ''; });
    // 경력: 공개(profiles) + 비공개(private_info, 본인·관리자만 불러와져요)
    m.careerItems = [...(Array.isArray(p.career_items) ? p.career_items : []).map((c) => ({ ...c, open: true })),
      ...(pi && Array.isArray(pi.career_private) ? pi.career_private : []).map((c) => ({ ...c, open: false }))];
    return upgradeMember(m);
  };

  /* ---------- 불러온 데이터 ---------- */
  const D = { session: null, me: null, profiles: [], questions: [], answers: [], favs: [], reports: [], banned: [], owners: {},
    staff: null, staffStatus: 'none', staffList: [], accessLog: [], thanks: [], cases: [], suggestions: [], bannedWords: [], points: null, demo: false };

  /* ---------- 예시(가상 정보)로 둘러보기 ----------
     처음 화면의 "예시로 둘러보기"를 누르면 data.js 의 가상 회원·질문으로 화면을 보여 줘요.
     위쪽 띠에서 보는 사람을 바꿀 수 있어요: student(재학생 털실초보) · alumni(졸업생 주황털실) · admin(진로국 관리자)
     예시 화면에서 한 일(질문·답변·신고·관리자 처리)은 이 브라우저 탭에만 잠깐 기억돼요. Supabase에는 저장되지 않아요. */
  const DEMO_PERSONAS = { student: 's1', alumni: 'm1', admin: 'staff-career' };
  const demoPersona = () => { const v = sessionStorage.getItem('hank.demo'); return v === '1' ? 'student' : DEMO_PERSONAS[v] ? v : null; };
  const isDemo = () => !!demoPersona();
  {
    const p = new URLSearchParams(location.search).get('demo');
    if (p === '1' || DEMO_PERSONAS[p]) {
      if (!isDemo()) sessionStorage.removeItem('hank.demoWorld');      // 새로 시작하면 예시 데이터도 처음 상태로
      sessionStorage.setItem('hank.demo', p === '1' ? 'student' : p);
    }
  }
  const endDemo = () => { ['hank.demo', 'hank.demoWorld', 'hank.demoStaffIn'].forEach((k) => sessionStorage.removeItem(k)); };
  // 보는 사람 바꾸기 (관리자는 다시 본인 확인부터)
  const switchDemo = (p) => { sessionStorage.setItem('hank.demo', p); sessionStorage.removeItem('hank.demoStaffIn'); sessionStorage.removeItem('hank.housekeeping'); };
  const demoBlock = (what) => { if (D.demo) throw new Error(what || '예시 화면에서는 할 수 없어요. 가입하면 실제로 쓸 수 있어요'); };
  const agoToIso = (w) => {
    const n = parseInt(w, 10) || 1;
    const sec = /방금/.test(w) ? 30 : /분/.test(w) ? n * 60 : /시간/.test(w) ? n * 3600 : /어제/.test(w) ? 86400 * 1.2 : /일/.test(w) ? n * 86400 : 3600;
    return new Date(Date.now() - sec * 1000).toISOString();
  };
  const daysAgoIso = (n) => new Date(Date.now() - n * 86400000).toISOString();
  // 처음 예시 데이터 만들기 (data.js → 데이터베이스와 같은 모양)
  function demoSeed() {
    const W = {};
    W.profiles = MEMBERS.map((m) => upgradeMember({ ...m, jobs: [...(m.jobs || [])], fields: [...(m.fields || [])], certs: [...(m.certs || [])], careers: [...(m.careers || [])],
      careerItems: typeof DEMO_CAREER_ITEMS !== 'undefined' && DEMO_CAREER_ITEMS[m.id] ? DEMO_CAREER_ITEMS[m.id].map((c) => ({ ...c })) : [],
      role: 'member', banned: !!m.banned, emailNotify: true, entryYear: parseInt(String(m.studentId).slice(0, 4), 10) || null,
      createdAt: daysAgoIso(m.joinedDays || 0), joined: daysAgoIso(m.joinedDays || 0).slice(0, 10), withdrawnAt: m.withdrawnDays ? daysAgoIso(m.withdrawnDays) : null }));
    // 예시: 이번 학기 앞부분에 이미 모은 실타래 (MEMBERS 의 threads 숫자)
    W.pointSeed = Object.fromEntries(MEMBERS.map((m) => [m.id, m.threads || 0]));
    W.profiles.forEach((m) => { delete m.joinedDays; delete m.withdrawnDays; delete m.threads; });
    const aid = (q, i) => q + '-' + i;
    W.questions = QUESTIONS.map((q) => ({ id: q.id, tag: q.tag, title: q.title, body: q.body, anon: q.anon, kind: q.kind, author_id: q.anon ? null : q.author, to_id: q.to || null,
      hidden: !!q.hidden, hidden_reason: q.hidden || null, created_at: agoToIso(q.when), assigned_at: agoToIso(q.when) }));
    W.answers = QUESTIONS.flatMap((q) => q.answers.map((a, i) => ({ id: aid(q.id, i), question_id: q.id, author_id: a.by, body: a.text, hidden: !!a.hidden, hidden_reason: a.hidden || null, created_at: agoToIso(a.when) })));
    W.owners = Object.fromEntries(QUESTIONS.map((q) => [q.id, q.author]));
    W.favs = JSON.parse(JSON.stringify(DEMO_FAVS));
    // 실타래: 특정 답변에 보낸 것 + 이번 학기(한 달 넘게 전)에 받은 것
    const givers = ['s2', 's3', 's6', 's1'];
    W.thanks = DEMO_THANKS.map((t, i) => { const a = W.answers.find((x) => x.id === aid(t.q, t.a)); return { id: 'th' + i, answer_id: a.id, giver_id: t.by, receiver_id: a.author_id, created_at: agoToIso(t.when) }; })
      .concat(MEMBERS.flatMap((m) => Array.from({ length: m.threads || 0 }, (_, i) => ({ id: m.id + '-t' + i, answer_id: null, giver_id: givers[i % givers.length], receiver_id: m.id, created_at: daysAgoIso(32 + ((i * 7) % 55)) }))));
    W.cases = THREAD_CASES.map((c, i) => ({ id: 'c' + i, author_id: c.by, category: c.category, job: (MEMBERS.find((m) => m.id === c.by) || {}).job || '', steps: c.steps, created_at: daysAgoIso(i + 2) }));
    W.reports = DEMO_REPORTS.map((r, i) => ({ id: i + 1, reporter_id: r.by || null, target_id: r.target, question_id: r.q || null, answer_id: r.a !== undefined ? aid(r.q, r.a) : null,
      target_kind: r.kind || 'answer', text: r.text, reason: r.reason, auto: !!r.auto, status: r.status, created_at: agoToIso(r.when) }));
    W.banned = DEMO_BANNED.map((b) => { const m = W.profiles.find((p) => p.id === b.member); return { student_id: m.studentId, nickname: m.nickname, name: m.name, phone: m.phone, reason: b.reason, banned_at: agoToIso(b.when) }; });
    W.suggestions = DEMO_SUGGESTIONS.map((s, i) => ({ id: i + 1, page: s.page, body: s.body, author_id: s.by, done: s.done, created_at: agoToIso(s.when) }));
    W.staffList = DEMO_STAFF.map((s) => ({ id: s.id, role: s.role, name: s.name, email: s.email, phone: s.phone, approved: s.approved, created_at: agoToIso(s.when), approved_at: s.approved ? agoToIso(s.when) : null }));
    W.accessLog = DEMO_ACCESS_LOG.map((l) => { const s = W.staffList.find((x) => x.id === l.staff); return { created_at: agoToIso(l.when), operator_name: l.operator, email: s.email, role: s.role, user_agent: l.ua }; });
    W.bannedWords = [...AUTO_FLAG_WORDS].sort();
    W.seq = 100;
    return W;
  }
  let W = null;
  const demoSave = () => { try { sessionStorage.setItem('hank.demoWorld', JSON.stringify(W)); } catch (e) { /* 저장 공간이 부족하면 이번 페이지에서만 */ } loadDemo(); };
  const demoId = (p) => p + (++W.seq);
  function loadDemo() {
    D.demo = true;
    D.points = null;
    if (!W) { try { W = JSON.parse(sessionStorage.getItem('hank.demoWorld')); } catch (e) { W = null; } }
    if (!W || !W.profiles) { W = demoSeed(); try { sessionStorage.setItem('hank.demoWorld', JSON.stringify(W)); } catch (e) { /* */ } }
    const p = demoPersona();
    const uid = DEMO_PERSONAS[p];
    D.thanks = W.thanks; D.cases = W.cases; D.bannedWords = W.bannedWords; D.owners = W.owners;
    D.favs = W.favs[uid] || [];
    if (p === 'admin') {
      D.session = { user: { id: uid, email: (W.staffList.find((s) => s.id === uid) || {}).email || 'career@example.com' } };
      D.me = null;
      D.staff = W.staffList.find((s) => s.id === uid) || null;
      D.staffStatus = sessionStorage.getItem('hank.demoStaffIn') ? 'active' : 'need_checkin';
      D.profiles = W.profiles; D.questions = W.questions; D.answers = W.answers;
      D.reports = W.reports; D.banned = W.banned; D.suggestions = W.suggestions; D.staffList = W.staffList; D.accessLog = W.accessLog;
    } else {
      // 회원이 보는 화면: 실제 사이트처럼 탈퇴한 회원·남의 1:1 질문은 안 보여요
      D.session = { user: { id: uid, email: 'demo@example.com' } };
      D.staff = null; D.staffStatus = 'none';
      D.profiles = W.profiles.filter((m) => !m.withdrawnAt);
      D.me = D.profiles.find((m) => m.id === uid) || null;
      D.questions = W.questions.filter((q) => q.kind === 'public' || W.owners[q.id] === uid || q.to_id === uid);
      const qids = new Set(D.questions.map((q) => q.id));
      D.answers = W.answers.filter((a) => qids.has(a.question_id));
      D.reports = []; D.banned = []; D.suggestions = []; D.staffList = []; D.accessLog = [];
    }
    D.questions.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
    D.answers.sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
  }
  // 예시: 금지어가 있으면 숨기고 자동 신고
  const demoModerate = (text, row, kind) => {
    const hit = flagWords(text);
    if (!hit.length) return;
    row.hidden = true; row.hidden_reason = 'word';
    W.reports.unshift({ id: W.reports.reduce((n, r) => Math.max(n, r.id), 0) + 1, reporter_id: null, target_id: row.author_id || W.owners[row.id] || myId(), question_id: kind === 'question' ? row.id : row.question_id,
      answer_id: kind === 'answer' ? row.id : null, target_kind: kind, text, reason: '금지어: ' + hit.join(', '), auto: true, status: 'new', created_at: new Date().toISOString() });
  };
  // 예시: 질문 직무·키워드가 겹치는 졸업생 중에서 고르기
  const demoPickAlumni = (q, except) => {
    const asker = W.profiles.find((m) => m.id === W.owners[q.id]) || {};
    const want = new Set([q.tag, ...tagsOf(asker)]);
    const pool = W.profiles.filter((m) => m.type === 'alumni' && !m.banned && !m.withdrawnAt && !except.includes(m.id));
    const score = (m) => tagsOf(m).concat(m.job || []).filter((t) => want.has(t)).length;
    const best = Math.max(0, ...pool.map(score));
    const top = pool.filter((m) => score(m) === best && best > 0);
    const list = top.length ? top : pool;
    return list.length ? list[Math.floor(Math.random() * list.length)].id : null;
  };
  // 예시: 진로국이 관리자 화면에 들어올 때 하는 정리 (7일 미답변 재배정 + 탈퇴 2년 지난 회원 삭제)
  function demoHousekeeping() {
    let reassigned = 0, purged = 0;
    W.questions.filter((q) => q.kind === 'private' && !q.hidden && daysSince(q.assigned_at) >= 7 && !W.answers.some((a) => a.question_id === q.id && !a.hidden)).forEach((q) => {
      const to = demoPickAlumni(q, [q.to_id, W.owners[q.id]]);
      if (to) { q.to_id = to; q.assigned_at = new Date().toISOString(); reassigned++; }
    });
    const old = W.profiles.filter((m) => m.withdrawnAt && daysSince(m.withdrawnAt) >= 730).map((m) => m.id);
    if (old.length) { W.profiles = W.profiles.filter((m) => !old.includes(m.id)); purged = old.length; }
    sessionStorage.setItem('hank.housekeeping', JSON.stringify({ reassigned, purged }));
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
    // 성과 지표(MAU·재방문율)용 접속 기록: 회원이면 하루 한 번 (14번째 SQL 실행 전이면 조용히 넘어가요)
    if (D.me) {
      const vk = 'hank.visit.' + uid + '.' + new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Seoul' });
      if (!localStorage.getItem(vk)) sb.rpc('log_visit').then(({ error }) => { if (!error) localStorage.setItem(vk, '1'); });
    }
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
    // 이번 학기 실타래(참여도). 12번째 SQL 실행 전이면 보이는 글로만 세요
    const pt = await sb.rpc('thread_points', { p_from: semesterRange().from.toISOString() });
    D.points = pt.error ? null : Object.fromEntries(pt.data.map((x) => [x.member_id, x]));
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
    if (D.demo) return;
    const email = D.session.user.email;
    const { error } = await sb.auth.signInWithOtp({ email, options: { shouldCreateUser: false } });
    if (error) throw new Error(authMessage(error));
  }
  async function staffVerify(code) {
    if (D.demo) return;
    const email = D.session.user.email;
    let r = await sb.auth.verifyOtp({ email, token: code.trim(), type: 'email' });
    if (r.error) r = await sb.auth.verifyOtp({ email, token: code.trim(), type: 'magiclink' });
    if (r.error) throw new Error(/expired|invalid/i.test(r.error.message) ? '인증번호가 틀렸거나 시간이 지났어요. 다시 확인해 주세요' : authMessage(r.error));
    D.session = r.data.session;
  }
  // 접속한 사람 이름 + 개인정보 보호 서약 → 접속 기록
  async function staffCheckin(name, agree) {
    if (D.demo) {
      W.accessLog.unshift({ created_at: new Date().toISOString(), operator_name: name, email: D.staff.email, role: D.staff.role, user_agent: navigator.userAgent });
      sessionStorage.setItem('hank.demoStaffIn', '1');
      demoHousekeeping();
      demoSave();
      return;
    }
    const { error } = await sb.rpc('staff_checkin', { p_operator_name: name, p_agree: !!agree });
    if (error) throw new Error(/NEED_EMAIL_CODE/.test(error.message) ? '이메일 인증번호 확인을 먼저 해 주세요' : /NEED_NAME/.test(error.message) ? '이름을 적어 주세요' : /NEED_AGREE/.test(error.message) ? '서약에 체크해 주세요' : error.message);
    await load();
  }
  async function staffRegister(name, phone, role, agree) {
    const { error } = await sb.rpc('staff_register', { p_name: name, p_phone: phone, p_role: role, p_agree: !!agree });
    if (error) throw new Error(/ALREADY_MEMBER/.test(error.message) ? '학생으로 가입한 이메일이에요. 다른 이메일을 써 주세요' : error.message);
  }
  async function approveStaff(id, ok) {
    if (D.demo) {
      if (ok) { const x = W.staffList.find((y) => y.id === id); if (x) { x.approved = true; x.approved_at = new Date().toISOString(); } }
      else W.staffList = W.staffList.filter((y) => y.id !== id);
      demoSave(); return;
    }
    const r = ok ? await sb.from('staff').update({ approved: true, approved_at: new Date().toISOString() }).eq('id', id)
      : await sb.from('staff').delete().eq('id', id);
    if (r.error) fail(r.error, '관리자 승인');
    await load();
  }
  async function changePassword(pw) {
    demoBlock('예시 화면에서는 비밀번호를 바꿀 수 없어요');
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
    if (D.demo) {
      const m = W.profiles.find((x) => x.id === myId());
      const keep = { ...v }; delete keep.name; delete keep.studentId;        // 이름·학번은 바꿀 수 없어요
      Object.assign(m, keep); upgradeMember(m);
      demoSave(); return D.me;
    }
    const uid = myId();
    if (!uid) throw new Error('로그인이 필요해요');
    const prof = { id: uid, ...toRow(v, PROFILE_KEYS) };
    if (v.privacyAgreed === true) prof.privacy_agreed_at = new Date().toISOString();
    if (v.grade) prof.grade_checked_at = new Date().toISOString();   // 학년을 적었으면 이번 학기 확인 끝
    const priv = { id: uid, ...toRow(v, PRIVATE_KEYS) };
    if (Array.isArray(v.careerItems)) {
      // 공개 경력은 모두가 볼 수 있는 표에, 비공개 경력은 실명 정보 표에 따로 저장해요 (12번째 SQL)
      const clean = (c) => ({ type: c.type, org: c.org || '', from: c.from || '', to: c.now ? '' : c.to || '', now: !!c.now, desc: c.desc || '' });
      prof.career_items = v.careerItems.filter((c) => c.open !== false).map(clean);
      priv.career_private = v.careerItems.filter((c) => c.open === false).map(clean);
      prof.careers = [...new Set(prof.career_items.map((c) => c.type))];
    }
    const r1 = await sb.from('profiles').upsert(prof).select().single();
    if (r1.error) {
      if (r1.error.code === '23505') throw new Error('이미 쓰는 닉네임이에요. 다른 닉네임을 적어 주세요');
      if (/double_major|advanced_major|minor/.test(r1.error.message)) throw new Error('전공 저장 칸이 아직 없어요. 운영진에게 13번째 SQL 실행을 부탁해 주세요');
      if (/career_items/.test(r1.error.message)) throw new Error('경력 저장 칸이 아직 없어요. 운영진에게 12번째 SQL 실행을 부탁해 주세요');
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
    if (D.demo) { W.profiles.find((x) => x.id === myId()).emailNotify = !!on; demoSave(); return; }
    const { error } = await sb.from('profiles').update({ email_notify: !!on }).eq('id', myId());
    if (error) fail(error, '메일 알림 설정');
    D.me.emailNotify = !!on;
  }
  // 회원 탈퇴
  async function deleteAccount() {
    demoBlock('예시 화면에서는 탈퇴할 수 없어요. (실제 사이트에서는 여기서 탈퇴가 끝나요)');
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
  /* ---------- 실타래 = 참여도 ----------
     공개 질문·공개 답변 2개, 1:1(비공개) 질문·1:1 답변 1개. 학기마다 0부터 다시 세요.
     숨겨진 글과 내 질문에 내가 단 답변은 세지 않아요. (12번째 SQL의 thread_points 와 같은 규칙) */
  const POINTS = { public: 2, private: 1 };
  function countPoints(qs, as, owners, from, to) {
    const out = {};
    const add = (id, kind, what) => {
      if (!id) return;
      const o = out[id] = out[id] || { points: 0, pub_q: 0, pub_a: 0, prv_q: 0, prv_a: 0 };
      o.points += POINTS[kind] || 1;
      o[(kind === 'public' ? 'pub_' : 'prv_') + what]++;
    };
    const inRange = (iso) => { const d = new Date(iso); return d >= from && (!to || d < to); };
    const qById = {};
    qs.forEach((q) => { qById[q.id] = q; if (!q.hidden && !q.stub && inRange(q.created_at)) add(owners[q.id] || q.author_id, q.kind, 'q'); });
    as.forEach((a) => { const q = qById[a.question_id]; if (q && !a.hidden && !a.stub && a.author_id && a.author_id !== (owners[q.id] || q.author_id) && inRange(a.created_at)) add(a.author_id, q.kind, 'a'); });
    return out;
  }
  // 예시 화면: 예시 질문·답변 + 이번 학기 앞부분에 쌓인 실타래
  function demoPoints(from, to, past) {
    const out = countPoints(W.questions, W.answers, W.owners, from, to);
    Object.entries(W.pointSeed || {}).forEach(([id, n]) => {
      if (!n) return;
      const v = past ? Math.max(0, n + ((id.charCodeAt(id.length - 1) * (past + 3)) % 7) - 3) : n;
      const o = out[id] = out[id] || { points: 0, pub_q: 0, pub_a: 0, prv_q: 0, prv_a: 0 };
      const pub = Math.floor(v / 3);           // 공개 답변 pub개(2개씩) + 1:1 답변 나머지(1개씩) = v
      o.pub_a += pub; o.prv_a += v - pub * 2; o.points += v;
    });
    return out;
  }
  function currentPoints() {
    if (D.points) return D.points;
    const { from } = semesterRange();
    D.points = D.demo ? demoPoints(from) : countPoints(D.questions, D.answers, D.owners, from);
    return D.points;
  }
  // 방금 쓴 질문·답변을 바로 반영 (다음에 페이지를 열면 데이터베이스에서 다시 세요)
  const bumpPoints = (kind, what) => {
    if (D.demo || !D.points) return;
    const id = myId();
    const o = D.points[id] = D.points[id] || { member_id: id, points: 0, pub_q: 0, pub_a: 0, prv_q: 0, prv_a: 0 };
    o.points += POINTS[kind] || 1; o[(kind === 'public' ? 'pub_' : 'prv_') + what] = (o[(kind === 'public' ? 'pub_' : 'prv_') + what] || 0) + 1;
  };
  const pointsOf = (id) => ((currentPoints()[id] || {}).points || 0);
  const pointDetail = (id) => currentPoints()[id] || { points: 0, pub_q: 0, pub_a: 0, prv_q: 0, prv_a: 0 };
  const members = () => D.profiles.map((m) => ({ ...m, threads: answerCount(m.id), points: pointsOf(m.id) }));
  const member = (id) => members().find((m) => m.id === id) || { id, nickname: 'Hank를 떠난 회원', type: 'gone', gone: true };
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
    if (D.demo) {
      const row = { id: demoId('d'), tag: q.tag, title: q.title, body: q.body || '', anon: !!q.anon, kind: q.kind, author_id: q.anon ? null : myId(), to_id: null, hidden: false, hidden_reason: null, created_at: new Date().toISOString(), assigned_at: new Date().toISOString() };
      W.owners[row.id] = myId();
      if (q.kind === 'private') {
        row.to_id = q.to || demoPickAlumni(row, [myId()]);
        if (!row.to_id) throw new Error('아직 질문을 받을 수 있는 졸업생 선배가 없어요. 공개 질문으로 올려 주세요');
      }
      demoModerate(row.title + '\n' + row.body, row, 'question');
      W.questions.unshift(row);
      demoSave();
      return { id: row.id, to: q.kind === 'private' ? row.to_id : null, hidden: row.hidden };
    }
    const { data, error } = await sb.rpc('ask_question', { p_tag: q.tag, p_title: q.title, p_body: q.body || '', p_anon: !!q.anon, p_kind: q.kind, p_to: q.to || null });
    if (error && /NO_SENIOR/.test(error.message)) throw new Error('아직 질문을 받을 수 있는 졸업생 선배가 없어요. 공개 질문으로 올려 주세요');
    if (error) fail(error, '질문 올리기');
    // 비공개 질문이면 누구에게 갔는지 알려 줘요
    let to = null;
    const r = await sb.from('questions').select('to_id, hidden').eq('id', data).maybeSingle();
    if (q.kind === 'private') to = r.data && r.data.to_id;
    if (!(r.data && r.data.hidden)) bumpPoints(q.kind, 'q');
    return { id: String(data), to, hidden: !!(r.data && r.data.hidden) };
  }
  // 내 질문 고치기·지우기: 답변이 하나도 없을 때만 (13번째 SQL)
  const canEditQuestion = (q) => !!q && q.owner === myId() && !q.answers.length;
  const qEditError = (error) => {
    const m = (error && error.message) || '';
    if (/HAS_ANSWER/.test(m)) return '답변이 달린 질문은 고치거나 지울 수 없어요';
    if (/BANNED_WORD/.test(m)) return '부적절한 표현이나 연락처는 쓸 수 없어요';
    if (/NEED_TITLE/.test(m)) return '제목을 적어 주세요';
    if (/NOT_OWNER|NOT_ALLOWED/.test(m)) return '내가 쓴 질문만 고칠 수 있어요';
    if (/function|schema cache/i.test(m)) return '질문 고치기 기능이 아직 준비되지 않았어요. 운영진에게 13번째 SQL 실행을 부탁해 주세요';
    return m;
  };
  async function editQuestion(qid, v) {
    if (D.demo) {
      const q = W.questions.find((x) => String(x.id) === String(qid));
      if (!q || W.owners[q.id] !== myId()) throw new Error('내가 쓴 질문만 고칠 수 있어요');
      if (W.answers.some((a) => a.question_id === q.id)) throw new Error('답변이 달린 질문은 고치거나 지울 수 없어요');
      if (flagWords(v.title + ' ' + (v.body || '')).length) throw new Error('부적절한 표현이나 연락처는 쓸 수 없어요');
      Object.assign(q, { title: v.title.trim(), body: (v.body || '').trim() });
      demoSave(); return;
    }
    const { error } = await sb.rpc('edit_my_question', { p_id: Number(qid), p_title: v.title, p_body: v.body || '', p_tag: null });
    if (error) throw new Error(qEditError(error));
    const q = D.questions.find((x) => String(x.id) === String(qid));
    if (q) Object.assign(q, { title: v.title.trim(), body: (v.body || '').trim() });
  }
  async function deleteQuestion(qid) {
    if (D.demo) {
      const q = W.questions.find((x) => String(x.id) === String(qid));
      if (!q || W.owners[q.id] !== myId()) throw new Error('내가 쓴 질문만 지울 수 있어요');
      if (W.answers.some((a) => a.question_id === q.id)) throw new Error('답변이 달린 질문은 고치거나 지울 수 없어요');
      W.questions = W.questions.filter((x) => x !== q);
      demoSave(); return;
    }
    const { error } = await sb.rpc('delete_my_question', { p_id: Number(qid) });
    if (error) throw new Error(qEditError(error));
    D.questions = D.questions.filter((x) => String(x.id) !== String(qid));
  }
  async function addAnswer(qid, a) {
    if (D.demo) {
      const row = { id: demoId('a'), question_id: String(qid), author_id: myId(), body: a.text, hidden: false, hidden_reason: null, created_at: new Date().toISOString() };
      demoModerate(a.text, row, 'answer');
      W.answers.push(row);
      demoSave();
      return row;
    }
    const { data, error } = await sb.from('answers').insert({ question_id: Number(qid), author_id: myId(), body: a.text }).select().single();
    if (error) fail(error, '답변 올리기');
    D.answers.push(data);
    const q = D.questions.find((x) => String(x.id) === String(qid));
    if (q && D.owners[q.id] !== myId() && !data.hidden) bumpPoints(q.kind, 'a');
    return data;
  }

  /* ---------- 신고 ---------- */
  const reports = () => D.reports.map((r) => ({
    id: r.id, target: r.target_id, targetNick: r.target_id ? nick(r.target_id) : '', question: r.question_id, answer: r.answer_id, kind: r.target_kind || 'answer',
    text: r.text, reason: r.reason, auto: r.auto, status: r.status, by: r.reporter_id,
    when: new Date(r.created_at).toLocaleString('ko-KR', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' }),
  }));
  async function addReport(r) {
    if (D.demo) {
      W.reports.unshift({ id: W.reports.reduce((n, x) => Math.max(n, x.id), 0) + 1, reporter_id: myId(), target_id: r.target || null, question_id: r.question ? String(r.question) : null, answer_id: r.answer ? String(r.answer) : null,
        target_kind: r.kind === 'question' ? 'question' : 'answer', text: r.text, reason: r.reason, auto: false, status: 'new', created_at: new Date().toISOString() });
      const t = r.answer ? W.answers.find((x) => String(x.id) === String(r.answer)) : r.kind === 'question' ? W.questions.find((x) => String(x.id) === String(r.question)) : null;
      if (t) { t.hidden = true; t.hidden_reason = 'report'; }
      demoSave(); return;
    }
    const row = { reporter_id: myId(), target_id: r.target || null, question_id: r.question ? Number(r.question) : null, answer_id: r.answer || null, text: r.text, reason: r.reason, auto: !!r.auto };
    if (r.kind === 'question') row.target_kind = 'question';
    const { error } = await sb.from('reports').insert(row);
    if (error) fail(error, '신고');
    // 신고한 답변은 진로국이 확인할 때까지 바로 가려져요
    const a = r.answer && D.answers.find((x) => String(x.id) === String(r.answer));
    if (a) a.hidden = true;
  }
  async function setReportStatus(id, s) {
    if (D.demo) {
      const r = W.reports.find((x) => String(x.id) === String(id));
      if (!r) return;
      r.status = s;
      const t = r.answer_id ? W.answers.find((x) => x.id === r.answer_id) : r.target_kind === 'question' ? W.questions.find((x) => x.id === r.question_id) : null;
      const key = r.answer_id ? 'answer_id' : 'question_id';
      if (t && s === 'ok' && !W.reports.some((x) => x !== r && x[key] === r[key] && (key === 'answer_id' || x.target_kind === 'question') && ['new'].includes(x.status))) { t.hidden = false; t.hidden_reason = null; }
      if (t && (s === 'hidden' || s === 'banned')) { t.hidden = true; t.hidden_reason = t.hidden_reason || 'staff'; }
      if (t && s === 'deleted') {
        if (r.answer_id) W.answers = W.answers.filter((x) => x.id !== r.answer_id);
        else { W.questions = W.questions.filter((x) => x.id !== r.question_id); W.answers = W.answers.filter((x) => x.question_id !== r.question_id); }
      }
      demoSave(); return;
    }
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
    if (D.demo) {
      const m = W.profiles.find((x) => x.id === member.id);
      if (m && !m.banned) { m.banned = true; W.banned.unshift({ student_id: m.studentId, nickname: m.nickname, name: m.name, phone: m.phone, reason: reason || null, banned_at: new Date().toISOString() }); }
      demoSave(); return;
    }
    const { error } = await sb.rpc('ban_member', { p_target: member.id, p_reason: reason || null });
    if (error) fail(error, '방출');
    await load();
  }
  async function unban(id) {
    if (D.demo) {
      const m = W.profiles.find((x) => x.id === id);
      if (m) { m.banned = false; W.banned = W.banned.filter((b) => b.student_id !== m.studentId); }
      demoSave(); return;
    }
    const { error } = await sb.rpc('unban_member', { p_target: id });
    if (error) fail(error, '방출 취소');
    await load();
  }
  async function reassign(qid) {
    if (D.demo) {
      const q = W.questions.find((x) => String(x.id) === String(qid));
      const to = q && demoPickAlumni(q, [q.to_id, W.owners[q.id]]);
      if (to) { q.to_id = to; q.assigned_at = new Date().toISOString(); }
      demoSave(); return to;
    }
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
    if (D.demo) { W.favs[myId()] = D.favs; demoSave(); return on; }
    const req = on ? sb.from('favorites').insert({ user_id: myId(), senior_id: id }) : sb.from('favorites').delete().eq('user_id', myId()).eq('senior_id', id);
    req.then(({ error }) => { if (error) { console.error(error); window.showToast && showToast('관심 선배 저장에 실패했어요. 새로고침해 주세요'); } });
    return on;
  };

  /* ---------- 실타래 순위 (이번 학기 참여도) ---------- */
  function pointsRanking(n = 5) {
    const { label } = semesterRange();
    const list = D.profiles.filter((p) => !p.banned && !p.withdrawnAt)
      .map((p) => ({ m: p, n: pointsOf(p.id) })).filter((x) => x.n > 0)
      .sort((a, b) => b.n - a.n || String(a.m.nickname).localeCompare(String(b.m.nickname))).slice(0, n);
    return { label, list };
  }
  // 관리자: 학기별 실타래 기록 (이번 학기 + 지난 학기들). 기록은 지워지지 않아요.
  async function pointsHistory(n = 8) {
    const sems = semesters(n);
    const out = [];
    for (let i = 0; i < sems.length; i++) {
      const s = sems[i];
      let map;
      if (D.demo) map = demoPoints(s.from, s.to, i);
      else {
        const { data, error } = await sb.rpc('thread_points', { p_from: s.from.toISOString(), p_to: s.to.toISOString() });
        if (error) map = countPoints(D.questions, D.answers, D.owners, s.from, s.to);
        else map = Object.fromEntries(data.map((x) => [x.member_id, x]));
      }
      const rows = Object.entries(map).map(([id, v]) => ({ m: D.profiles.find((p) => p.id === id), ...v })).filter((x) => x.m && x.points > 0)
        .sort((a, b) => b.points - a.points);
      out.push({ ...s, rows, current: i === 0 });
    }
    return out;
  }

  /* ---------- 관리자: 성과 지표 (KPI) ----------
     가입자·질문·답변은 이미 불러온 기록으로 계산하고, 접속(MAU·재방문율)은 14번째 SQL의 visit_stats 로 받아요.
     숨긴 질문은 빼고, 내 질문에 내가 단 답변은 '답변'으로 세지 않아요. */
  async function kpi() {
    const live = D.profiles.filter((p) => !p.banned && !p.withdrawnAt);
    const monthOf = (d) => { const x = new Date(d); return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0'); };
    const months = [];
    for (let d = new Date(HANK_START); d <= new Date(); d.setMonth(d.getMonth() + 1)) months.push(monthOf(d));
    const qs = D.questions.filter((q) => !q.hidden && !q.stub).map((q) => {
      const owner = q.author_id || D.owners[q.id] || null;
      const first = D.answers.filter((a) => String(a.question_id) === String(q.id) && !a.hidden && !a.stub && a.author_id !== owner)[0];
      return { kind: q.kind, at: q.created_at, firstAt: first ? first.created_at : null };
    });
    const hours = (q) => (new Date(q.firstAt) - new Date(q.at)) / 3600000;
    const qa = (list) => {
      const done = list.filter((q) => q.firstAt);
      return { questions: list.length, answered: done.length, rate: list.length ? done.length / list.length : null,
        avgHours: done.length ? done.reduce((a, q) => a + hours(q), 0) / done.length : null,
        within2d: done.length ? done.filter((q) => hours(q) <= 48).length / done.length : null };
    };
    let visits = null;
    if (D.demo) {
      // 예시 화면: 접속 기록은 가상 숫자예요
      const n = live.length;
      visits = { since: new Date(HANK_START).toISOString().slice(0, 10), mau: Math.round(n * 0.62), revisit: Math.round(n * 0.62 * 0.55),
        months: months.map((m, i) => ({ month: m, active: Math.round(n * (0.4 + 0.07 * i)) })) };
    } else {
      const { data, error } = await sb.rpc('visit_stats');
      if (!error) visits = data;
    }
    const nowMonth = monthOf(new Date());
    return {
      members: { total: live.length, student: live.filter((p) => p.type !== 'alumni').length, alumni: live.filter((p) => p.type === 'alumni').length,
        thisMonth: live.filter((p) => p.createdAt && monthOf(p.createdAt) === nowMonth).length },
      qa: { all: qa(qs), pub: qa(qs.filter((q) => q.kind === 'public')), prv: qa(qs.filter((q) => q.kind === 'private')) },
      visits,
      months: months.map((m) => {
        const mq = qa(qs.filter((q) => monthOf(q.at) === m));
        const v = visits && (visits.months || []).find((x) => x.month === m);
        return { month: m, joined: live.filter((p) => p.createdAt && monthOf(p.createdAt) === m).length,
          answers: D.answers.filter((a) => !a.hidden && !a.stub && monthOf(a.created_at) === m).length, ...mq, active: v ? v.active : null };
      }),
    };
  }

  /* ---------- 진로 타래 사례 ---------- */
  const cases = () => D.cases.map((c) => ({ id: c.id, by: c.author_id, category: c.category, job: up(c.job), steps: c.steps || [], when: stamp(c.created_at) }));
  // 사례를 쓸 수 있는 사람: 실 잇기에 나오는 졸업생
  const canWriteCase = () => !!D.me && D.me.type === 'alumni' && !D.me.banned;
  async function addCase(c) {
    if (D.demo) { W.cases.unshift({ id: demoId('c'), author_id: myId(), category: c.category, job: c.job, steps: c.steps, created_at: new Date().toISOString() }); demoSave(); return; }
    const { data, error } = await sb.from('career_cases').insert({ category: c.category, job: c.job, steps: c.steps }).select().single();
    if (error) fail(error, '사례 저장');
    D.cases.unshift(data);
  }
  // 내 사례 고치기 (내 프로필 → 진로 타래)
  async function updateCase(id, c) {
    if (D.demo) { const x = W.cases.find((y) => y.id === id); if (x) Object.assign(x, { category: c.category, job: c.job, steps: c.steps }); demoSave(); return; }
    const { data, error } = await sb.from('career_cases').update({ category: c.category, job: c.job, steps: c.steps }).eq('id', id).select().single();
    if (error) fail(error, '사례 고치기');
    D.cases = D.cases.map((x) => (x.id === id ? data : x));
  }
  // 익명 1:1 질문을 받은 사람이 보는 '질문한 사람' 정보 (9번째 SQL, 닉네임 없이)
  async function askerCard(qid) {
    if (D.demo) {
      // 익명 1:1 질문을 받은 사람에게만, 닉네임 없이 관심사만
      const q = W.questions.find((x) => String(x.id) === String(qid));
      const m = q && W.profiles.find((x) => x.id === W.owners[q.id]);
      if (!m || !(q.to_id === myId() || isStaff())) return null;
      return { type: m.type, grade: m.grade || '', job: m.job || '', jobs: m.jobs, fields: m.fields, certs: m.certs, careers: m.careers };
    }
    const { data, error } = await sb.rpc('asker_card', { p_question: Number(qid) });
    if (error) fail(error, '질문한 사람 정보');
    return data;
  }
  // 한 사람의 진로 타래 (가장 최근 것)
  const caseOf = (memberId) => cases().find((c) => c.by === memberId) || null;
  async function deleteCase(id) {
    if (D.demo) { W.cases = W.cases.filter((c) => c.id !== id); demoSave(); return; }
    const { error } = await sb.from('career_cases').delete().eq('id', id);
    if (error) fail(error, '사례 지우기');
    D.cases = D.cases.filter((c) => c.id !== id);
  }

  /* ---------- 알림 (위쪽 종 버튼) ---------- */
  // 내 질문에 달린 답변, 나에게 온 비공개 질문 (최근 30일)
  function notifications() {
    const me = myId();
    if (!me) return [];
    const recent = (iso) => iso && daysSince(iso) < 30;
    const out = [];
    questions().forEach((q) => {
      if (q.owner === me) q.answers.filter((a) => a.by !== me && recent(a.created)).forEach((a) =>
        out.push(a.hidden
          // 금지어·AI 검사로 잠시 가려진 답변도 알려 줘요 (메일은 이미 갔으니까요). 진로국이 '문제없음'을 누르면 내용이 보여요
          ? { at: a.created, kind: 'answer', text: `내 ${q.kind === 'private' ? '1:1 ' : ''}질문 ‘${q.title}’에 답변이 달렸어요. 진로국이 확인하는 동안 잠시 가려져 있어요`, href: 'question.html?id=' + q.id }
          : { at: a.created, kind: 'answer', text: `${nick(a.by)}님이 내 ${q.kind === 'private' ? '1:1 ' : ''}질문 ‘${q.title}’에 답했어요`, href: 'question.html?id=' + q.id }));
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
    return out.sort((a, b) => new Date(b.at) - new Date(a.at)).map((x) => ({ ...x, when: stamp(x.at) }));
  }

  /* ---------- 금지어 (관리자) ---------- */
  const bannedWords = () => D.bannedWords;
  async function addBannedWord(w) {
    w = String(w || '').trim();
    if (!w) return;
    if (D.demo) { if (!W.bannedWords.includes(w)) W.bannedWords = [...W.bannedWords, w].sort(); demoSave(); return; }
    const { error } = await sb.from('banned_words').insert({ word: w });
    if (error && error.code !== '23505') fail(error, '금지어 추가');
    if (!D.bannedWords.includes(w)) D.bannedWords = [...D.bannedWords, w].sort();
  }
  async function removeBannedWord(w) {
    if (D.demo) { W.bannedWords = W.bannedWords.filter((x) => x !== w); demoSave(); return; }
    const { error } = await sb.from('banned_words').delete().eq('word', w);
    if (error) fail(error, '금지어 빼기');
    D.bannedWords = D.bannedWords.filter((x) => x !== w);
  }

  /* ---------- 개선 건의 ---------- */
  async function addSuggestion(page, body) {
    if (D.demo) { W.suggestions.unshift({ id: W.suggestions.reduce((n, x) => Math.max(n, x.id), 0) + 1, page, body: body.trim(), author_id: myId(), done: false, created_at: new Date().toISOString() }); demoSave(); return; }
    const { error } = await sb.from('suggestions').insert({ page, body: body.trim() });
    if (error) fail(error, '건의 보내기');
  }
  const suggestions = () => D.suggestions;
  async function setSuggestionDone(id, done) {
    if (D.demo) { const x = W.suggestions.find((y) => String(y.id) === String(id)); if (x) x.done = done; demoSave(); return; }
    const { error } = await sb.from('suggestions').update({ done }).eq('id', id);
    if (error) fail(error, '건의 처리');
    const x = D.suggestions.find((y) => y.id === Number(id));
    if (x) x.done = done;
  }
  const housekeeping = () => { try { return JSON.parse(sessionStorage.getItem('hank.housekeeping')); } catch (e) { return null; } };

  /* ---------- 예시 화면 위쪽 띠 (보는 사람 바꾸기) ---------- */
  const demoBar = () => {
    const p = demoPersona();
    const b = (id, label) => `<button type="button" class="demo-as" data-demo-as="${id}" aria-pressed="${p === id}">${label}</button>`;
    return `<div class="demo-bar"><span>예시 화면이에요. 모든 사람과 글은 <b>가상 정보</b>이고, 여기서 한 일은 이 탭에서만 잠깐 기억돼요 (실제 Hank에는 저장되지 않아요).</span>
      <span class="demo-who">지금 보는 사람: ${b('student', '재학생 · 털실초보')}${b('alumni', '졸업생 · 주황털실')}${b('admin', '진로국 관리자')}</span>
      <a href="index.html#join" id="demo-join">가입하고 진짜 실 잇기</a></div>`;
  };
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-demo-as]');
    if (b) { switchDemo(b.dataset.demoAs); location.href = b.dataset.demoAs === 'admin' ? 'admin.html' : 'home.html'; return; }
    if (e.target.closest('#demo-join')) endDemo();
  });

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
    staffSendCode, staffVerify, staffCheckin, staffRegister, approveStaff, changePassword, isDemo: isDemoMode, endDemo, switchDemo, demoPersona, demoBar,
    login, logout, signupCheck,
    me, saveMe, claimStaff, startSignup, verifyEmail, resendCode, banned, ban, unban, reassign, members, member, nick, tagsOf, sharedThreads,
    extractKeywords, flagWords, questions, question, addQuestion, addAnswer, canEditQuestion, editQuestion, deleteQuestion, reports, addReport, setReportStatus,
    favs, toggleFav, avatar, yarn,
    pointsOf, pointDetail, pointsRanking, pointsHistory, kpi, semesters, careersFor, sortCareers, cases, canWriteCase, addCase, updateCase, caseOf, askerCard, deleteCase,
    notifications, needGradeCheck, confirmGrade, deleteAccount, setEmailNotify,
    norm, matches, badgeOf, hiddenText, bannedWords, addBannedWord, removeBannedWord, addSuggestion, suggestions, setSuggestionDone, housekeeping,
  };
})();
