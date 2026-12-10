/* =====================================================================
   Hank 저장 도우미
   지금은 시연용이라 입력한 정보가 "이 브라우저"에만 저장돼요 (localStorage).
   실제 서비스로 만들 때는 이 파일만 데이터베이스(예: Supabase)로 바꾸면 돼요.
   ===================================================================== */
const Hank = (() => {
  const read = (k, d) => { try { const v = JSON.parse(localStorage.getItem('hank.' + k)); return v ?? d; } catch (e) { return d; } };
  const write = (k, v) => localStorage.setItem('hank.' + k, JSON.stringify(v));

  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const lower = (s) => String(s || '').toLowerCase();

  // ----- 나 (가입한 사람) -----
  const me = () => read('me', null);
  const saveMe = (m) => write('me', m);

  // ----- 방출(가입 금지) 목록 -----
  const banned = () => read('banned', []);
  const ban = (member) => {
    const list = banned();
    if (!list.find((b) => b.id === member.id)) list.push({ id: member.id, studentId: member.studentId, phone: member.phone, nickname: member.nickname, name: member.name, when: new Date().toLocaleDateString('ko-KR') });
    write('banned', list);
  };
  const unban = (id) => write('banned', banned().filter((b) => b.id !== id));
  const isBannedStudentId = (sid) => banned().some((b) => b.studentId && b.studentId === String(sid).trim());

  // ----- 회원 전체 (예시 + 나) -----
  const members = () => {
    const list = MEMBERS.map((m) => ({ ...m }));
    const m = me();
    if (m) list.unshift({ ...m, id: 'me', threads: m.threads || 0 });
    const b = banned();
    list.forEach((x) => { x.banned = b.some((y) => y.id === x.id); });
    return list;
  };
  const member = (id) => members().find((m) => m.id === id) || { id, nickname: '탈퇴한 회원', type: 'student' };
  const nick = (id) => member(id).nickname;

  // 회원의 모든 키워드 (직무·분야·자격증·경력·줄글 키워드)
  const tagsOf = (m) => [...new Set([...(m.jobs || []), ...(m.fields || []), ...(m.certs || []), ...(m.careers || []), ...(m.keywords || []), ...(m.certKeywords || []), ...(m.careerKeywords || [])])];

  // 나와 상대 사이에 이어지는 실 (겹치는 키워드)
  const sharedThreads = (a, b) => {
    const A = new Set(tagsOf(a));
    return tagsOf(b).filter((t) => A.has(t));
  };

  // ----- 줄글에서 키워드 찾기 (미리보기) -----
  const extractKeywords = (text) => {
    const t = ' ' + lower(text) + ' ';
    const found = KEYWORD_RULES.filter(([, words]) => words.some((w) => t.includes(lower(w)))).map(([kw]) => kw);
    CERTS.concat(CAREERS).forEach((c) => { if (t.includes(lower(c))) found.push(c); });
    return [...new Set(found)];
  };

  // ----- 부적절한 표현 자동 감지 -----
  const flagWords = (text) => AUTO_FLAG_WORDS.filter((w) => lower(text).replace(/\s/g, '').includes(lower(w).replace(/\s/g, '')));

  // ----- 질문·답변 -----
  const localQuestions = () => read('questions', []);
  // 진로국이 숨긴 답변, 방출된 회원의 답변은 학생 화면에서 안 보여요
  const questions = () => {
    const hid = read('hiddenTexts', []);
    const out = banned().map((b) => b.id);
    return [...localQuestions(), ...QUESTIONS].map((q) => ({ ...q, answers: [...q.answers, ...(read('answers', {})[q.id] || [])].map((a) => ({ ...a, hidden: a.hidden || hid.includes(a.text) || out.includes(a.by) })) }));
  };
  const question = (id) => questions().find((q) => q.id === id);
  const addQuestion = (q) => { const l = localQuestions(); l.unshift(q); write('questions', l); };
  const addAnswer = (qid, a) => { const all = read('answers', {}); (all[qid] = all[qid] || []).push(a); write('answers', all); };

  // ----- 신고 -----
  const reports = () => {
    const status = read('reportStatus', {});
    return [...read('reports', []), ...REPORTS].map((r) => ({ ...r, status: status[r.id] || r.status }));
  };
  const addReport = (r) => { const l = read('reports', []); l.unshift({ id: 'r' + Date.now(), status: 'new', when: new Date().toLocaleString('ko-KR', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' }), ...r }); write('reports', l); };
  const setReportStatus = (id, s) => {
    const st = read('reportStatus', {}); st[id] = s; write('reportStatus', st);
    const r = reports().find((x) => x.id === id);
    if (r && (s === 'hidden' || s === 'banned')) write('hiddenTexts', [...read('hiddenTexts', []), r.text]);
  };

  // ----- 관심 선배 -----
  const favs = () => read('favs', ['m1', 'm2']);
  const toggleFav = (id) => { const f = favs(); const i = f.indexOf(id); if (i >= 0) f.splice(i, 1); else f.push(id); write('favs', f); return i < 0; };

  // ----- 화면 조각 -----
  const AVATAR_COLORS = ['#EE6A24', '#8C2F39', '#5C4636', '#A8691A', '#B84A15'];
  const avatar = (m, size = 56) => {
    const n = m.nickname || '?';
    const c = AVATAR_COLORS[[...n].reduce((s, ch) => s + ch.charCodeAt(0), 0) % AVATAR_COLORS.length];
    return `<span class="avatar" style="width:${size}px;height:${size}px;flex-basis:${size}px;font-size:${Math.round(size * 0.4)}px;background:${c}">${esc([...n][0])}</span>`;
  };
  const yarn = (color, size = 36) => {
    const id = 'y' + Math.random().toString(36).slice(2, 8);
    return `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 40 40"><defs><clipPath id="${id}"><circle cx="18" cy="18" r="13"/></clipPath></defs><path d="M26 28 C 30 34, 36 34, 38 30" fill="none" stroke="${color}" stroke-width="2.4" stroke-linecap="round"/><circle cx="18" cy="18" r="14" fill="${color}"/><g clip-path="url(#${id})" fill="none" stroke="#FBF6EE" stroke-width="1.8" stroke-linecap="round"><path d="M4 12 C 12 7, 24 8, 32 15"/><path d="M4 18 C 12 13, 25 14, 32 21"/><path d="M5 24 C 13 19, 25 20, 31 27"/><path d="M22 4 C 16 12, 16 22, 20 32"/></g></svg>`;
  };

  return { read, write, esc, me, saveMe, banned, ban, unban, isBannedStudentId, members, member, nick, tagsOf, sharedThreads, extractKeywords, flagWords, questions, question, addQuestion, addAnswer, reports, addReport, setReportStatus, favs, toggleFav, avatar, yarn };
})();
