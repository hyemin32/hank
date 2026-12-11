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
  const daysSince = (iso) => Math.floor((Date.now() - new Date(iso).getTime()) / 86400000);

  /* ---------- 데이터베이스 ↔ 화면 이름 바꾸기 ---------- */
  const PRIVATE_KEYS = { name: 'name', studentId: 'student_id', phone: 'phone', company: 'company' };
  const PROFILE_KEYS = {
    type: 'type', nickname: 'nickname', grade: 'grade', gradYear: 'grad_year', job: 'job', topics: 'topics',
    jobs: 'jobs', fields: 'fields', certs: 'certs', careers: 'careers', certText: 'cert_text', careerText: 'career_text',
    keywords: 'keywords', certKeywords: 'cert_keywords', careerKeywords: 'career_keywords',
  };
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
  const fromRows = (p, pi) => {
    const m = { id: p.id, role: p.role, banned: p.banned, joined: (p.created_at || '').slice(0, 10) };
    Object.entries(PROFILE_KEYS).forEach(([js, db]) => { m[js] = p[db] ?? (ARRAY_KEYS.includes(js) ? [] : ''); });
    if (pi) Object.entries(PRIVATE_KEYS).forEach(([js, db]) => { m[js] = pi[db] ?? ''; });
    return m;
  };

  /* ---------- 불러온 데이터 ---------- */
  const D = { session: null, me: null, profiles: [], questions: [], answers: [], favs: [], reports: [], banned: [], owners: {} };

  const fail = (error, what) => {
    console.error(what, error);
    throw new Error(what + ' 중에 문제가 생겼어요' + (error && error.message ? ` (${error.message})` : ''));
  };

  async function load() {
    const { data: { session } } = await sb.auth.getSession();
    D.session = session;
    if (!session) return;
    const uid = session.user.id;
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
  }

  /* ---------- 로그인 ---------- */
  const session = () => D.session;
  const myId = () => (D.session ? D.session.user.id : null);
  const isStaff = () => !!D.me && ['admin', 'professor'].includes(D.me.role) && !D.me.banned;

  async function login(email, password) {
    const { error } = await sb.auth.signInWithPassword({ email: email.trim(), password });
    if (error) throw new Error(/invalid/i.test(error.message) ? '이메일 또는 비밀번호가 맞지 않아요' : /confirm/i.test(error.message) ? '메일함에서 인증 링크를 먼저 눌러 주세요' : error.message);
    await load();
    // 메일 인증을 켜 둔 경우: 가입 때 적은 정보를 첫 로그인 때 저장해요
    const pending = read('pending', null);
    if (!D.me && pending) { await saveMe(pending); localStorage.removeItem('hank.pending'); }
  }
  async function logout() { await sb.auth.signOut(); D.session = null; D.me = null; }

  // 가입: 계정 만들기 → 프로필 저장. 메일 인증이 켜져 있으면 'confirm' 을 돌려줘요.
  async function signup(values) {
    const v = { ...values };
    delete v.email; delete v.password;
    // 계정은 이미 만들었는데 프로필 저장만 실패했던 경우: 프로필만 다시 저장
    if (D.session && D.session.user.email === values.email.trim().toLowerCase()) { await saveMe(v); return 'ok'; }
    const { data, error } = await sb.auth.signUp({ email: values.email.trim(), password: values.password });
    if (error) {
      if (/registered|exists/i.test(error.message)) throw new Error('이미 가입한 이메일이에요. 로그인해 주세요');
      if (/password/i.test(error.message)) throw new Error('비밀번호는 6자 이상으로 적어 주세요');
      throw new Error(error.message);
    }
    if (!data.session) { write('pending', v); return 'confirm'; }
    D.session = data.session;
    await saveMe(v);
    return 'ok';
  }

  // 가입 전 확인: 'ok' | 'banned' | 'student_id_taken' | 'nickname_taken'
  async function signupCheck(studentId, nickname) {
    const { data, error } = await sb.rpc('signup_check', { p_student_id: studentId, p_nickname: nickname });
    if (error) fail(error, '가입 확인');
    return data;
  }

  /* ---------- 나 ---------- */
  const me = () => D.me;
  async function saveMe(v) {
    const uid = myId();
    if (!uid) throw new Error('로그인이 필요해요');
    const prof = { id: uid, ...toRow(v, PROFILE_KEYS) };
    const priv = { id: uid, ...toRow(v, PRIVATE_KEYS) };
    const r1 = await sb.from('profiles').upsert(prof).select().single();
    if (r1.error) {
      if (r1.error.code === '23505') throw new Error('이미 쓰는 닉네임이에요. 다른 닉네임을 적어 주세요');
      fail(r1.error, '프로필 저장');
    }
    const r2 = await sb.from('private_info').upsert(priv).select().single();
    if (r2.error) {
      if (/BANNED/.test(r2.error.message)) throw new Error('이 학번은 진로국 결정으로 가입할 수 없어요');
      if (r2.error.code === '23505') throw new Error('이미 가입한 학번이에요');
      fail(r2.error, '실명 정보 저장');
    }
    const m = fromRows(r1.data, r2.data);
    D.profiles = D.profiles.filter((p) => p.id !== uid).concat(m);
    D.me = m;
    return m;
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
  const members = () => D.profiles.map((m) => ({ ...m, threads: answerCount(m.id) }));
  // 진로 타래 사례에 나오는 예시 선배(m1 …)는 data.js 의 MEMBERS 에서 찾아요
  const member = (id) => members().find((m) => m.id === id) || MEMBERS.find((m) => m.id === id) || { id, nickname: '탈퇴한 회원', type: 'student' };
  const nick = (id) => (id ? member(id).nickname : '익명');

  const tagsOf = (m) => [...new Set([...(m.jobs || []), ...(m.fields || []), ...(m.certs || []), ...(m.careers || []), ...(m.keywords || []), ...(m.certKeywords || []), ...(m.careerKeywords || [])])];
  const sharedThreads = (a, b) => { const A = new Set(tagsOf(a)); return tagsOf(b).filter((t) => A.has(t)); };

  const extractKeywords = (text) => {
    const t = ' ' + lower(text) + ' ';
    const found = KEYWORD_RULES.filter(([, words]) => words.some((w) => t.includes(lower(w)))).map(([kw]) => kw);
    CERTS.concat(CAREERS).forEach((c) => { if (t.includes(lower(c))) found.push(c); });
    return [...new Set(found)];
  };
  const flagWords = (text) => AUTO_FLAG_WORDS.filter((w) => lower(text).replace(/\s/g, '').includes(lower(w).replace(/\s/g, '')));

  /* ---------- 질문·답변 ---------- */
  const shapeAnswer = (a) => ({ id: a.id, by: a.author_id, text: a.body, when: ago(a.created_at), created: a.created_at, hidden: a.hidden || member(a.author_id).banned });
  const shapeQuestion = (q) => ({
    id: String(q.id), tag: q.tag, title: q.title, body: q.body, anon: q.anon, kind: q.kind, hidden: q.hidden,
    author: q.author_id || D.owners[q.id] || null, owner: D.owners[q.id] || null, to: q.to_id,
    when: ago(q.created_at), created: q.created_at, assigned: q.assigned_at,
    answers: D.answers.filter((a) => a.question_id === q.id).map(shapeAnswer),
  });
  const questions = () => D.questions.map(shapeQuestion);
  const question = (id) => questions().find((q) => q.id === String(id));

  // 질문 올리기 → 새 질문 번호
  async function addQuestion(q) {
    const { data, error } = await sb.rpc('ask_question', { p_tag: q.tag, p_title: q.title, p_body: q.body || '', p_anon: !!q.anon, p_kind: q.kind, p_to: q.to || null });
    if (error) fail(error, '질문 올리기');
    return String(data);
  }
  async function addAnswer(qid, a) {
    const { data, error } = await sb.from('answers').insert({ question_id: Number(qid), author_id: myId(), body: a.text, hidden: !!a.hidden }).select().single();
    if (error) fail(error, '답변 올리기');
    D.answers.push(data);
    return data;
  }

  /* ---------- 신고 ---------- */
  const reports = () => D.reports.map((r) => ({
    id: r.id, target: r.target_id, targetNick: r.target_id ? nick(r.target_id) : '', question: r.question_id, answer: r.answer_id,
    text: r.text, reason: r.reason, auto: r.auto, status: r.status, by: r.reporter_id,
    when: new Date(r.created_at).toLocaleString('ko-KR', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' }),
  }));
  async function addReport(r) {
    const { error } = await sb.from('reports').insert({ reporter_id: myId(), target_id: r.target || null, question_id: r.question ? Number(r.question) : null, answer_id: r.answer || null, text: r.text, reason: r.reason, auto: !!r.auto });
    if (error) fail(error, '신고');
  }
  async function setReportStatus(id, s) {
    const { error } = await sb.from('reports').update({ status: s }).eq('id', id);
    if (error) fail(error, '신고 처리');
    const r = D.reports.find((x) => x.id === Number(id));
    if (r) r.status = s;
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
    const req = on ? sb.from('favorites').insert({ user_id: myId(), senior_id: id }) : sb.from('favorites').delete().eq('user_id', myId()).eq('senior_id', id);
    req.then(({ error }) => { if (error) { console.error(error); window.showToast && showToast('관심 선배 저장에 실패했어요. 새로고침해 주세요'); } });
    return on;
  };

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
    sb, load, read, write, esc, ago, daysSince, session, myId, isStaff, login, logout, signup, signupCheck,
    me, saveMe, claimStaff, banned, ban, unban, reassign, members, member, nick, tagsOf, sharedThreads,
    extractKeywords, flagWords, questions, question, addQuestion, addAnswer, reports, addReport, setReportStatus,
    favs, toggleFav, avatar, yarn,
  };
})();
